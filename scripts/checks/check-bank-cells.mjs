/**
 * The bank-print cell formatter on fixture prints, so a formatter regression
 * fails even when no shipped print carries the status it breaks.
 *
 *   - AXIS_ESTIMATE renders "~" with the approx. tag, in values and rows
 *   - VERIFIED renders plain; `printed` digits win over the format
 *   - UNREADABLE and NOT_IN_IMAGE render blank, never a number
 */
import { cell } from "../../src/bank-prints.js";
import { cardProblems } from "./card-guards.mjs";

const FIXTURE = {
  id: "fixture-2026-12-01",
  bank: "J.P. Morgan",
  sourceLabel: "J.P. Morgan fixture",
  series: "fixture",
  asOf: "2026-12-01",
  asOfPrecision: "day",
  values: [
    { key: "axis", value: -5.2, unit: "%", status: "AXIS_ESTIMATE" },
    { key: "axis_whole", value: 1500, unit: "$mn", status: "AXIS_ESTIMATE" },
    { key: "printed", value: -0.04, printed: "-0.04", unit: "$bn", status: "VERIFIED" },
    { key: "unreadable", value: null, unit: "%", status: "UNREADABLE" },
    { key: "missing", value: null, unit: "%", status: "NOT_IN_IMAGE" },
  ],
  rows: [{ id: "row-a", label: "Row A", values: [{ key: "axis", value: 2.3, unit: "%", status: "AXIS_ESTIMATE" }] }],
};

export function run({ assert }) {
  const axis = cell(FIXTURE, "axis", (value) => `${value.toFixed(1)}%`);
  assert(axis.text === "~-5.2%" && axis.approx === true && axis.blank === false, `an axis estimate renders "~" with approx., got "${axis.text}" (${axis.approx})`);
  const whole = cell(FIXTURE, "axis_whole", (value) => value.toLocaleString("en-US"));
  assert(whole.text === "~1,500" && whole.approx, `an axis estimate keeps "~" on any format, got "${whole.text}"`);
  const row = cell(FIXTURE, "axis", (value) => value.toFixed(1), { row: "row-a" });
  assert(row.text === "~2.3" && row.approx && row.row === "row-a" && row.status === "AXIS_ESTIMATE", `a row axis estimate renders "~2.3", got "${row.text}"`);
  const printed = cell(FIXTURE, "printed", (value) => value.toFixed(1), { usePrinted: true });
  assert(printed.text === "−0.04" && !printed.approx, `a VERIFIED value keeps its printed digits, got "${printed.text}"`);
  for (const key of ["unreadable", "missing"]) {
    const shown = cell(FIXTURE, key, () => "0");
    assert(shown.text === "" && shown.blank && !shown.approx, `${key} renders blank, got "${shown.text}"`);
  }

  const read = { id: "fixture-card", value: axis.text, approx: true, cells: [axis, row], changes: [], change: "", rows: { kind: "text", items: [{ label: "Axis read", ...row }] }, notes: [] };
  assert(cardProblems(read).length === 0, `a fixture card of axis estimates passes the whole-card guards: ${cardProblems(read).join(" | ")}`);
  const stripped = { ...read, rows: { kind: "text", items: [{ label: "Axis read", ...row, text: row.text.replace(/^~/, "") }] } };
  assert(cardProblems(stripped).length > 0, "a row that drops the axis estimate's \"~\" no longer traces to its cell");
}
