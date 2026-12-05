/**
 * J.P. Morgan, Citadel Securities, and Deutsche Bank prints as desk cards.
 * Every figure is a `cell` of a signed-off print in `public/data/bank-prints/`:
 * printed values show as printed, axis reads carry "~" and approx., nulls stay
 * blank. A change is only ever between two filed prints, with both dates.
 */
import jpm from "../public/data/bank-prints/jpm.json" with { type: "json" };
import extra from "../public/data/bank-prints/desk-extra.json" with { type: "json" };
import { asOfStamp, asOfText, cell, changeBetween, entryOf, fixed, printById, signed } from "./bank-prints.js";
import { levelOf, ordinal } from "./readings.js";

const jpmPrint = (id) => printById(jpm, id);
const extraPrint = (id) => printById(extra, id);
const stamp = (p) => ({ stamp: asOfStamp(p), asOfLabel: asOfText(p), asOfShort: asOfText(p), changeLabel: null });
const toneOf = (level) => (level === "extreme soft" ? "soft" : level);
/** The printed digits in $bn: "−0.04" → "−$0.04bn". A blank stays blank. */
const dollars = (shown) => (shown.blank ? shown : { ...shown, text: shown.text.startsWith("−") ? `−$${shown.text.slice(1)}bn` : `$${shown.text}bn` });
const decimals = (printed) => (String(printed ?? "").split(".")[1] ?? "").length;
/** A change at the precision of the printed values it comes from. */
export function signedBn(value, digits) {
  const text = Math.abs(value).toFixed(digits);
  const zero = Number(text) === 0;
  return `${zero ? "" : value > 0 ? "+" : "−"}$${text}bn`;
}
/** A 0–10 Fear ↔ Confidence gauge keeps its own words: never the Soft ↔ Crowded bands. */
export const pulseThird = (pct) => (pct < 100 / 3 ? "Low" : pct < 200 / 3 ? "Middle" : "High");
const marketLabel = (label) => label.replace(/^(GBP|JPY|EUR)Currency$/, "$1");

export const CTA_PRINT = "jpm-cta-positioning-2026-11-30";
export const TPM_PRINT = "jpm-tpm-2026-11-30";

/** CTA positioning by market: the current percentile only. The chart's position and 4-week change are not printed as numbers. */
export function ctaRows() {
  const p = jpmPrint(CTA_PRINT);
  return p.rows.map((row) => {
    const shown = cell(p, "current_percentile", String, { row: row.id });
    const pct = entryOf(p, "current_percentile", row.id).value;
    const level = levelOf(pct);
    return { id: row.id, label: marketLabel(row.label), section: row.section, pct, display: shown.text, level, tone: toneOf(level), delta: null, cell: shown };
  });
}

function ctaRead() {
  const p = jpmPrint(CTA_PRINT);
  const rows = ctaRows();
  return {
    id: "jpm-cta-positioning",
    after: "desk-cftc-ndx",
    section: "futures",
    house: "jpm",
    title: "CTA positioning by market",
    sub: `Current percentile of CTA positioning in each market, history since ${entryOf(p, "percentile_history_start").value}. 0 is the minimum, 100 the maximum.`,
    value: "",
    ends: ["Soft", "Crowded"],
    bounds: [" · 0", " · 100"],
    assetHead: "Market",
    hideChange: true,
    basis: p.sourceLabel,
    print: stamp(p),
    printIds: [p.id],
    cells: rows.map((row) => row.cell),
    changes: [],
    change: "",
    assets: rows.map(({ cell: _, ...row }) => row),
    pct: null,
    latestNote: "",
    notes: ["The chart prints no year with its date, and no number for the position or its 4-week change, so neither is shown."],
  };
}

function tpmRead() {
  const p = jpmPrint(TPM_PRINT);
  const z = (value) => signed(value);
  const signal = cell(p, "current_signal");
  const header = ["one_week_positioning_change_label", "four_week_positioning_change_label", "last_attractive_signal", "attractive_trigger_3day_avg_4wk_z"].map((key) => cell(p, key, key.endsWith("_z") ? z : String));
  const items = p.rows.map((row) => ({
    label: row.label,
    section: row.kind === "average" ? "Average" : row.category,
    cells: [cell(p, "z_1wk_chg", z, { row: row.id }), cell(p, "z_4wk_chg", z, { row: row.id })],
  }));
  return {
    id: "jpm-tpm",
    after: "jpm-broad",
    section: "broad",
    house: "jpm",
    title: "Tactical Positioning Monitor",
    sub: "Z-scores of the change in equity positioning across volatility, asset manager, retail, and hedge fund measures, with two averages.",
    value: signal.text,
    unit: "signal",
    approx: signal.approx,
    basis: p.sourceLabel,
    print: stamp(p),
    printIds: [p.id],
    cells: [signal, ...header, ...items.flatMap((item) => item.cells)],
    changes: [],
    change: "",
    rows: {
      kind: "text",
      items: [
        { label: "1-week positioning change", ...header[0] },
        { label: "4-week positioning change", ...header[1] },
        { label: "Last Attractive signal (no year printed)", ...header[2] },
        { label: "Attractive when the 3-day average 4Wk z is below", ...header[3] },
      ],
    },
    moreRows: [
      {
        kind: "table",
        title: `${items.length} z-score rows, as printed`,
        caption: "Tactical Positioning Monitor z-scores, 1-week and 4-week change",
        columns: ["Measure", "1Wk chg z", "4Wk chg z"],
        items,
      },
    ],
    notes: ["The 1Wk and 4Wk columns are the bank’s own printed z-scores, not a change the desk computed."],
  };
}

function flowsRead() {
  const older = jpmPrint("jpm-fund-flows-2026-10-28");
  const newer = jpmPrint("jpm-fund-flows-2026-11-25");
  const changes = [];
  const items = newer.rows.map((row) => {
    const then = dollars(cell(older, "four_wk_avg_bn", String, { row: row.id, usePrinted: true }));
    const now = dollars(cell(newer, "four_wk_avg_bn", String, { row: row.id, usePrinted: true }));
    const change = changeBetween(older, newer, "four_wk_avg_bn", { row: row.id });
    if (change) changes.push(change);
    const digits = Math.max(...[older, newer].map((p) => decimals(entryOf(p, "four_wk_avg_bn", row.id).printed)));
    const delta = change ? { derived: "change", row: row.id, text: signedBn(change.delta, digits), approx: false, blank: false } : { text: "", approx: false, blank: true };
    return { label: row.label, section: row.section, cells: [then, now, delta] };
  });
  const label = changes[0]?.label ?? "";
  return {
    id: "jpm-fund-flows",
    after: "jpm-retail-tech",
    section: "retail",
    house: "jpm",
    title: "Fund flows by asset",
    sub: "Mutual fund and ETF flows, 4-week average in $bn, on the two filed prints.",
    value: items[0].cells[1].text,
    unit: `${items[0].label}, 4-week avg`,
    approx: false,
    basis: newer.sourceLabel,
    print: stamp(newer),
    printIds: [older.id, newer.id],
    cells: items.flatMap((item) => item.cells.slice(0, 2)),
    changes,
    change: `Change column: ${label}, from the printed $bn values.`,
    rows: {
      kind: "table",
      caption: `Fund flows, 4-week average $bn, ${asOfText(older)} and ${asOfText(newer)}`,
      columns: ["Asset", asOfText(older).replace(/, \d{4}$/, ""), asOfText(newer).replace(/, \d{4}$/, ""), "Change"],
      items,
    },
  };
}

function citadelRead() {
  const p = extraPrint("citadel-pulse-2026-12-01");
  const v = (key) => entryOf(p, key).value;
  const latest = cell(p, "latest", fixed(1));
  const pctile = cell(p, "one_year_percentile", (value) => ordinal(value));
  const low = cell(p, "one_year_range_low", fixed(1));
  const high = cell(p, "one_year_range_high", fixed(1));
  return {
    id: "citadel-pulse",
    after: "desk-st-composite",
    section: "broad",
    house: "citadel",
    houseLabel: "Citadel Securities",
    title: "Market Intelligence Pulse",
    sub: `A fear and confidence pulse on a 0 to 10 scale: 0 is ${v("scale_min_label")}, 10 is ${v("scale_max_label")}.`,
    value: latest.text,
    unit: "of 10",
    approx: latest.approx,
    pill: `${pulseThird(v("one_year_percentile"))} · ${pctile.text} %ile (1-yr)`,
    tone: "neutral",
    basis: p.sourceLabel,
    print: stamp(p),
    printIds: [p.id],
    cells: [latest, pctile, low, high],
    changes: [],
    change: "",
    rows: {
      kind: "scale",
      min: 0,
      max: 10,
      label: `Pulse ${latest.text} of 10, 1-year range ${low.text} to ${high.text}.`,
      ends: [v("scale_min_label"), v("scale_max_label")],
      zones: [{ from: v("one_year_range_low"), to: v("one_year_range_high"), tone: "range" }],
      pin: { ...latest, value: v("latest"), label: asOfText(p) },
      marks: [
        { ...low, value: v("one_year_range_low"), label: "1-year low" },
        { ...high, value: v("one_year_range_high"), label: "1-year high" },
      ],
    },
    moreRows: [{ kind: "text", items: [{ label: "1-year percentile", ...pctile }] }],
    notes: [
      `An ${v("scale_min_label")} ↔ ${v("scale_max_label")} gauge in its own words. The pill places the printed 1-year percentile, the ${pctile.text}, in the bottom (Low), middle (Middle), or top (High) third of the past year.`,
    ],
  };
}

function deutscheRead() {
  const p = extraPrint("db-systematic-equity-2026-11-12");
  const v = (key) => entryOf(p, key).value;
  const pctText = (value) => `${value}%`;
  const systematic = cell(p, "systematic_equity_percentile", pctText);
  const cta = cell(p, "cta_equities_allocation_percentile", pctText);
  const zLatest = cell(p, "systematic_equity_z_latest", (value) => signed(value));
  const allocation = cell(p, "cta_equities_allocation_latest", pctText);
  const level = levelOf(v("systematic_equity_percentile"));
  return {
    id: "db-systematic-equity",
    after: "jpm-cta-positioning",
    section: "futures",
    house: "db",
    houseLabel: "Deutsche Bank",
    title: "Systematic equity positioning",
    sub: "Percentile of the bank’s systematic equity positioning since 2010, a weighted average of positioning z-scores, with CTA equity exposure.",
    value: systematic.text,
    unit: "percentile since 2010",
    approx: systematic.approx,
    pill: level,
    tone: toneOf(level),
    basis: p.sourceLabel,
    print: stamp(p),
    printIds: [p.id],
    cells: [systematic, cta, zLatest, allocation],
    changes: [],
    change: "",
    pct: v("systematic_equity_percentile"),
    ends: ["Soft", "Crowded"],
    caption: `${ordinal(v("systematic_equity_percentile"))} %ile`,
    rows: {
      kind: "text",
      items: [
        { label: "Systematic equity positioning, percentile since 2010", ...systematic },
        { label: "CTA equity exposure, percentile", ...cta },
        { label: "Systematic equity z-score, latest", ...zLatest },
        { label: "CTA equity allocation, latest", ...allocation },
      ],
    },
    notes: ["The as-of is printed under the CTA panel; the systematic panel carries no date of its own. Blank rows are not printed as numbers on the chart."],
  };
}

export const BANK_READS = [ctaRead(), tpmRead(), flowsRead(), citadelRead(), deutscheRead()];
