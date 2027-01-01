/**
 * Desk brief on Live: public/data/desk/brief.json carries only the Desk
 * Writer's Live copy (title, narrative, original as-of dates) and renders on
 * /desk/, /positioning/charts/, /positioning/desk/ and /vault/. Hard-coded
 * as-of labels on those pages stay neutral until their data paints.
 */

import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { bannedName, publicBannedName } from "../banned-names.mjs";
import { carryMethodSentences, liveBrief, METHOD_PHRASES, publicSentences, reconcileVol, vaultOnlyPrints } from "../desk-brief-live.mjs";
import { deskFacts, factProblems, num2, shortDay, staleInputs, volLines } from "../desk-brief-facts.mjs";
import { briefDate, briefView, inputsLine, splitLead } from "../../src/desk-narrative.js";

const KEYS = ["sku", "house", "title", "asOf", "publishedAt", "inputsAsOf", "lede", "whatChanged", "report"];
const PAGES = ["desk/index.html", "positioning/charts/index.html", "positioning/desk/index.html", "vault/index.html"];

export async function run({ assert, root }) {
  const path = join(root, "public/data/desk/brief.json");
  assert(existsSync(path), "public/data/desk/brief.json is committed");
  const raw = readFileSync(path, "utf8");
  const brief = JSON.parse(raw);
  assert(JSON.stringify(Object.keys(brief)) === JSON.stringify(KEYS), `desk brief keys are Live copy only: ${Object.keys(brief)}`);
  assert(brief.sku === "desk-brief" && brief.house === "Desk", "desk brief is the Desk read");
  assert(/^\d{4}-\d{2}-\d{2}$/.test(brief.asOf) && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}[+-]\d{2}:\d{2}$/.test(brief.publishedAt), "desk brief keeps its original as-of date and publish time");
  assert(Object.values(brief.inputsAsOf).every((date) => /^\d{4}-\d{2}-\d{2}$/.test(date)), "input dates are plain dates");
  assert(!/metrics|\/workspace|\/home\/|origin\/main|gitRef|\.json\b|https?:\/\//i.test(raw), "desk brief carries no metrics block, paths, git refs, or URLs");
  assert(!bannedName(raw) && !publicBannedName(raw), `desk brief names a banned source: ${bannedName(raw) || publicBannedName(raw)}`);
  const prints = vaultOnlyPrints(root);
  for (const paragraph of [brief.title, brief.lede, ...brief.whatChanged, ...brief.report]) {
    assert(publicSentences(paragraph, prints).dropped === 0, `desk brief quotes a Vault-only sector print: ${paragraph.slice(0, 80)}`);
  }

  /* The brief follows the data files on main: every date and number it quotes for an input is the file's value for that date. */
  const facts = deskFacts(root);
  const problems = factProblems(brief, facts);
  assert(!problems.length, `desk brief quotes dates or numbers the data files do not hold: ${problems.join("; ")}`);
  for (const key of ["composite", "credit", "softVol", "breadth"]) {
    assert(!brief.inputsAsOf[key] || !facts.dates[key] || brief.inputsAsOf[key] <= facts.dates[key], `desk brief input ${key} (${brief.inputsAsOf[key]}) is later than the file (${facts.dates[key]})`);
  }
  assert(brief.asOf === facts.dates.composite && brief.inputsAsOf.composite === facts.dates.composite, `desk brief composite date ${brief.asOf} is the composite file's date ${facts.dates.composite}`);
  const copy = [...brief.whatChanged, ...brief.report, brief.lede, brief.title].join("\n");
  assert(copy.includes("Two Goldman Sachs inputs as of Nov 5 expired") && copy.includes("no new bank print landed"), "desk brief says the Soft to Neutral flip is two Nov 5 Goldman Sachs inputs expiring, with no new bank print");
  assert(copy.includes("For comparison, Nov 2 read 0.71 Crowded."), "desk brief keeps the Nov 2 Crowded comparison");
  assert(!/\bDB\b|Deutsche Bank/.test(raw), "desk brief does not name DB");
  assert(!/(?<!\d)2\.98|Oct 30 desk day/.test(raw), "desk brief carries no stale Oct 30 vol read");

  /* Freshness helpers: a lagging brief is reported, a quoted number the files do not hold is a problem. */
  const gaugeFixture = { points: [{ date: "2026-12-02", value: -0.92 }, { date: "2026-12-03", value: 0.21 }, { date: "2026-12-04", value: 0.14 }, { date: "2026-11-06", value: null, gap: true }, { date: "2026-12-07", value: -0.7 }] };
  assert(shortDay("2026-12-10") === "Dec 10" && shortDay("bad") === null && num2(-0.7) === "-0.70" && num2(0.205) === "0.21", "short days and closes read as the brief prints them");
  const lines = volLines(gaugeFixture);
  assert(lines.paragraph === "Vol. Desk Vol Gauge as of Dec 7: -0.70. Closes on Dec 4 0.14, Dec 3 0.21, Dec 2 -0.92." && lines.bullet === "Desk Vol Gauge closes are filed through Dec 7: Dec 7 -0.70, Dec 4 0.14, Dec 3 0.21.", `vol lines ${lines.paragraph} | ${lines.bullet}`);
  const edition = { report: ["Vol. Desk Vol Gauge as of Dec 11: -2.17. Closes on Dec 10 -0.75, Dec 9 -1.02, Dec 8 -0.57."], whatChanged: ["Desk Vol Gauge closes are filed through Dec 11: Dec 11 -2.17."] };
  assert(reconcileVol(edition, { gauge: gaugeFixture }).length === 2 && edition.report[0] === lines.paragraph && edition.whatChanged[0] === lines.bullet, "a vol close the series does not hold is rewritten from the series");
  assert(reconcileVol(edition, { gauge: gaugeFixture }).length === 0, "a vol line the series holds is left alone");
  const lagging = staleInputs({ inputsAsOf: { composite: "2026-12-08", credit: "2026-12-04", breadth: "2026-12-11" } }, { dates: { composite: "2026-12-08", credit: "2026-12-10", softVol: "2026-12-10", breadth: "2026-12-11" } });
  assert(JSON.stringify(lagging.map((row) => row.key)) === '["credit","softVol"]', `a lagging input is reported: ${JSON.stringify(lagging)}`);
  const wrongFacts = { csr: { asOf: "2026-12-10", z: 2.77, series: { t: ["2026-12-10"], hy: [376], ig: [97] } }, breadth: { nysi: { "2026-12-11": -470.63 }, nasi: { "2026-12-11": -651.19 } }, gauge: gaugeFixture };
  const wrong = { inputsAsOf: { credit: "2026-12-10", breadth: "2026-12-11" }, whatChanged: [], report: ["Credit. As of Dec 10: high yield 355 bp, investment grade 97 bp. z is 2.77.", "Breadth. As of Dec 11: NYSI -470.63 and NASI -651.00.", "Vol. Desk Vol Gauge as of Dec 7: -0.71."] };
  assert(factProblems(wrong, wrongFacts).length === 3, `a credit, breadth, or vol number the files do not hold is a problem: ${factProblems(wrong, wrongFacts)}`);
  const dropped = { lede: "L", title: "T", report: [], whatChanged: ["Positioning is unchanged."] };
  const kept = carryMethodSentences(dropped, { whatChanged: [`Overall is Soft. On Nov 2 it was 0.71 Crowded, ${METHOD_PHRASES[0]}, and Nov 2 is still Crowded.`, `Buckets changed. These come from ${METHOD_PHRASES[1]}, not from a new print.`] });
  assert(kept.length === 2 && dropped.whatChanged.length === 2 && dropped.whatChanged[0].includes(METHOD_PHRASES[0]) && dropped.whatChanged[1].includes(METHOD_PHRASES[1]), "an edition that drops a method sentence gets it back as written");
  assert(carryMethodSentences(dropped, { whatChanged: [] }).length === 0, "a method sentence already in the brief is not added twice");

  const fixture = {
    generatedAt: "2026-12-08T01:46:39-06:00",
    dataAsOf: { deskCompositeLive: "2026-12-05", creditCSR: "2026-12-04 (main)", breadth: "2026-12-07" },
    sources: [{ file: "/workspace/x.json" }],
    admin: { headline: "Admin only", lede: "Admin lede", metrics: { overall: 0.37 } },
    live: {
      headline: "Desk is Soft.",
      lede: "Lede 0.37. On Oct 6, Energy was 0.69. Credit is STRESS.",
      whatChanged: ["One."],
      report: ["Credit. Wide."],
      metrics: { secret: 1 },
    },
  };
  const built = liveBrief(fixture, [{ label: "Oct 6", values: ["0.69"] }]);
  assert(JSON.stringify(Object.keys(built)) === JSON.stringify(KEYS) && built.title === "Desk is Soft." && built.asOf === "2026-12-05", "the publisher keeps only the Live copy and its as-of");
  assert(built.lede === "Lede 0.37. Credit is STRESS." && built.dropped === 1, `the publisher drops the Vault-only sentence: ${built.lede}`);
  assert(JSON.stringify(built.inputsAsOf) === '{"composite":"2026-12-05","credit":"2026-12-04","breadth":"2026-12-07"}', "input dates lose their git notes");
  let refused = false;
  try {
    liveBrief({ ...fixture, live: { ...fixture.live, lede: "See /workspace/a.json" } });
  } catch {
    refused = true;
  }
  assert(refused, "the publisher refuses copy with a path");

  const current = {
    ...fixture,
    generatedAt: "2026-12-08T02:51:02-06:00",
    dataAsOf: { deskCompositeFinal: "generated 2026-12-08 02:49 CT (correction run); overall 0.392 Soft, Unwinding", creditCSR: "2026-12-04 (main)" },
  };
  const currentBrief = liveBrief(current, []);
  assert(currentBrief.asOf === "2026-12-08" && currentBrief.inputsAsOf.composite === "2026-12-08" && currentBrief.publishedAt === "2026-12-08T02:51:02-06:00", `deskCompositeFinal gives the composite's own date: ${currentBrief.asOf}`);
  assert(liveBrief({ ...current, dataAsOf: { deskCompositeLive: "2026-12-05", deskCompositeFinal: "generated 2026-12-08 02:49 CT" } }).asOf === "2026-12-05", "the older deskCompositeLive key still wins when both are present");
  assert(liveBrief({ ...current, dataAsOf: { deskComposite: "generated 2026-12-08 02:49 CT (no newer composite on the box); overall 0.392 Soft" } }).asOf === "2026-12-08", "the deskComposite key of the Dec 14 edition gives the composite's own date");
  assert(liveBrief({ ...current, dataAsOf: { deskCompositeFinal: "generated 2026-12-08 02:49 CT", softVolFile: "2026-12-10 session (origin/main b9f546d); different series" } }).inputsAsOf.softVol === "2026-12-10", "the Soft Vol file date reads as the Soft Vol input");
  let undated = false;
  try {
    liveBrief({ ...current, dataAsOf: { deskCompositeFinal: "correction run, no date given" } });
  } catch (error) {
    undated = /no dated live composite/.test(error.message);
  }
  assert(undated, "no date in the writer's composite as-of is refused, never guessed");
  const logged = liveBrief({ ...fixture, live: { ...fixture.live, lede: "Lede 0.37. On Oct 6, Energy was 0.69. Credit is STRESS." } }, [{ label: "Oct 6", values: ["0.69"] }]);
  assert(JSON.stringify(logged.droppedSentences) === '["lede: On Oct 6, Energy was 0.69."]', `the publisher reports each dropped sentence: ${JSON.stringify(logged.droppedSentences)}`);

  const view = briefView(brief);
  assert(view.eyebrow === `Desk brief · as of ${briefDate(brief.asOf)}` && view.title === brief.title, `brief view ${view.eyebrow}`);
  assert(briefDate("2026-12-05") === "Sat Dec 5, 2026" && briefDate(null) === null, "brief dates read Sat Dec 5, 2026");
  assert(JSON.stringify(splitLead("Credit. As of Dec 4: wide.")) === '{"kw":"Credit.","text":"As of Dec 4: wide."}' && splitLead("Sector board (live Dec 5 file). Soft: Technology.").kw === "Sector board (live Dec 5 file)." && splitLead("Overall went from Crowded to Soft and is Stretching. On Nov 2.").kw === "", "report paragraphs lead with their keyword");
  assert(inputsLine({ composite: "2026-12-05", breadth: "2026-12-07" }) === "Composite Dec 5 · Breadth Dec 7", "inputs line names each input date");

  const js = readFileSync(join(root, "src/desk-narrative.js"), "utf8");
  assert(js.includes("data/desk/brief.json") && js.includes("[data-desk-narrative]"), "the narrative module reads the Live brief");
  for (const page of PAGES) {
    const html = readFileSync(join(root, page), "utf8");
    assert(html.includes('src="/src/desk-narrative.js"') && /<section class="dnar"[^>]*data-desk-narrative/.test(html), `${page} mounts the desk brief`);
  }

  /* Stale as-of labels: data writes them; the HTML only carries neutral loading text. */
  const stale = [
    ["desk/index.html", /as of Fri Oct 30, 2026|through the Fri Oct 30/],
    ["positioning/charts/index.html", /Week of Oct 23, 2026|As of W43 · Fri Oct 23|>Oct 23, 2026</],
    ["positioning/desk/index.html", /as of Nov 3, 2026|Vol gauge week of Oct 23|>Oct 23, 2026</],
    ["vault/index.html", /Week of Oct 23, 2026/],
  ];
  for (const [page, pattern] of stale) assert(!pattern.test(readFileSync(join(root, page), "utf8")), `${page} keeps no hard-coded stale as-of`);
  const charts = readFileSync(join(root, "src/charts.js"), "utf8");
  assert(charts.includes("asof.textContent = text") && charts.includes('scrub.setAttribute("aria-valuetext", text)'), "the sector as-of is written from the series week");
}
