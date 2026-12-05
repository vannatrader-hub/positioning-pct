/**
 * J.P. Morgan, Citadel Securities, and Deutsche Bank desk cards, the Dashboard
 * line, and the Round 2 holds.
 *
 *   - CTA positioning by market: the current percentile only, no Nov 2
 *     comparison and no 4-week change
 *   - Tactical Positioning Monitor: NEUTRAL, all 13 printed z rows
 *   - fund flows: a change only from the printed $bn, with both dates
 *   - Deutsche Bank systematic equity is 37% (the sign-off corrects 27)
 *   - held prints (no as-of printed) appear nowhere on the desk
 */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { BANK_READS } from "../../src/bank-reads-jpm.js";
import { jpmHeadline } from "../../src/jpm-headline.js";
import { levelOf } from "../../src/readings.js";
import { SIGNOFF as JPM_SIGNOFF } from "./signoff-jpm.mjs";
import { SIGNOFF as EXTRA_SIGNOFF } from "./signoff-desk-extra.mjs";

/* Signed but held: the chart prints no as-of date, so none of these ship. */
const HELD = [
  { id: "db-consolidated-equity", names: [/consolidated equity/i], values: ["13%"] },
  { id: "ubs-composite-beta", names: [/\bUBS\b/, /composite beta/i], values: [] },
  { id: "gs-risk-sentiment", names: [/bull\s*\/\s*bear market indicator/i, /\bGSBLBR\b/], values: ["68%"] },
  { id: "boa-bull-bear", names: [/bull\s*(&|and)\s*bear/i], values: ["7.2", "7.1", "6.5"] },
];

const card = (id) => BANK_READS.find((read) => read.id === id);

export async function run({ assert, root }) {
  const cta = card("jpm-cta-positioning");
  const ctaLock = JPM_SIGNOFF["jpm-cta-positioning-2026-11-30"];
  assert(cta.basis === "J.P. Morgan Positioning Intelligence" && cta.print.stamp === "As of 30-Nov", `CTA by market ${cta.basis} ${cta.print.stamp}`);
  assert(cta.assets.length === 17 && cta.assets.length === Object.keys(ctaLock.rows).length, `CTA by market has ${cta.assets.length} markets`);
  Object.entries(ctaLock.rows).forEach(([id, values], index) => {
    const asset = cta.assets[index];
    assert(asset.id === id && asset.pct === values.current_percentile[0] && asset.display === String(values.current_percentile[0]), `CTA ${id} ${asset.display}`);
    assert(asset.level === levelOf(asset.pct) && asset.delta === null, `CTA ${id} is on the pack bands with no change`);
    assert(values.position_2_nov[0] === null && values.four_week_change_bps[0] === null, `CTA ${id} Nov 2 position and 4-week change stay null`);
  });
  assert(cta.hideChange && cta.changes.length === 0 && cta.change === "", "CTA by market shows no change column");
  assert(!/Nov 2\b|2-Nov|4-week change|4wk chg|bps/i.test(JSON.stringify({ ...cta, notes: [] })), "CTA by market publishes no Nov 2 comparison and no 4-week change");

  const tpm = card("jpm-tpm");
  const tpmLock = JPM_SIGNOFF["jpm-tpm-2026-11-30"];
  const table = tpm.moreRows[0];
  assert(tpm.value === "NEUTRAL" && tpm.print.stamp === "As of Nov 30, 2026" && tpm.basis === "J.P. Morgan Positioning Intelligence", `TPM ${tpm.value} ${tpm.print.stamp}`);
  assert(table.items.length === 13 && table.items.filter((item) => item.section === "Average").length === 2, `TPM shows ${table.items.length} z rows, 11 metrics plus 2 averages`);
  Object.entries(tpmLock.rows).forEach(([id, values], index) => {
    const item = table.items[index];
    const want = [values.z_1wk_chg[0], values.z_4wk_chg[0]].map((value) => `${value > 0 ? "+" : value < 0 ? "−" : ""}${Math.abs(value).toFixed(1)}`);
    assert(JSON.stringify(item.cells.map((c) => c.text)) === JSON.stringify(want), `TPM ${id} ${item.cells.map((c) => c.text)} !== ${want}`);
  });
  assert(!/13th/.test(JSON.stringify(tpm)), "the unsigned US TPM percentile is not shipped");

  const flows = card("jpm-fund-flows");
  const older = JPM_SIGNOFF["jpm-fund-flows-2026-10-28"].rows;
  const newer = JPM_SIGNOFF["jpm-fund-flows-2026-11-25"].rows;
  assert(flows.print.stamp === "As of Nov 25, 2026" && flows.basis === "J.P. Morgan Flows & Liquidity", `fund flows ${flows.print.stamp}`);
  assert(JSON.stringify(flows.rows.columns) === '["Asset","Oct 28","Nov 25","Change"]', `fund flow columns ${flows.rows.columns}`);
  assert(flows.changes.length === flows.rows.items.length && flows.changes.every((change) => change.label === "Nov 25 vs Oct 28 print"), "every fund flow change is between the two filed prints, with both dates");
  const printedRows = (id) => Object.fromEntries(JSON.parse(readFileSync(join(root, "public/data/bank-prints/jpm.json"), "utf8")).prints.find((p) => p.id === id).rows.map((row) => [row.id, row.values.find((v) => v.key === "four_wk_avg_bn").printed]));
  const printedOld = printedRows("jpm-fund-flows-2026-10-28");
  const printedNew = printedRows("jpm-fund-flows-2026-11-25");
  const asPrinted = (text) => (text.startsWith("-") ? `−$${text.slice(1)}bn` : `$${text}bn`);
  Object.keys(newer).forEach((id, index) => {
    const [oldCell, newCell, changeCell] = flows.rows.items[index].cells;
    assert(oldCell.text === asPrinted(printedOld[id]) && newCell.text === asPrinted(printedNew[id]), `fund flow ${id} shows the printed digits ${printedOld[id]} / ${printedNew[id]}, got ${oldCell.text} / ${newCell.text}`);
    const digits = Math.max(...[printedOld[id], printedNew[id]].map((text) => (text.split(".")[1] ?? "").length));
    const delta = newer[id].four_wk_avg_bn[0] - older[id].four_wk_avg_bn[0];
    const abs = Math.abs(delta).toFixed(digits);
    const text = `${Number(abs) === 0 ? "" : delta > 0 ? "+" : "−"}$${abs}bn`;
    assert(changeCell.text === text, `fund flow ${id} change ${changeCell.text} !== ${text}`);
  });
  assert(flows.rows.items.find((item) => item.label === "EM Bonds").cells.map((c) => c.text).join(" ") === "−$0.04bn −$0.60bn −$0.56bn", "EM Bonds keeps the printed two decimals");

  const citadel = card("citadel-pulse");
  assert(citadel.houseLabel === "Citadel Securities" && citadel.basis === "Citadel Securities" && citadel.print.stamp === "As of Dec 1, 2026", `Citadel ${citadel.basis} ${citadel.print.stamp}`);
  assert(JSON.stringify(citadel.cells.map((c) => c.text)) === '["3.5","16th","1.6","7.6"]' && citadel.value === "3.5" && citadel.unit === "of 10", `Citadel cells ${citadel.cells.map((c) => c.text)}`);
  assert(EXTRA_SIGNOFF["citadel-pulse-2026-12-01"].values.latest[0] === 3.5 && citadel.pill === "extreme soft", "Citadel latest 3.5, 16th percentile is extreme soft on the pack bands");

  const db = card("db-systematic-equity");
  assert(EXTRA_SIGNOFF["db-systematic-equity-2026-11-12"].values.systematic_equity_percentile[0] === 37, "the sign-off lock pins Deutsche Bank systematic equity at 37");
  assert(db.value === "37%" && db.pct === 37 && db.pill === "soft" && !/\b27\b/.test(JSON.stringify(db)), `Deutsche Bank systematic equity reads 37%, not 27: ${db.value}`);
  assert(db.houseLabel === "Deutsche Bank" && db.print.stamp === "As of Nov 12, 2026" && db.cells[1].text === "42%", `Deutsche Bank ${db.print.stamp} CTA ${db.cells[1].text}`);
  assert(db.cells[2].blank && db.cells[3].blank, "Deutsche Bank unlabelled latest markers stay blank");

  const line = jpmHeadline();
  assert(
    line.label === "J.P. Morgan Positioning Intelligence" &&
      line.text === "Tactical Positioning Monitor NEUTRAL as of Nov 30, 2026. CTA positioning as of 30-Nov: 9 of 17 markets are extreme soft; the highest is WTI Crude and Europe Crossover at the 66th, the lowest EUR at the 3rd.",
    `Dashboard JPM line: ${line.text}`,
  );
  assert(readFileSync(join(root, "index.html"), "utf8").includes('data-pulse="pack" data-desk-href="positioning/desk/#themes" data-desk-line="jpm"'), "the Dashboard mounts the JPM desk line");
  assert(!readFileSync(join(root, "positioning/desk/index.html"), "utf8").includes("data-desk-line"), "the desk page keeps its own pack without the Dashboard line");

  const desk = [
    ...readdirSync(join(root, "public/data/bank-prints")).map((name) => readFileSync(join(root, "public/data/bank-prints", name), "utf8")),
    ...readdirSync(join(root, "src")).filter((name) => /^bank-reads-.+\.js$|^jpm-headline\.js$/.test(name)).map((name) => readFileSync(join(root, "src", name), "utf8")),
    JSON.stringify(BANK_READS),
    line.text,
  ].join("\n");
  const signedIds = [...Object.keys(JPM_SIGNOFF), ...Object.keys(EXTRA_SIGNOFF)];
  for (const held of HELD) {
    assert(!signedIds.some((id) => id.startsWith(held.id)) && !desk.includes(held.id), `held ${held.id} has no as-of and does not ship`);
    for (const name of held.names) assert(!name.test(desk), `held ${held.id} is named on the desk (${name})`);
  }
  const heldValues = JSON.stringify([db, citadel].map((read) => read.cells.map((c) => c.text)));
  for (const value of HELD.flatMap((held) => held.values)) assert(!heldValues.includes(`"${value}"`), `held value ${value} is on a desk card`);
}
