/**
 * The Desk's sector reads come from the latest filed sector print
 * (public/data/desk/sector-prints.json) and only from it.
 *
 *   - crowded lists hold every sector at 0.67 and up, soft lists every sector
 *     under 0.25, derived here from the JSON, never from the code under test
 *   - every rendered list of sectors (study summary, bucket columns, ranked
 *     map, any "Crowded:" line on a public page) is exactly that set
 *   - every sector value on /positioning/desk/ carries the print's as-of, the
 *     same date the Financials line names
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { latestSectorPrint, sectorLists } from "../../src/desk-sector-print.js";
import { withBuiltSite } from "./dom-harness.mjs";

const CROWDED_CUT = 0.67;
const SOFT_CUT = 0.25;
const DESK = "/positioning-pct/positioning/desk/";
const PUBLIC_PAGES = ["/positioning-pct/", "/positioning-pct/desk/", "/positioning-pct/positioning/", DESK, "/positioning-pct/positioning/charts/"];

function expected(root) {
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

async function checkDom(assert, root, want) {
  await withBuiltSite(root, async (page) => {
    const desk = await page(DESK);
    assert(await desk.waitFor(`document.querySelector('#cards [data-ticker]') && document.querySelector('#map .map-row') && document.querySelector('#study-summary')?.textContent.includes('Crowded:') && [...document.querySelectorAll('li, p')].some((node) => node.textContent.startsWith('Financials are at'))`), "desk page renders sector cards, map, study summary and Financials line");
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
        softCol: column('xsoft'),
        cards: [...document.querySelectorAll('#cards [data-ticker]')].map((card) => ({ t: card.dataset.ticker, v: card.querySelector('.pct').textContent, label: card.querySelector('.ident').getAttribute('aria-label') })),
        rows: [...document.querySelectorAll('#map .map-row')].map((row) => ({ t: row.querySelector('strong').textContent, crowded: row.classList.contains('is-crowded'), label: row.getAttribute('aria-label') })),
        mapHead: text(document.querySelector('#sectors .map-head > span:last-child')),
        summary: text(document.getElementById('study-summary')),
        sectionText: document.getElementById('sectors').innerText,
      };
    })()`);
    const finDate = view.fin?.match(/on the (\w{3} \d{1,2}, \d{4}) sector print/)?.[1];
    assert(finDate === want.asOfLabel, `Financials line names the ${want.asOfLabel} print: ${view.fin}`);
    assert(view.stamp === `As of ${finDate}` && view.stampAsOf === want.asOf, `sector cards stamp ${view.stamp} matches the Financials line`);
    assert(view.tile === `Sectors as of ${finDate}` && view.tileAsOf === want.asOf, `sector tile as-of ${view.tile} matches the Financials line`);
    assert(view.asofLine?.startsWith(`Sectors as of ${finDate} · `), `page as-of line leads with the sector print date: ${view.asofLine}`);
    assert(view.mapHead === finDate, `ranked map column names ${finDate}: ${view.mapHead}`);
    assert(sameSet(view.cards.map((card) => card.t), want.all) && sameSet(view.rows.map((row) => row.t), want.all), "cards and map show exactly the sectors on the print");
    const doc = JSON.parse(readFileSync(join(root, "public/data/desk/sector-prints.json"), "utf8"));
    const latest = doc.prints.find((print) => print.asOf === want.asOf);
    for (const card of view.cards) {
      assert(card.v === latest.sectors[card.t].toFixed(2), `${card.t} card shows the filed ${latest.sectors[card.t].toFixed(2)}, got ${card.v}`);
      assert(card.label.endsWith(`as of ${finDate}.`), `${card.t} card carries the as-of: ${card.label}`);
    }
    for (const row of view.rows) assert(row.label.endsWith(`as of ${finDate}`), `${row.t} map row carries the as-of: ${row.label}`);
    const xlf = view.cards.find((card) => card.t === "XLF");
    assert(xlf && view.fin.includes(`at the ${Number(xlf.v.slice(2))}`), `XLF card ${xlf?.v} is the Financials line's value`);
    const drift = view.sectionText.match(/.{0,40}(?:\bWoW\b|wks ago|\w → \w|catching up|easing|stretching|unwinding|call skew).{0,40}/g);
    assert(!drift, `sector section shows no week change, drift or invented note: ${drift}`);
    assert(!/\b18th\b/.test(view.sectionText), "no XLF at the 18th beside Financials at the 31st");

    assert(sameSet(view.crowdedCol, want.crowded), `Crowded column ${view.crowdedCol} is every sector at 0.67 and up: ${want.crowded}`);
    assert(sameSet(view.softCol, want.soft), `Extreme soft column ${view.softCol} is every sector under 0.25: ${want.soft}`);
    assert(sameSet(view.rows.filter((row) => row.crowded).map((row) => row.t), want.crowded.map((item) => item.split(" ")[0])), "ranked map marks exactly the crowded sectors");
    assert(view.summary.includes(`Crowded: ${want.crowded.join(" · ")}.`), `study summary lists every crowded sector: ${view.summary}`);
    assert(want.soft.length ? view.summary.includes(`Soft JPM sectors: ${want.soft.join(" · ")}.`) : view.summary.includes("No JPM sector is under 0.25."), `study summary soft list: ${view.summary}`);
    await desk.close();

    for (const path of PUBLIC_PAGES) {
      const view = await page(path);
      await view.waitFor(`document.readyState === 'complete'`);
      await new Promise((resolve) => setTimeout(resolve, 1500));
      const text = await view.evaluate("document.body.innerText");
      for (const items of listed(text)) assert(sameSet(items, want.crowded), `${path} lists crowded sectors ${items.join(" · ")}, not the print's ${want.crowded.join(" · ")}`);
      await view.close();
    }
  });
}

export async function run({ assert, root }) {
  const doc = JSON.parse(readFileSync(join(root, "public/data/desk/sector-prints.json"), "utf8"));
  const want = expected(root);
  assert(want.asOf === "2026-11-03" && want.asOfLabel === "Nov 3, 2026", `latest Desk sector print ${want.asOf}`);
  checkLists(assert, want, doc);
  assert(JSON.stringify(listed("Crowded: XLE 0.77.")) === '[["XLE 0.77"]]' && !sameSet(listed("Crowded: XLE 0.77.")[0], want.crowded), "a crowded line missing XLY 0.73 fails the set check");
  await checkDom(assert, root, want);
}
