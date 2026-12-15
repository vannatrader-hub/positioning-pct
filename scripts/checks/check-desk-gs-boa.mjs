/**
 * Goldman Sachs / BofA desk cards and the pack bands on every card.
 *
 *   - each card shows its signed print, dated as signed (month-only surveys,
 *     a publish stamp that never reads as a data date, a printed week as is)
 *   - the systematic macro card is never labeled as trend followers, and the
 *     prime flow card is never labeled as leverage
 *   - one band system: extreme soft under 25, soft to 39, mid to 66, crowded
 *     from 67; no 0.60 cut is left in a zone, tile, phase, or mini track
 *   - desk cards show the filed print only: no week-window change, no drift
 *   - the built site, read in Chrome, puts Equities 0.66 at Mid everywhere
 */
import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { BAND_RELABEL, bandRelabelNote } from "../../src/pulse-pack.js";
import { CROSS_ASSET_LINES, bandOf, publicCrossAssetDoc } from "../../src/basis-prints.js";
import { GLOW_SOFT_MAX, INDICATORS, extremeOf, leanOf, readFiled } from "../../src/desk.js";
import { GLOW_CROWDED_MIN as READINGS_CROWDED, GLOW_SOFT_MAX as READINGS_SOFT, levelOf } from "../../src/readings.js";
import { bandOf as landingBand } from "../../src/landing-week.js";
import { BANK_READS } from "../../src/bank-reads-gs-boa.js";
import { withBuiltSite } from "./dom-harness.mjs";

const card = (id) => BANK_READS.find((read) => read.id === id);
const shown = (read) => read.cells.map((item) => item.text);

function checkCards(assert) {
  const sentiment = card("gs-sentiment");
  assert(sentiment.value === "+0.7" && sentiment.unit === "z" && !sentiment.approx, `GS sentiment ${sentiment.value}`);
  assert(sentiment.print.stamp === "As of Dec 4, 2026" && sentiment.basis === "Goldman Sachs Global Investment Research", `GS sentiment stamp ${sentiment.print.stamp}`);
  assert(sentiment.change === "Unchanged, Dec 4 vs Nov 20 print" && sentiment.changes.length === 1, `GS sentiment change "${sentiment.change}"`);
  assert(JSON.stringify(shown(sentiment)) === '["+0.7","+0.7","−1.0","+1.0"]', `GS sentiment cells ${shown(sentiment)}`);
  assert(!sentiment.pill && !Number.isFinite(sentiment.pct), "a z-score card has no percentile pill");

  const cash = card("boa-fms-cash");
  assert(cash.value === "3.6" && cash.unit === "% of AUM" && cash.print.stamp === "As of Nov 2026", `FMS cash ${cash.value} ${cash.print.stamp}`);
  assert(cash.change === "" && cash.changes.length === 0, "FMS cash computes no change from the bank's prior survey figure");
  assert(JSON.stringify(shown(cash)) === '["3.6%","3.9%"]' && !/4% line|below 4%/i.test(JSON.stringify(cash)), "FMS cash shows the two printed levels and drops the 4% line");

  const ssi = card("boa-sell-side-indicator");
  assert(ssi.value === "57.0" && ssi.print.stamp === "As of Nov 2026" && ssi.basis === "BofA Global Research", `Sell Side Indicator ${ssi.value} ${ssi.print.stamp}`);
  assert(ssi.change === "−20bp in November (bank-stated)" && ssi.changes[0]?.kind === "bank-stated", `Sell Side Indicator change "${ssi.change}"`);
  assert(JSON.stringify(shown(ssi)) === '["57.0%","51.3%","54.4%","57.5%"]', `Sell Side Indicator cells ${shown(ssi)}`);
  assert(!/57\.2/.test(JSON.stringify(ssi)), "the October cross-check reading is not shipped");

  const buying = card("boa-client-net-buying");
  assert(buying.print.stamp === "As of 11/23-11/27" && !/2026/.test(buying.print.stamp), `client buying stamp ${buying.print.stamp}`);
  assert(buying.approx && buying.value === "~+1,500" && buying.cells.every((item) => item.approx && item.text.startsWith("~")), "client buying values are all axis estimates with ~");
  const hf = buying.rows.items.find((item) => item.label === "Hedge funds");
  assert(hf.bars[0].blank && hf.bars[0].text === "" && hf.bars[1].text === "~−915", "the hedge fund week stays blank; its 4-week average shows");

  const macro = card("desk-cta");
  assert(macro.title === "Systematic macro equity positioning" && macro.house === "gs" && macro.print.stamp === "As of Dec 4, 2026", `systematic macro ${macro.title} ${macro.print.stamp}`);
  assert(!/trend follower|\bCTAs?\b/i.test(`${macro.title} ${macro.sub}`.replace("not a trend-follower-only read", "")), "the combined systematic macro measure is never labeled as trend followers or CTAs");
  assert(macro.value === "3x" && macro.pill === "extreme soft" && bandOf(9).level === macro.pill, `systematic macro ${macro.value} ${macro.pill}`);
  assert(JSON.stringify(shown(macro)) === '["3x","2.5x","5x","below 10th percentile (single digits for most of the week)","$95bn","~$140bn"]', `systematic macro cells ${shown(macro)}`);

  const flows = card("gs-systematic-flows");
  assert(flows.print.stamp === "Published Dec 2, 2026" && !/As of Dec 2/.test(JSON.stringify(flows)), `systematic flows stamp ${flows.print.stamp}`);
  assert(flows.value === "−$270bn" && JSON.stringify(flows.rows.items.map((item) => item.cells.map((c) => c.text))) === '[["+$80bn","+$170bn"],["+$64bn","+$152bn"],["+$16bn","+$8bn"],["$0bn","+$10bn"]]', "systematic flows table is the printed 1-week and 1-month split");
  assert(!/trade idea|idea/i.test(JSON.stringify(flows)), "the trade-ideas section of the note is not shipped");

  const prime = card("gs-prime-hf-flow");
  assert(prime.print.stamp === "As of Nov 18, 2026" && prime.value === "~−5.2%" && prime.approx, `prime flow ${prime.value} ${prime.print.stamp}`);
  assert(JSON.stringify(shown(prime)) === '["~−5.2%","~−2.3%",""]', `prime flow cells ${shown(prime)}`);
  assert(!/leverage|levered/i.test(JSON.stringify(prime)), "the prime flow card is flow, never leverage");
  assert(prime.notes[0] === "Selling was driven by long-and-short sales (~3 to 1), as printed.", `prime flow note keeps the printed phrase: "${prime.notes[0]}"`);
  assert(!/Long sales ran|long sales (ran|outpaced|led)|against short sales/i.test(JSON.stringify(BANK_READS)), "the prime flow note gives no direction the print does not");

  for (const id of ["gs-sentiment", "boa-fms-cash", "desk-cta"]) {
    assert(!INDICATORS.some((indicator) => indicator.id === id && !indicator.bankCard), `${id} renders from its bank print, not the weekly series`);
  }
  assert(!INDICATORS.some((indicator) => /Trend followers/.test(indicator.title)), "no desk read is titled Trend followers (CTAs)");
}

function checkBands(assert, root) {
  for (const [pct, level] of [[24, "extreme soft"], [25, "soft"], [39, "soft"], [40, "mid"], [60, "mid"], [66, "mid"], [67, "crowded"]]) {
    assert(levelOf(pct) === level && bandOf(pct).level === level, `pack band at ${pct} is ${level}`);
  }
  for (const [pct, word] of [[39, "Soft"], [40, "Mid"], [60, "Mid"], [66, "Mid"], [67, "Crowded"]]) {
    assert(leanOf(pct).word === word && leanOf(pct).tone === word.toLowerCase(), `overview tile at ${pct} leans ${leanOf(pct).word}, want ${word}`);
  }
  assert(GLOW_SOFT_MAX === 24 && extremeOf(24) === "soft" && extremeOf(25) === null, "the soft glow is the extreme soft band, under 25");

  for (const indicator of INDICATORS) {
    const read = readFiled(indicator);
    const words = [read.ends[0].toLowerCase(), "mid", read.ends[1].toLowerCase(), "extreme soft", "soft", "crowded"];
    assert(read.change === "" && !read.pill.includes("→") && words.includes(read.pill), `${indicator.id} desk card shows the filed print only, got "${read.pill}" "${read.change}"`);
  }

  const src = join(root, "src");
  for (const name of readdirSync(src).filter((file) => /\.(js|css)$/.test(file))) {
    const text = readFileSync(join(src, name), "utf8");
    assert(!/\b(pct|points|mid|value) (>=|<|>) 60\b|\b0\.60\b/.test(text), `src/${name} keeps a 0.60 zone cut`);
  }
  const desk = readFileSync(join(src, "desk.js"), "utf8");
  const zone = desk.match(/function zoneWord[\s\S]*?\n\}/)?.[0] ?? "";
  assert(zone.includes("levelOf(pct)") && !/\b(20|60|80)\b/.test(zone), "zoneWord reads the pack bands");
  const css = readFileSync(join(src, "styles.css"), "utf8");
  assert(/\.z-soft \{ flex: 40 1 0;/.test(css) && /\.z-mid \{ flex: 27 1 0;/.test(css) && /\.z-crowd \{ flex: 33 1 0;/.test(css), "bar zones are 40 / 27 / 33, the pack bands");
  const svg = readFileSync(join(src, "chart-svg.js"), "utf8");
  assert(svg.includes("(240 - 6) * 0.4") && svg.includes("(240 - 6) * 0.27") && svg.includes('levelOf(pct) === "crowded"'), "mini tracks use the pack bands");

  const injected = publicCrossAssetDoc({ product: "p", sourceLabel: "s", house: "jpm", scale: "x", prints: [{ asOf: "2026-11-03", crossAsset: { Equities: 0.66, Rogue: 0.5 }, sectors: { XLF: 0.31 } }] });
  assert(JSON.stringify(injected.prints[0]) === '{"asOf":"2026-11-03","crossAsset":{"Equities":0.66}}', "the public cross-asset file keeps whitelisted lines only");
}

const TEXT = (selector) => `document.querySelector(${JSON.stringify(selector)})?.textContent.trim() ?? null`;
const CLASS = (selector) => `document.querySelector(${JSON.stringify(selector)})?.className ?? null`;

async function checkDomOnce(assert, root) {
  await withBuiltSite(root, async (page) => {
    const open = [];
    const openPage = async (...args) => {
      const view = await page(...args);
      open.push(view);
      return view;
    };
    try {
      const desk = await openPage("/positioning-pct/positioning/desk/");
      if (!(await desk.waitFor(`document.querySelector('[data-id="jpm-cross-asset"] [data-asset]') && document.querySelector('[data-id="desk-cta"]') && document.querySelector('.ov-tile')`))) {
        assert(false, `desk page renders: ${await desk.state()}`);
        return;
      }
      const lines = await desk.evaluate(`[...document.querySelectorAll('[data-id="jpm-cross-asset"] .mon-row[data-asset]')].map((row) => row.dataset.asset)`);
      assert(JSON.stringify(lines) === JSON.stringify(CROSS_ASSET_LINES), `DOM cross-asset lines are the whitelist, in order: ${lines}`);
      for (const [asset, crowded] of [["Equities", false], ["Govt Bonds", false], ["Japan Equities", false], ["Dollar", true], ["EM Equities", true]]) {
        const cls = await desk.evaluate(CLASS(`[data-id="jpm-cross-asset"] .mon-row[data-asset="${asset}"]`));
        assert(cls?.includes("is-crowded") === crowded, `DOM ${asset} row class "${cls}" at the 0.67 cut`);
      }
      assert((await desk.evaluate(CLASS('[data-id="jpm-cross-asset"] .mon-row[data-asset="Equities"] .mon-value'))) === "mon-value t-mid", "DOM Equities 0.66 value tone is mid");
      assert((await desk.evaluate(TEXT('[data-id="jpm-broad"] .icard-figure .status'))) === "mid" && (await desk.evaluate(CLASS('[data-id="jpm-broad"] .icard-figure .status'))) === "status lv-mid", "DOM broad equity pill reads mid");
      assert((await desk.evaluate(TEXT('[data-id="jpm-broad"] .mon-asof'))) === "As of Nov 3, 2026", "DOM broad equity card stamp is the Nov 3 print");
      assert((await desk.evaluate(TEXT('[data-id="jpm-broad"] .icard-change'))) === "Unchanged, Nov 3, 2026 vs Oct 6, 2026 print", "DOM broad equity change is between the two prints");
      const tile = await desk.evaluate(`(() => { const t = document.querySelector('.ov-tile[href="#broad"]'); return t && { cls: t.className, lean: t.querySelector('.ov-lean').className + '|' + t.querySelector('.ov-lean').textContent, meta: t.querySelector('.ov-meta').textContent }; })()`);
      assert(tile && tile.lean === "ov-lean lv-mid|Mid" && !tile.cls.includes("is-crowded") && tile.meta.startsWith("Median 66th"), `DOM broad tile ${JSON.stringify(tile)}`);
      const futures = await desk.evaluate(TEXT('.ov-tile[href="#futures"] .ov-meta'));
      const used = (futures ?? "").match(/^Median \d+(?:st|nd|rd|th) \((\d+) of (\d+) reads\) · /);
      assert(used && Number(used[1]) < Number(used[2]), `DOM futures tile names the reads its median uses: ${futures}`);
      assert(/^Median 66th \(\d+ of \d+ reads\) · /.test(tile.meta), `DOM broad tile names the reads its median uses: ${tile.meta}`);
      const deskText = await desk.evaluate("document.querySelector('main')?.innerText ?? document.body.innerText");
      const stale = deskText.match(/Crowded\s*·?\s*Median 66th|Trend followers \(CTAs\)|wks ago|very crowded|very soft|→ (stretching|unwinding|steady)/g);
      assert(!stale, `DOM desk drops the 0.60 tile, the CTA label, drift chips, and week-window changes: ${stale}`);
      for (const [id, stamp] of [["gs-sentiment", "As of Dec 4, 2026"], ["boa-fms-cash", "As of Nov 2026"], ["boa-sell-side-indicator", "As of Nov 2026"], ["boa-client-net-buying", "As of 11/23-11/27"], ["desk-cta", "As of Dec 4, 2026"], ["gs-systematic-flows", "Published Dec 2, 2026"], ["gs-prime-hf-flow", "As of Nov 18, 2026"]]) {
        assert((await desk.evaluate(TEXT(`[data-id="${id}"] .mon-asof`))) === stamp, `DOM ${id} stamp ${stamp}`);
      }
      const approx = await desk.evaluate(`[...document.querySelectorAll('[data-id="boa-client-net-buying"] .row-value')].map((node) => node.classList.contains('is-blank') ? 'blank' : node.textContent)`);
      assert(approx.filter((text) => text === "blank").length === 1 && approx.filter((text) => text !== "blank").every((text) => /^~.*approx\.$/.test(text)), `DOM client buying cells ${approx}`);

      if (!(await desk.waitFor(`document.querySelector('#study-summary')?.textContent.includes('Crowded:') && !document.querySelector('#study-body .hint')`))) {
        assert(false, `desk study block renders from the latest sector print: ${await desk.state()}`);
        return;
      }
      const study = await desk.evaluate(`({ count: document.querySelector('#study-count').textContent, summary: document.querySelector('#study-summary').textContent, text: document.querySelector('#study').innerText })`);
      assert(study.count === "JPM · as of Nov 3, 2026", `DOM study count names the Nov 3, 2026 print: ${study.count}`);
      assert(study.summary.startsWith("Latest JPM sector print, as of Nov 3, 2026. ") && study.summary.includes("Crowded: XLE 0.77 · XLY 0.73."), `DOM study summary reads the Nov 3, 2026 print: ${study.summary}`);
      assert(!/this week|Oct 6/i.test(study.text), "DOM study block never says this week and never reads the Oct 6 print");

      const charts = await openPage("/positioning-pct/positioning/charts/");
      if (!(await charts.waitFor(`document.querySelector('#broad-equity .pchart-stamp')`))) {
        assert(false, `charts page renders the broad equity stamp: ${await charts.state()}`);
        return;
      }
      assert((await charts.evaluate(TEXT("#broad-equity .pchart-figure .status"))) === "mid" && (await charts.evaluate(TEXT("#broad-equity .pchart-stamp"))) === "Value 0.66 as of Nov 3, 2026 · J.P. Morgan Flows & Liquidity", "DOM charts broad equity: the Nov 3 stamp names only the Nov 3 value, Mid");
      assert((await charts.evaluate(TEXT("#broad-equity .pchart-line-end"))) === "Weekly line ends Oct 23, 2026; the Nov 3, 2026 print is not on the line.", "DOM charts broad equity labels the line's own last date");
      assert((await charts.evaluate(TEXT("#broad-equity .basis"))) === "J.P. Morgan Flows & Liquidity · as of Nov 3", "DOM charts broad equity header names the Nov 3 print, not the Oct 6 ref chart");
      const chartsText = await charts.evaluate("['#broad-equity', '#fund-managers', '#risk-appetite'].map((id) => document.querySelector(id)?.innerText ?? '').join(' ')");
      const staleCharts = chartsText.match(/crowded → unwinding|4% line|Cash level|US equity sentiment indicator/g);
      assert(!staleCharts, `DOM charts page drops the weekly crowded read, the illustrative cash view, and the weekly GS sentiment: ${staleCharts}`);

      /* Pin W44 by week query so this assert does not drift when a newer pack becomes latest. */
      const ideas = await openPage("/positioning-pct/positioning/ideas/?week=2026-10-30");
      const ideasReady = await ideas.waitFor(`[...document.querySelectorAll('.pack-figure')].some((node) => node.textContent.includes('Equities percentile') && node.querySelector('.status'))`);
      if (!ideasReady) {
        assert(false, `trade ideas renders the W44 pack: ${await ideas.state()}`);
        return;
      }
      const broadFigure = await ideas.evaluate(`[...document.querySelectorAll('.pack-figure')].find((node) => node.textContent.includes('Equities percentile')).querySelector('.status').className + '|' + [...document.querySelectorAll('.pack-figure')].find((node) => node.textContent.includes('Equities percentile')).querySelector('.status').textContent`);
      assert(broadFigure === "status lv-mid|mid → unwinding", `DOM trade ideas W44 Equities 0.66 ${broadFigure}`);

      const home = await openPage("/positioning-pct/desk/");
      if (!(await home.waitFor(`[...document.querySelectorAll('li')].some((node) => node.textContent.startsWith('Financials are at'))`))) {
        assert(false, `dashboard renders the bull case: ${await home.state()}`);
        return;
      }
      const homeLine = await home.evaluate(`[...document.querySelectorAll('li')].find((node) => node.textContent.startsWith('Financials are at')).textContent`);
      assert(homeLine === "Financials are at the 31st on the Nov 3, 2026 sector print, soft.", `DOM dashboard Financials label: ${homeLine}`);
      for (const path of ["/positioning-pct/", "/positioning-pct/desk/", "/positioning-pct/positioning/", "/positioning-pct/positioning/desk/", "/positioning-pct/positioning/charts/"]) {
        const view = path === "/positioning-pct/desk/" ? home : path === "/positioning-pct/positioning/desk/" ? desk : path === "/positioning-pct/positioning/charts/" ? charts : await openPage(path);
        if (view !== home && view !== desk && view !== charts) await view.waitFor(`document.readyState === 'complete'`);
        const bare = await view.evaluate(`document.body.innerText.match(/.{0,30}\\bOct 6\\b(?!, 2026).{0,20}/g)`);
        assert(!bare, `DOM ${path} writes Oct 6 as Oct 6, 2026: ${bare}`);
      }

      const brief = await openPage("/positioning-pct/insight/vol/");
      if (!(await brief.waitFor(`document.readyState === 'complete' && document.querySelector('template#vault-content')`))) {
        assert(false, `desk brief page loads: ${await brief.state()}`);
        return;
      }
      await brief.evaluate(`(() => { const t = document.querySelector('template#vault-content'); t.after(t.content.cloneNode(true)); document.dispatchEvent(new CustomEvent('vault-open')); return true; })()`);
      if (!(await brief.waitFor(`[...document.querySelectorAll('.pulse-card .pulse-lbl')].some((node) => node.textContent === 'Broad equity')`))) {
        assert(false, `the desk brief renders its Broad equity card: ${await brief.state()}`);
        return;
      }
      const layer = await brief.evaluate(`(() => { const c = [...document.querySelectorAll('.pulse-card')].find((node) => node.querySelector('.pulse-lbl')?.textContent === 'Broad equity'); return c ? c.querySelector('.pulse-pctl').textContent + '|' + c.querySelector('.pulse-chip').textContent : null; })()`);
      assert(layer === "66th|mid", `DOM desk brief Broad equity theme ${layer}`);

      assert((await ideas.evaluate(TEXT(".page-head .pack-relabel"))) === BAND_RELABEL.note, "trade ideas W44 shows the re-label note");

      for (const width of [390, 1280]) {
        const narrow = await openPage("/positioning-pct/positioning/desk/", { width });
        if (!(await narrow.waitFor(`document.querySelector('[data-id="boa-client-net-buying"] .row-zero')`))) {
          assert(false, `desk renders client buying at ${width}: ${await narrow.state()}`);
          return;
        }
        const zeros = await narrow.evaluate(`[...document.querySelectorAll('[data-id="boa-client-net-buying"] .rows-pairs .row-track .row-zero')].map((node) => Math.round(node.getBoundingClientRect().left * 10) / 10)`);
        assert(zeros.length === 8 && Math.max(...zeros) - Math.min(...zeros) <= 1, `client buying zero lines line up at ${width}px: ${zeros}`);
      }

      for (const week of BAND_RELABEL.weeks) {
        const filed = await openPage(`/positioning-pct/positioning/ideas/?week=${week}`);
        if (!(await filed.waitFor(`document.querySelector('.page-head .pack-relabel')`))) {
          assert(false, `filed pack ${week} shows the re-label note: ${await filed.state()}`);
          return;
        }
        assert((await filed.evaluate(TEXT(".page-head .pack-relabel"))) === BAND_RELABEL.note, `filed pack ${week} re-label note text`);
      }

      const vault = await openPage("/positioning-pct/vault/soft-crowded/?week=2026-10-30");
      if (!(await vault.waitFor(`document.readyState === 'complete' && document.getElementById('pack') && !document.querySelector('template#vault-content')`))) {
        assert(false, `vault W44 page loads: ${await vault.state()}`);
        return;
      }
      if (!(await vault.waitFor(`[...document.querySelectorAll('li')].some((node) => node.textContent.startsWith('Financials are at'))`))) {
        assert(false, `vault W44 renders the bull case: ${await vault.state()}`);
        return;
      }
      const filedLine = await vault.evaluate(`[...document.querySelectorAll('li')].find((node) => node.textContent.startsWith('Financials are at')).textContent`);
      assert(filedLine === "Financials are at the 18th in the W44 pack (carried forward from Oct 23), extreme soft.", `DOM filed W44 Financials line: ${filedLine}`);
    } finally {
      for (const view of open) await view.close().catch(() => {});
    }
  });
}

async function checkDom(assert, root) {
  let last = null;
  for (let attempt = 1; attempt <= 2; attempt += 1) {
    let failed = 0;
    const report = [];
    const probe = (ok, msg) => {
      if (!ok) {
        failed += 1;
        report.push(msg);
      }
    };
    try {
      await checkDomOnce(probe, root);
    } catch (error) {
      failed += 1;
      report.push(error?.message || String(error));
    }
    if (!failed) return;
    last = report.join("; ");
    if (attempt === 1) console.warn(`DOM check retry after: ${last}`);
  }
  assert(false, `DOM check failed after retry: ${last}`);
}

/* Values and dates of the filed W42–W44 packs, locked when their band words were re-labelled. */
const FILED_DIGESTS = {
  "2026-10-16": "bbf4d9536bc31bb9",
  "2026-10-23": "82b7c257b261f991",
  /* Dec 14, 2026: the headline now reads "...vol stress printed 2.98 at 12:18 CT on Oct 30." (it said "prints 2.98."). The time and date are the pack's own backdrop line; no value or date was added or changed. */
  "2026-10-30": "fec7f2cf77aa5b65",
};

/** Every number token in a filed pack, in order: values and dates, not band words. */
export function filedValues(doc) {
  return JSON.stringify(doc).match(/-?\d+(?:\.\d+)?/g) ?? [];
}

export const filedDigest = (doc) => createHash("sha256").update(filedValues(doc).join(" ")).digest("hex").slice(0, 16);

function checkFiledPacks(assert, root) {
  const read = (week) => JSON.parse(readFileSync(join(root, `public/data/vault/soft-crowded/${week}.json`), "utf8"));
  for (const [week, digest] of Object.entries(FILED_DIGESTS)) {
    assert(filedDigest(read(week)) === digest, `filed pack ${week} values or dates changed: ${filedDigest(read(week))} !== ${digest}`);
  }
  assert(JSON.stringify(Object.keys(FILED_DIGESTS)) === JSON.stringify(BAND_RELABEL.weeks), "the value lock covers exactly the re-labelled packs");
  const planted = read("2026-10-16");
  const text = JSON.stringify(planted).replace('"fact":"Desk · CDX 340 bp', '"fact":"Desk · CDX 341 bp');
  assert(text !== JSON.stringify(planted) && filedDigest(JSON.parse(text)) !== FILED_DIGESTS["2026-10-16"], "a planted CDX 340 → 341 in W42 fails the value lock");
  const relabelled = JSON.parse(JSON.stringify(planted).replaceAll('"extreme soft"', '"very soft"'));
  assert(filedDigest(relabelled) === FILED_DIGESTS["2026-10-16"], "band words alone do not move the value lock");
  for (const week of BAND_RELABEL.weeks) assert(bandRelabelNote({ week }) === "Band words re-labelled Dec 5, 2026 to the pack bands (<25 / 25–39 / 40–66 / ≥67); values and dates as filed.", `${week} carries the re-label note`);
  assert(bandRelabelNote({ week: "2026-11-06" }) === "", "a pack filed on the pack bands carries no re-label note");
}

/** One glow cutoff: readings.js owns it, the Desk and the landing read it from there. */
function checkGlow(assert, root) {
  assert(GLOW_SOFT_MAX === READINGS_SOFT && READINGS_SOFT === 24 && READINGS_CROWDED === 90, "Desk glow cutoffs are the readings.js constants");
  const at = (points) => JSON.stringify(landingBand(points));
  assert(at(24) === '{"level":"extreme soft","tone":"soft","glow":"soft"}', `landing 24 is extreme soft with the soft glow: ${at(24)}`);
  assert(at(25) === '{"level":"soft","tone":"soft","glow":null}', `landing exactly 25 is soft with no glow: ${at(25)}`);
  assert(at(89).endsWith('"glow":null}') && JSON.parse(at(90)).glow === "crowded", "landing crowded glow starts at 90");
  for (const points of [0, 24, 25, 39, 40, 66, 67, 89, 90, 100]) assert(JSON.parse(at(points)).glow === extremeOf(points), `landing and Desk glow agree at ${points}`);
  const source = readFileSync(join(root, "src/landing-week.js"), "utf8");
  assert(/import \{[^}]*\bGLOW_CROWDED_MIN\b[^}]*\bGLOW_SOFT_MAX\b[^}]*\blevelOf\b[^}]*\} from "\.\/readings\.js"/.test(source), "landing-week imports levelOf and the glow cutoffs from readings.js");
  const body = source.slice(source.indexOf("export function bandOf"), source.indexOf("export function ordinal"));
  assert(!/\b(24|25|40|67|75|90)\b/.test(body), "landing bandOf hard-codes no cutoff");
  const desk = readFileSync(join(root, "src/desk.js"), "utf8");
  assert(!/const GLOW_(SOFT_MAX|CROWDED_MIN)\s*=/.test(desk), "desk.js declares no glow cutoff of its own");
}

export async function run({ assert, root }) {
  checkCards(assert);
  checkBands(assert, root);
  checkGlow(assert, root);
  checkFiledPacks(assert, root);
  await checkDom(assert, root);
}
