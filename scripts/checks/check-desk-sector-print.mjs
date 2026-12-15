/**
 * Live sector cards read public/data/desk-composite.json. Trade Idea / study
 * lists still come from the filed JPM sector print
 * (public/data/desk/sector-prints.json).
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { latestSectorPrint, sectorLists } from "../../src/desk-sector-print.js";
import { compositeOverall, compositeSectors, plainDay, scoreDisplay } from "../../src/desk-composite.js";
import { withBuiltSite } from "./dom-harness.mjs";

const CROWDED_CUT = 0.67;
const SOFT_CUT = 0.25;
const DESK = "/positioning-pct/positioning/desk/";
const PUBLIC_PAGES = ["/positioning-pct/", "/positioning-pct/desk/", "/positioning-pct/positioning/", DESK, "/positioning-pct/positioning/charts/"];

function expectedPrint(root) {
  const doc = JSON.parse(readFileSync(join(root, "public/data/desk/sector-prints.json"), "utf8"));
  const latest = [...doc.prints].sort((a, b) => a.asOf.localeCompare(b.asOf)).at(-1);
  const entries = Object.entries(latest.sectors).filter(([, value]) => Number.isFinite(value));
  const fmt = ([ticker, value]) => `${ticker} ${value.toFixed(2)}`;
  const crowded = entries.filter(([, value]) => value >= CROWDED_CUT).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  const soft = entries.filter(([, value]) => value < SOFT_CUT).sort((a, b) => a[1] - b[1] || a[0].localeCompare(b[0]));
  const [y, m, d] = latest.asOf.split("-").map(Number);
  const asOfLabel = new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
  return { asOf: latest.asOf, asOfLabel, crowded: crowded.map(fmt), soft: soft.map(fmt), all: entries.map(([ticker]) => ticker).sort() };
}

function expectedComposite() {
  const overall = compositeOverall();
  const sectors = compositeSectors().filter((row) => row.available);
  const fmt = (row) => `${row.ticker} ${scoreDisplay(row.score)}`;
  const crowded = sectors.filter((row) => row.bucket === "Crowded").sort((a, b) => b.score - a.score || a.ticker.localeCompare(b.ticker));
  const soft = sectors.filter((row) => row.bucket === "Soft").sort((a, b) => a.score - b.score || a.ticker.localeCompare(b.ticker));
  return {
    asOf: overall.asOf,
    asOfLabel: overall.asOfLabel || plainDay(overall.asOf || ""),
    crowded: crowded.map(fmt),
    soft: soft.map(fmt),
    all: sectors.map((row) => row.ticker).sort(),
    byTicker: Object.fromEntries(sectors.map((row) => [row.ticker, row])),
  };
}

const sameSet = (a, b) => JSON.stringify([...a].sort()) === JSON.stringify([...b].sort());

function checkLists(assert, want, doc) {
  const lists = sectorLists(latestSectorPrint());
  const shown = (items) => items.map((sector) => `${sector.ticker} ${sector.display}`);
  assert(JSON.stringify(shown(lists.crowded)) === JSON.stringify(want.crowded), `crowded sectors at 0.67 and up: ${shown(lists.crowded)} vs ${want.crowded}`);
  assert(JSON.stringify(shown(lists.soft)) === JSON.stringify(want.soft), `soft sectors under 0.25: ${shown(lists.soft)} vs ${want.soft}`);
  assert(want.crowded.length >= 2 && want.crowded.some((item) => item.startsWith("XLY ")), `the Nov 3, 2026 crowded list includes Consumer Discretionary: ${want.crowded}`);
  const edge = latestSectorPrint({ ...doc, prints: [{ asOf: "2026-11-03", sectors: { XLE: 0.67, XLY: 0.66, XLF: 0.25, XLK: 0.24 } }] });
  const edgeLists = sectorLists(edge);
  assert(JSON.stringify(shown(edgeLists.crowded)) === '["XLE 0.67"]' && JSON.stringify(shown(edgeLists.soft)) === '["XLK 0.24"]', `band edges: 0.67 is crowded, 0.66 is not; 0.24 is soft, 0.25 is not (${shown(edgeLists.crowded)} / ${shown(edgeLists.soft)})`);
}

const LIST_LINE = /Crowded:\s*((?:X[A-Z]{1,3} \d\.\d\d(?:\s*·\s*)?)+)/g;
const listed = (text) => [...text.matchAll(LIST_LINE)].map((match) => match[1].split("·").map((item) => item.trim()).filter(Boolean));

async function checkDom(assert, root, printWant, compositeWant) {
  await withBuiltSite(root, async (page) => {
    const desk = await page(DESK);
    assert(
      await desk.waitFor(
        `document.querySelector('#cards [data-ticker]') && document.querySelector('#map .map-row') && document.querySelector('#study-summary')?.textContent.includes('Crowded:') && [...document.querySelectorAll('li, p')].some((node) => node.textContent.startsWith('Financials are at'))`,
      ),
      "desk page renders sector cards, map, study summary and Financials line",
    );
    const view = await desk.evaluate(`(() => {
      const text = (node) => node?.textContent.trim() ?? null;
      const fin = [...document.querySelectorAll('li, p')].find((node) => node.textContent.startsWith('Financials are at'));
      const column = (tone) => [...document.querySelectorAll('#cards .bucket.is-' + tone + ' [data-ticker]')].map((card) => card.dataset.ticker + ' ' + card.querySelector('.pct').textContent);
      return {
        fin: text(fin),
        stamp: text(document.getElementById('sector-asof')),
        stampAsOf: document.getElementById('sector-asof')?.dataset.asof ?? null,
        asofLine: text(document.getElementById('asof-line')),
        tile: text(document.querySelector('.ov-tile[href="#sectors"] .ov-asof')),
        tileAsOf: document.querySelector('.ov-tile[href="#sectors"] .ov-asof')?.dataset.asof ?? null,
        crowdedCol: column('crowded'),
        softCol: column('soft'),
        cards: [...document.querySelectorAll('#cards [data-ticker]')].map((card) => ({ t: card.dataset.ticker, v: card.querySelector('.pct').textContent, label: card.querySelector('.ident').getAttribute('aria-label') })),
        rows: [...document.querySelectorAll('#map .map-row')].map((row) => ({ t: row.querySelector('strong').textContent, crowded: row.classList.contains('is-crowded'), label: row.getAttribute('aria-label') })),
        mapHead: text(document.querySelector('#sectors .map-head > span:last-child')),
        summary: text(document.getElementById('study-summary')),
        sectionText: document.getElementById('sectors').innerText,
        missing: [...document.querySelectorAll('.bucket-miss [data-ticker], .bucket-miss')].map((node) => node.dataset.ticker || node.textContent).join(' '),
      };
    })()`);

    assert(view.stamp === `As of ${compositeWant.asOfLabel}` && view.stampAsOf === compositeWant.asOf, `sector cards stamp ${view.stamp} matches the composite date`);
    assert(view.tile === `Sectors as of ${compositeWant.asOfLabel}` && view.tileAsOf === compositeWant.asOf, `sector tile as-of ${view.tile} matches the composite date`);
    assert(view.asofLine?.startsWith(`Last Update: ${compositeWant.asOfLabel}`), `page as-of line leads with Last Update: ${view.asofLine}`);
    assert(view.mapHead === compositeWant.asOfLabel, `ranked map column names ${compositeWant.asOfLabel}: ${view.mapHead}`);
    assert(sameSet(view.cards.map((card) => card.t), compositeWant.all) && sameSet(view.rows.map((row) => row.t), compositeWant.all), "cards and map show exactly the composite sectors with a verified read");
    assert(/No verified read/i.test(view.missing) || /XLRE/.test(view.sectionText), "XLRE stays a no verified read");

    for (const card of view.cards) {
      const row = compositeWant.byTicker[card.t];
      assert(card.v === scoreDisplay(row.score), `${card.t} card shows the composite ${scoreDisplay(row.score)}, got ${card.v}`);
      assert(card.label.includes(`as of ${row.asOfLabel || compositeWant.asOfLabel}`), `${card.t} card carries the as-of: ${card.label}`);
    }
    for (const mapRow of view.rows) {
      const row = compositeWant.byTicker[mapRow.t];
      assert(mapRow.label.includes(`as of ${row.asOfLabel || compositeWant.asOfLabel}`), `${mapRow.t} map row carries the as-of: ${mapRow.label}`);
    }

    const drift = view.sectionText.match(/.{0,40}(?:\bWoW\b|wks ago|\w → \w|catching up|easing|stretching|unwinding|call skew).{0,40}/g);
    assert(!drift, `sector section shows no week change, drift or invented note: ${drift}`);

    assert(sameSet(view.crowdedCol, compositeWant.crowded), `Crowded column ${view.crowdedCol} is every composite Crowded sector: ${compositeWant.crowded}`);
    assert(sameSet(view.softCol, compositeWant.soft), `Soft column ${view.softCol} is every composite Soft sector: ${compositeWant.soft}`);
    assert(sameSet(view.rows.filter((row) => row.crowded).map((row) => row.t), compositeWant.crowded.map((item) => item.split(" ")[0])), "ranked map marks exactly the crowded sectors");

    /* Study / Trade Idea still lists the filed JPM print. */
    const finDate = view.fin?.match(/on the (\w{3} \d{1,2}, \d{4}) sector print/)?.[1];
    assert(finDate === printWant.asOfLabel, `Financials line names the ${printWant.asOfLabel} print: ${view.fin}`);
    assert(view.summary.includes(`Crowded: ${printWant.crowded.join(" · ")}.`), `study summary lists every crowded sector: ${view.summary}`);
    assert(printWant.soft.length ? view.summary.includes(`Soft JPM sectors: ${printWant.soft.join(" · ")}.`) : view.summary.includes("No JPM sector is under 0.25."), `study summary soft list: ${view.summary}`);
    await desk.close();

    for (const path of PUBLIC_PAGES) {
      const view = await page(path);
      await view.waitFor(`document.readyState === 'complete'`);
      await new Promise((resolve) => setTimeout(resolve, 1500));
      const text = await view.evaluate("document.body.innerText");
      for (const items of listed(text)) assert(sameSet(items, printWant.crowded), `${path} lists crowded sectors ${items.join(" · ")}, not the print's ${printWant.crowded.join(" · ")}`);
      await view.close();
    }
  });
}

export async function run({ assert, root }) {
  const doc = JSON.parse(readFileSync(join(root, "public/data/desk/sector-prints.json"), "utf8"));
  const printWant = expectedPrint(root);
  const compositeWant = expectedComposite();
  assert(printWant.asOf === "2026-11-03" && printWant.asOfLabel === "Nov 3, 2026", `latest Desk sector print ${printWant.asOf}`);
  assert(/^\d{4}-\d{2}-\d{2}$/.test(compositeWant.asOf) && compositeWant.asOfLabel === plainDay(compositeWant.asOf), `desk composite as-of ${compositeWant.asOf} ${compositeWant.asOfLabel}`);
  checkLists(assert, printWant, doc);
  assert(JSON.stringify(listed("Crowded: XLE 0.77.")) === '[["XLE 0.77"]]' && !sameSet(listed("Crowded: XLE 0.77.")[0], printWant.crowded), "a crowded line missing XLY 0.73 fails the set check");
  await checkDom(assert, root, printWant, compositeWant);
}
