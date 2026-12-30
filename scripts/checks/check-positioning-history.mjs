/* The Live positioning history: Monday weeks from Apr 6, 2026, Desk and bank labels only. */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { bannedName, publicBannedName } from "../banned-names.mjs";
import { buildHistory, gapCollisions, historyProblem, vaultMatchers, vaultOnlyPrints } from "../positioning-history.mjs";

export function run({ assert, root }) {
  const file = readFileSync(join(root, "public/data/desk/positioning-history.json"), "utf8");
  const doc = JSON.parse(file);
  assert(doc.sku === "positioning-history" && doc.count === doc.weeks.length && doc.count >= 36, "the history carries at least the original 36 weeks");
  assert(doc.first === "2026-04-06" && doc.last >= "2026-12-07" && doc.weeks[0].week === doc.first && doc.weeks.at(-1).week === doc.last, "the history runs from Apr 6, 2026 through at least Dec 7, 2026");
  assert(doc.weeks.every((week, i) => i === 0 || week.week > doc.weeks[i - 1].week), "the weeks run in order with no repeats");
  assert(doc.weeks.every((week) => new Date(`${week.week}T12:00:00Z`).getUTCDay() === 1), "every week is a Monday");
  assert(historyProblem(doc) === "", `the history carries no banned name, id, or path (${historyProblem(doc)})`);
  assert(!bannedName(file) && !publicBannedName(file), "the history file names no banned source");
  assert(!/Unattributed/.test(file), "every card carries a bank or Desk label");

  /* Vault-only sector prints (in the Vault basis file, not in the public Desk sector file) stay out. */
  const vaultOnly = vaultOnlyPrints();
  assert(vaultOnly.length > 0 && vaultOnly.every((print) => print.asOf === "2026-10-06"), "the Vault-only sector print is the Oct 6 print");
  const matchers = vaultMatchers(vaultOnly);
  for (const week of doc.weeks) {
    for (const section of week.sections) {
      for (const card of section.cards) {
        for (const field of ["title", "display"]) {
          assert(gapCollisions(card[field], matchers).dropped.length === 0, `${week.week} ${card.bank} ${field} carries no Vault-only sector value`);
        }
        assert(!(/US Equity Sectors/i.test(card.title) && vaultOnly.some((print) => print.asOf === card.asOf)), `${week.week} has no card for the Vault-only print`);
      }
    }
  }
  assert(/—/.test(file), "a dropped value stays a gap");
  assert(!/[-−]—/.test(file), "a gap is a plain dash with no sign before it");

  /* Rebuilding from a pack that quotes a colliding value drops only that value. */
  const log = [];
  const rebuilt = buildHistory([
    {
      weekMonday: "2026-06-08",
      composite: { overall: { score: 0.4, bucket: "soft" } },
      sections: [{ id: "sectors", title: "Sectors", bars: [], cards: [{ bank: "DB", title: "Sector positioning board", display: "XLRE 0.98 · XLE 0.91 · XLU 0.69", asOf: "2026-06-05", state: "live" }] }],
    },
  ], log);
  assert(rebuilt.weeks[0].sections[0].cards[0].display === "XLRE 0.98 · XLE 0.91 · XLU —", "a colliding value becomes a gap; the other numbers are untouched");
  assert(log.length === 1 && log[0].value === "0.69", "the dropped value is logged");
  const signed = buildHistory([
    {
      weekMonday: "2026-04-06",
      composite: { overall: { score: 0.4, bucket: "soft" } },
      sections: [{ id: "sectors", title: "Sectors", bars: [], cards: [
        { bank: "DB", title: "Sector positioning board", display: "XLE 0.38 · XLU 0.26 · XLI -0.18 · XLK -0.34 · XLB -0.39 · XLV -0.39", asOf: "2026-04-02", state: "live" },
      ] }],
    },
  ], []);
  assert(signed.weeks[0].sections[0].cards[0].display === "XLE 0.38 · XLU 0.26 · XLI -0.18 · XLK — · XLB -0.39 · XLV -0.39", "a dropped negative value leaves a plain gap; the other signed numbers keep their sign");

  /* Both pages read the real range and count; no stale hard-coded labels. */
  for (const page of ["positioning/charts/index.html", "positioning/desk/index.html"]) {
    const html = readFileSync(join(root, page), "utf8");
    assert(!/8 weeks of history|Week of Oct 23, 2026/.test(html), `${page} keeps no stale week count or label`);
    assert(html.includes('id="positioning-history"') && html.includes('id="history-hint"') && /id="week"[^>]*\bmax="\d+"/.test(html), `${page} mounts the history slider`);
    assert(html.includes('src="/src/positioning-history.js"'), `${page} loads the history module`);
  }
  const ui = readFileSync(join(root, "src/positioning-history.js"), "utf8");
  assert(ui.includes("${doc.count} weeks of history") && ui.includes("doc.weeks[0].weekLabel") && ui.includes("doc.weeks.at(-1).weekLabel"), "the hint shows the real week count and range");
  for (const piece of ["positioning.js", "charts.js"]) {
    const source = readFileSync(join(root, "src", piece), "utf8");
    assert(!/Week of \$\{reading\.weekLabel\} Desk blend/.test(source), `${piece} no longer writes the stale Oct 23 week line`);
  }
}
