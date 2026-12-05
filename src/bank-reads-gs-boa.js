/**
 * Goldman Sachs and BofA prints as desk cards. Every figure is a `cell` of a
 * signed-off print in `public/data/bank-prints/gs-boa.json`: printed values
 * show as printed, axis reads carry "~" and approx., nulls stay blank.
 */
import doc from "../public/data/bank-prints/gs-boa.json" with { type: "json" };
import { APPROX_NOTE, asOfStamp, asOfText, bankStated, cell, changeBetween, entryOf, fixed, printById, signed, signedWhole } from "./bank-prints.js";

const print = (id) => printById(doc, id);
const stamp = (p) => ({ stamp: asOfStamp(p), asOfLabel: asOfText(p) });
const usd = (value) => `${value < 0 ? "−" : value > 0 ? "+" : ""}$${Math.abs(value)}bn`;
const pct1 = (value) => `${fixed(1)(value)}%`;
const times = (value) => `${value}x`;

function sentimentRead() {
  const older = print("gs-sentiment-2026-11-20");
  const newer = print("gs-sentiment-2026-12-04");
  const now = cell(newer, "sentiment_z", (v) => signed(v));
  const then = cell(older, "sentiment_z", (v) => signed(v));
  const light = cell(newer, "light_threshold", (v) => signed(v));
  const stretched = cell(newer, "stretched_threshold", (v) => signed(v));
  const change = changeBetween(older, newer, "sentiment_z");
  return {
    id: "gs-sentiment",
    after: "jpm-broad",
    section: "broad",
    house: "gs",
    title: "US equity sentiment indicator",
    sub: "A z-score of positioning measures across institutional, retail, and foreign investors. Above +1 is stretched, below −1 is light.",
    value: now.text,
    unit: "z",
    approx: now.approx,
    basis: newer.sourceLabel,
    print: stamp(newer),
    printIds: [older.id, newer.id],
    cells: [now, then, light, stretched],
    changes: change ? [change] : [],
    change: change ? (change.delta === 0 ? `Unchanged, ${change.label}` : `${signed(change.delta)} z, ${change.label}`) : "",
    rows: {
      kind: "scale",
      min: -2,
      max: 2,
      label: `Sentiment ${now.text} z on a −2 to +2 scale, light below ${light.text}, stretched above ${stretched.text}.`,
      ends: ["Light", "Stretched"],
      zones: [
        { from: -2, to: entryOf(newer, "light_threshold").value, tone: "soft" },
        { from: entryOf(newer, "stretched_threshold").value, to: 2, tone: "crowded" },
      ],
      pin: { value: entryOf(newer, "sentiment_z").value, label: `${asOfText(newer)}`, text: now.text, approx: now.approx },
      marks: [
        { value: entryOf(older, "sentiment_z").value, label: `${asOfText(older)}`, text: then.text, approx: then.approx },
        { value: entryOf(newer, "light_threshold").value, label: "Light line", text: light.text, approx: light.approx },
        { value: entryOf(newer, "stretched_threshold").value, label: "Stretched line", text: stretched.text, approx: stretched.approx },
      ],
    },
  };
}

function fmsCashRead() {
  const p = print("boa-fms-cash-2026-11");
  const now = cell(p, "cash_level_pct_aum", pct1);
  const prior = cell(p, "prior_cash_level_pct_aum", pct1);
  return {
    id: "boa-fms-cash",
    after: "boa-fms-crowded",
    section: "retail",
    house: "boa",
    title: "Fund manager cash",
    sub: "Average cash level in the monthly fund manager survey, as a share of assets under management.",
    value: fixed(1)(entryOf(p, "cash_level_pct_aum").value),
    unit: "% of AUM",
    approx: now.approx,
    basis: p.sourceLabel,
    print: stamp(p),
    printIds: [p.id],
    cells: [now, prior],
    changes: [],
    change: "",
    rows: {
      kind: "text",
      items: [
        { label: `${asOfText(p)} survey`, ...now },
        { label: "Prior survey, as printed by the bank", ...prior },
      ],
    },
    notes: ["The prior survey figure is the bank’s own; the desk has no second filed survey to compute a change from."],
  };
}

function ssiRead() {
  const p = print("boa-sell-side-indicator-2026-11");
  const v = (key) => entryOf(p, key).value;
  const latest = cell(p, "latest", pct1);
  const buy = cell(p, "buy_threshold", pct1);
  const avg = cell(p, "fifteen_year_average", pct1);
  const sell = cell(p, "sell_threshold", pct1);
  const stated = bankStated(p, "monthly_change_bank_stated", `${signed(v("monthly_change_bank_stated") * 100, 0)}bp in November (bank-stated)`);
  return {
    id: "boa-sell-side-indicator",
    after: "boa-fms-cash",
    section: "retail",
    house: "boa",
    title: "Sell Side Indicator",
    sub: "Average equity allocation sell-side strategists recommend. Near the sell line is a contrarian warning; near the buy line, a contrarian all-clear.",
    value: fixed(1)(v("latest")),
    unit: "%",
    approx: latest.approx,
    basis: p.sourceLabel,
    print: stamp(p),
    printIds: [p.id],
    cells: [latest, buy, avg, sell],
    changes: [stated],
    change: stated.label,
    rows: {
      kind: "scale",
      min: 50,
      max: 60,
      label: `Sell Side Indicator ${latest.text}, buy line ${buy.text}, 15-year average ${avg.text}, sell line ${sell.text}.`,
      ends: ["Buy signal", "Sell signal"],
      zones: [
        { from: 50, to: v("buy_threshold"), tone: "soft" },
        { from: v("sell_threshold"), to: 60, tone: "crowded" },
      ],
      pin: { value: v("latest"), label: asOfText(p), text: latest.text, approx: latest.approx },
      marks: [
        { value: v("buy_threshold"), label: "Buy line", text: buy.text, approx: buy.approx },
        { value: v("fifteen_year_average"), label: "15-year average", text: avg.text, approx: avg.approx },
        { value: v("sell_threshold"), label: "Sell line", text: sell.text, approx: sell.approx },
      ],
    },
  };
}

function clientBuyingRead() {
  const p = print("boa-client-net-buying-2026-w1123");
  const mn = (value) => signedWhole(value);
  const pair = (key) => {
    const shown = cell(p, key, mn);
    return { ...shown, value: entryOf(p, key).value };
  };
  const total = pair("total_last_week");
  const groups = [
    { label: "Total", bars: [total, pair("total_4wk_avg")] },
    { label: "Institutional", bars: [pair("institutional_last_week"), pair("institutional_4wk_avg")] },
    { label: "Hedge funds", bars: [{ value: null, text: "", approx: false, blank: true }, pair("hedge_funds_4wk_avg")] },
    { label: "Retail", bars: [pair("retail_last_week"), pair("retail_4wk_avg")] },
  ];
  const cells = groups.flatMap((group) => group.bars).filter((bar) => bar.printId);
  return {
    id: "boa-client-net-buying",
    after: "boa-sell-side-indicator",
    section: "retail",
    house: "boa",
    title: "Client net buying by group",
    sub: "Net buying of US stocks by the bank’s clients, $mn: the printed week against the 4-week average.",
    value: total.text,
    unit: "$mn total",
    approx: total.approx,
    basis: p.sourceLabel,
    print: stamp(p),
    printIds: [p.id],
    cells: cells.map(({ value, ...shown }) => shown),
    changes: [],
    change: "",
    rows: {
      kind: "pairs",
      max: 3000,
      legend: ["Week", "4-week avg"],
      items: groups.map((group) => ({
        label: group.label,
        bars: group.bars,
        aria: `${group.label}: week ${group.bars[0].blank ? "not shown" : `${group.bars[0].text} approx.`}, 4-week average ${group.bars[1].text} approx.`,
      })),
    },
    notes: [APPROX_NOTE, "The hedge fund figure for the week is left blank; only its 4-week average is published here.", "The week is printed without a year."],
  };
}

function systematicMacroRead() {
  const p = print("gs-systematic-macro-equity-2026-12-04");
  const v = (key) => entryOf(p, key).value;
  const now = cell(p, "length_now", times);
  const trough = cell(p, "length_trough_this_week", times);
  const after = cell(p, "length_after_baseline", times);
  const band = cell(p, "true_percentile_band");
  const baseline = cell(p, "baseline_1m_buying", (value) => `$${value}bn`);
  const last = cell(p, "chart_last_value", (value) => `$${value}bn`);
  return {
    id: "desk-cta",
    after: "desk-cftc-index",
    section: "futures",
    house: "gs",
    title: "Systematic macro equity positioning",
    sub: "A combined systematic macro measure of equity length on a 0 to 10 min-max scale, not a trend-follower-only read.",
    value: now.text,
    unit: "of 10",
    approx: now.approx,
    pill: "extreme soft",
    tone: "soft",
    basis: p.sourceLabel,
    print: stamp(p),
    printIds: [p.id],
    cells: [now, trough, after, band, baseline, last],
    changes: [],
    change: "",
    rows: {
      kind: "scale",
      min: 0,
      max: 10,
      label: `Length ${now.text} of 10, trough ${trough.text} this week, ${after.text} after the baseline buying.`,
      ends: ["Short", "Max long"],
      zones: [],
      pin: { value: v("length_now"), label: "Now", text: now.text, approx: now.approx },
      marks: [
        { value: v("length_trough_this_week"), label: "Trough this week", text: trough.text, approx: trough.approx },
        { value: v("length_after_baseline"), label: `After ${baseline.text} of baseline buying over a month`, text: after.text, approx: after.approx },
      ],
    },
    moreRows: [
      {
        kind: "text",
        items: [
          { label: "Percentile rank", ...band },
          { label: "Estimated global equity position, last chart point", ...last },
        ],
      },
    ],
    notes: ["Extreme soft is the pack band for a percentile under 25; the bank places this measure below the 10th."],
  };
}

function systematicFlowsRead() {
  const p = print("gs-systematic-flows-2026-12-02");
  const sold = cell(p, "sold_last_3m", usd);
  const row = (label, week, month) => ({ label, cells: [cell(p, week, usd), cell(p, month, usd)] });
  const items = [
    row("Total", "expected_1w_total", "expected_1m_total"),
    row("CTA", "expected_1w_cta", "expected_1m_cta"),
    row("Vol control", "expected_1w_vol_control", "expected_1m_vol_control"),
    row("Risk parity", "expected_1w_risk_parity", "expected_1m_risk_parity"),
  ];
  return {
    id: "gs-systematic-flows",
    after: "desk-cta",
    section: "futures",
    house: "gs",
    title: "Systematic flows",
    sub: "Equities sold by systematic strategies over the last three months, and the bank’s expected buying in an up, moderate tape.",
    value: sold.text,
    unit: "sold, 3 months",
    approx: sold.approx,
    basis: p.sourceLabel,
    print: stamp(p),
    printIds: [p.id],
    cells: [sold, ...items.flatMap((item) => item.cells)],
    changes: [],
    change: "",
    rows: {
      kind: "table",
      title: "Expected buying, up moderate tape",
      caption: "Expected systematic buying over one week and one month, $bn",
      columns: ["Strategy", "1 week", "1 month"],
      items,
    },
    notes: ["The date is the note’s publish stamp, not a data date."],
  };
}

function primeFlowRead() {
  const p = print("gs-prime-hf-global-equities-flow-2026-11-18");
  const pct = (value) => `${signed(value)}%`;
  const ytd = cell(p, "ytd_net_trading_flow_latest", pct);
  const fourWeek = cell(p, "four_week_gross_flow_marker_nov13", pct);
  const latest = cell(p, "four_week_gross_flow_latest_bar", pct);
  return {
    id: "gs-prime-hf-flow",
    after: "gs-prime-software",
    section: "prime",
    house: "gs",
    title: "Hedge fund global equities flow",
    sub: "Net trading flow in global equities from the prime book, as a share of gross market value. A flow read, not an exposure level.",
    value: ytd.text,
    unit: "YTD",
    approx: ytd.approx,
    basis: p.sourceLabel,
    print: stamp(p),
    printIds: [p.id],
    cells: [ytd, fourWeek, latest],
    changes: [],
    change: "",
    rows: {
      kind: "text",
      items: [
        { label: "Year-to-date net trading flow", ...ytd },
        { label: "4-week flow, period to Nov 13", ...fourWeek },
        { label: "4-week flow, latest bar", ...latest },
      ],
    },
    notes: [
      `Selling was driven by long-and-short sales (${entryOf(p, "long_to_short_sales_ratio_text").value}), as printed.`,
      `${entryOf(p, "de_grossing_rank_text").value.replace(/^./, (c) => c.toUpperCase())}, as printed.`,
      APPROX_NOTE,
    ],
  };
}

export const BANK_READS = [sentimentRead(), fmsCashRead(), ssiRead(), clientBuyingRead(), systematicMacroRead(), systematicFlowsRead(), primeFlowRead()];
