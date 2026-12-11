/**
 * Desk brief on Live: public/data/desk/brief.json carries only the Desk
 * Writer's Live copy (title, narrative, original as-of dates) and renders on
 * /desk/, /positioning/charts/, /positioning/desk/ and /vault/. Hard-coded
 * as-of labels on those pages stay neutral until their data paints.
 */

import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { bannedName, publicBannedName } from "../banned-names.mjs";
import { liveBrief, publicSentences, vaultOnlyPrints } from "../desk-brief-live.mjs";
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
