/**
 * Spot Vol Beta card on the Vol · Credit · Momentum wall. Renders only after
 * the Vault gate opens the page.
 *
 * latest.json is the gauge. series.json is one close per session; append a
 * point at the close and leave earlier points alone.
 */

import { TONE, drawDualLine, drawGaugeLine, mountPlot, svg } from "./chart-svg.js";
import { onDeskReady } from "./when-mounted.js";
import { isFamilySurface } from "./family-entry.js";

const DATA = `${import.meta.env?.BASE_URL ?? "/"}data/vault/spot-vol-beta/`;
const DESK_GAUGE = `${import.meta.env?.BASE_URL ?? "/"}data/vault/vol-stress/series.json`;

export const SIGNAL = 2;
export const DIAL_MIN = 0;
export const DIAL_MAX = 4;
const DIAL_GOLD = "var(--gold, #6e5340)";
const DIAL_TRACK = "rgba(var(--p-shade, 24, 28, 31), 0.12)";
const DIAL_NEEDLE = "var(--p-ink, #181c1f)";
const DIAL_HUB = "var(--p-card, #fff)";
export const ESTIMATE_LABEL = "desk estimate";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export function signalOn(value, level = SIGNAL) {
  return Number.isFinite(value) && value >= level;
}

/** Needle position on the 0–4 house dial. The possible-bottom band starts at 2, straight up. */
export function gaugeFraction(value, min = DIAL_MIN, max = DIAL_MAX) {
  if (!Number.isFinite(value) || max <= min) return 0;
  return Math.min(1, Math.max(0, (value - min) / (max - min)));
}

function polar(cx, cy, r, deg) {
  const rad = (deg * Math.PI) / 180;
  return [cx + r * Math.cos(rad), cy - r * Math.sin(rad)];
}

function arcPath(cx, cy, r, fromDeg, toDeg) {
  const [x1, y1] = polar(cx, cy, r, fromDeg);
  const [x2, y2] = polar(cx, cy, r, toDeg);
  return `M ${x1.toFixed(2)} ${y1.toFixed(2)} A ${r} ${r} 0 0 1 ${x2.toFixed(2)} ${y2.toFixed(2)}`;
}

function svbDial(value, level) {
  const cx = 120;
  const cy = 108;
  const r = 74;
  const angle = (fraction) => 180 - fraction * 180;
  const on = signalOn(value, level);
  const root = svg("svg", { viewBox: "0 0 240 142", class: "svb-dial", "aria-hidden": "true" });
  const band = gaugeFraction(level);
  root.append(
    svg("path", {
      d: arcPath(cx, cy, r, angle(0), angle(1)),
      fill: "none",
      stroke: DIAL_TRACK,
      "stroke-width": 14,
      "stroke-linecap": "butt",
    }),
    svg("path", {
      class: "svb-dial-band",
      d: arcPath(cx, cy, r, angle(band), angle(1)),
      fill: "none",
      stroke: DIAL_GOLD,
      "stroke-width": 14,
      "stroke-linecap": "butt",
    }),
  );
  for (let step = 0; step <= 8; step += 1) {
    const a = angle(step / 8);
    const major = step % 2 === 0;
    const [x1, y1] = polar(cx, cy, r - 12, a);
    const [x2, y2] = polar(cx, cy, r - (major ? 22 : 18), a);
    root.append(
      svg("line", {
        x1: x1.toFixed(2),
        y1: y1.toFixed(2),
        x2: x2.toFixed(2),
        y2: y2.toFixed(2),
        stroke: major ? "rgba(var(--p-shade, 24, 28, 31), 0.55)" : "rgba(var(--p-shade, 24, 28, 31), 0.28)",
        "stroke-width": major ? 1.6 : 1,
      }),
    );
  }
  root.append(
    svg("text", { x: cx - r, y: cy + 22, "text-anchor": "middle", class: "svb-dial-tick", "font-size": 12, "font-weight": 650 }, "0"),
    svg("text", { x: cx, y: cy - r - 16, "text-anchor": "middle", class: "svb-dial-mark", "font-size": 12, "font-weight": 700 }, "≥ 2"),
    svg("text", { x: cx + r, y: cy + 22, "text-anchor": "middle", class: "svb-dial-tick", "font-size": 12, "font-weight": 650 }, String(DIAL_MAX)),
  );
  const a = angle(gaugeFraction(value));
  const rad = (a * Math.PI) / 180;
  const nx = Math.cos(rad);
  const ny = -Math.sin(rad);
  const px = -ny;
  const py = nx;
  const tip = r - 20;
  const base = 6.5;
  root.append(
    svg("path", {
      class: "svb-needle",
      d: `M ${(cx + px * base).toFixed(2)} ${(cy + py * base).toFixed(2)} L ${(cx + nx * tip).toFixed(2)} ${(cy + ny * tip).toFixed(2)} L ${(cx - px * base).toFixed(2)} ${(cy - py * base).toFixed(2)} Z`,
      fill: on ? DIAL_GOLD : DIAL_NEEDLE,
    }),
    svg("circle", { cx, cy, r: 9, fill: DIAL_HUB, stroke: on ? DIAL_GOLD : "rgba(var(--p-shade, 24, 28, 31), 0.4)", "stroke-width": 2 }),
    svg("circle", { cx, cy, r: 3.2, fill: on ? DIAL_GOLD : "var(--p-ink, #181c1f)" }),
  );
  return root;
}

export function formatSvb(value) {
  return (Math.round(value * 100) / 100).toFixed(2);
}

export function formatPct(value) {
  const rounded = (Math.round(Number(value) * 100) / 100).toFixed(2);
  const digits = rounded.replace("-", "");
  const sign = rounded.startsWith("-") ? "−" : Number(value) > 0 ? "+" : "";
  return `${sign}${digits}%`;
}

export function formatSpx(value) {
  return Number(value).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export function formatPts(value) {
  const rounded = (Math.round(value * 100) / 100).toFixed(2);
  const digits = rounded.replace("-", "");
  const sign = rounded.startsWith("-") ? "−" : Number(value) > 0 ? "+" : "";
  return `${sign}${digits}`;
}

export function formatSession(iso, { weekday = false } = {}) {
  const [year, month, day] = iso.split("-").map(Number);
  const base = `${MONTHS[month - 1]} ${day}, ${year}`;
  if (!weekday) return base;
  const date = new Date(Date.UTC(year, month - 1, day));
  return `${DAYS[date.getUTCDay()]} ${base}`;
}

export function axisTicks(points) {
  return points.map((point, index) => {
    const previous = points[index - 1];
    const last = index === points.length - 1;
    if (previous && point.date.slice(0, 7) === previous.date.slice(0, 7) && !last) return "";
    const [year, month, day] = point.date.split("-").map(Number);
    const base = `${MONTHS[month - 1]} ${day}`;
    const yearChanged = previous && previous.date.slice(0, 4) !== point.date.slice(0, 4);
    return yearChanged ? `${base} ’${String(year).slice(2)}` : base;
  });
}

export function signalAgreement(gauge, estimate, level = SIGNAL) {
  const gaugeOn = signalOn(gauge, level);
  const estimateOn = signalOn(estimate, level);
  if (gaugeOn && estimateOn) return "Gauge and desk estimate are both at or above 2.";
  if (gaugeOn) return "Gauge is at or above 2. Desk estimate is below 2.";
  if (estimateOn) return "Desk estimate is at or above 2. Gauge is below 2.";
  return "Gauge and desk estimate are both below 2.";
}

/** Visible card name on Live (CEO, Dec 8, 2026). The Family wall keeps its own heading. */
export const CARD_NAME = "Desk Vol Gauge";
const FAMILY_CARD_NAME = "Vol Stress";

export function cardName(doc = globalThis.document) {
  return isFamilySurface(doc) ? FAMILY_CARD_NAME : CARD_NAME;
}

export function spotVolTip(point, level = SIGNAL, name = cardName()) {
  const lines = [
    formatSession(point.date),
    `${name} ${formatSvb(point.svb)}`,
    `S&P 500 ${formatSpx(point.spx)}`,
  ];
  if (signalOn(point.svb, level)) lines.push("Possible bottom");
  if (Number.isFinite(point.vixCloseMove) && point.vixCloseMove >= 2) {
    lines.push(`Formal vol event · VIX ${formatPts(point.vixCloseMove)}`);
  }
  return lines;
}

export function sessionPlain(spx, spxPct) {
  const pct = formatPct(spxPct);
  const move = spxPct < 0 ? `down ${pct.replace("−", "")}` : spxPct > 0 ? `up ${pct.replace("+", "")}` : "unchanged";
  return `S&P 500 at ${formatSpx(spx)}, ${move} on the session.`;
}

export const ORIGIN_LABEL = {
  seed: "Seeded",
  "close-routine": "Close routine",
};

function round2(value) {
  return Math.round(value * 100) / 100;
}

/** SPX percent of a close versus the close before it, rounded to 2 places. */
export function closeSpxPct(point, previous) {
  if (!previous || !Number.isFinite(previous.spx) || previous.spx === 0) return null;
  return round2((point.spx / previous.spx - 1) * 100);
}

/** Close-based read: the ≥ 2 band on the gauge close, and a formal vol event only on a VIX close move of 2 points or more. */
export function closeEvent(point, level = SIGNAL) {
  const band = signalOn(point.svb, level);
  const formal = Number.isFinite(point.vixCloseMove) && point.vixCloseMove >= 2;
  if (band && formal) return { tone: "signal", label: "Formal vol event" };
  if (band) return { tone: "signal", label: "≥ 2 · no formal event" };
  if (formal) return { tone: "mid", label: "VIX close +2 · gauge under 2" };
  return { tone: "mid", label: "Below 2" };
}

/**
 * The next close for series.json, built the way the weekday close routine
 * writes it. Throws when the input would rewrite history or skip a check.
 */
export function buildClose(previous, input) {
  const { date, svb, spx, estimate, vixCloseMove, recordedAt } = input;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date ?? "")) throw new Error("date must be YYYY-MM-DD");
  const [year, month, day] = date.split("-").map(Number);
  const weekday = new Date(Date.UTC(year, month - 1, day)).getUTCDay();
  if (weekday === 0 || weekday === 6) throw new Error(`${date} is not a weekday session`);
  if (previous && date <= previous.date) throw new Error(`${date} is not after the last close ${previous.date}`);
  if (!Number.isFinite(svb) || svb < -8 || svb > 12) throw new Error("svb must be the gauge close, -8 to 12");
  if (!Number.isFinite(spx) || spx < 100 || spx > 20000) throw new Error("spx must be the SPX close");
  if (recordedAt !== undefined && !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}[+-]\d{2}:\d{2}$/.test(recordedAt)) throw new Error("recordedAt must carry a UTC offset");
  const point = { date, svb: round2(svb), spx: round2(spx) };
  if (vixCloseMove !== undefined) {
    if (!Number.isFinite(vixCloseMove) || Math.abs(vixCloseMove) > 30) throw new Error("vixCloseMove must be the VIX close-to-close move in points");
    point.vixCloseMove = round2(vixCloseMove);
  }
  point.origin = "close-routine";
  if (recordedAt) point.recordedAt = recordedAt;
  if (estimate !== undefined) {
    if (!Number.isFinite(estimate) || Math.abs(estimate) > 20) throw new Error("estimate must be the desk estimate close, -20 to 20");
    if (closeSpxPct(point, previous) === null) throw new Error("a desk estimate close needs a prior SPX close");
    point.estimate = { value: round2(estimate) };
  }
  return point;
}

/** The newest closes first, each with its SPX percent and close-based read. */
export function closeRows(series, count = 10) {
  const level = series.signal ?? SIGNAL;
  const points = series.points;
  return points
    .slice(-count)
    .map((point) => {
      const previous = points[points.indexOf(point) - 1];
      const spxPct = closeSpxPct(point, previous);
      const event = closeEvent(point, level);
      return {
        date: point.date,
        dateLabel: formatSession(point.date, { weekday: true }),
        gauge: formatSvb(point.svb),
        gaugeOn: signalOn(point.svb, level),
        estimate: point.estimate ? formatSvb(point.estimate.value) : "—",
        estimateOn: point.estimate ? signalOn(point.estimate.value, level) : false,
        spx: formatSpx(point.spx),
        spxPct: spxPct === null ? "—" : formatPct(spxPct),
        vix: Number.isFinite(point.vixCloseMove) ? formatPts(point.vixCloseMove) : "—",
        event,
        origin: ORIGIN_LABEL[point.origin] ?? "—",
        seeded: point.origin !== "close-routine",
      };
    })
    .reverse();
}

export function readout(latest, series) {
  const level = series.signal ?? SIGNAL;
  const estimate = round2(latest.estimate);
  const last = series.points[series.points.length - 1];
  const gaugeOn = signalOn(latest.gauge, level);
  return {
    gauge: formatSvb(latest.gauge),
    estimate: formatSvb(estimate),
    estimateValue: estimate,
    estimateLabel: ESTIMATE_LABEL,
    agreement: signalAgreement(latest.gauge, estimate, level),
    session: `SPX ${formatSpx(latest.spx)} · ${formatPct(latest.spxPct)} on the session`,
    sessionPlain: sessionPlain(latest.spx, latest.spxPct),
    gaugeOn,
    estimateOn: signalOn(estimate, level),
    feed: latest.live ? "Live gauge" : latest.feedLabel,
    closeNote: latest.closed
      ? `Session close ${formatSession(latest.session, { weekday: true })}.`
      : `The line is session closes through ${formatSession(last.date, { weekday: true })}. The gauge can move through the day and is written onto the line at the close.`,
    formalWait: !latest.closed && gaugeOn ? "A formal vol event still waits on the VIX close." : "",
    last,
  };
}

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function statusPill(text, tone) {
  const status = el("p", `status lv-${tone}`);
  const dot = el("i");
  dot.setAttribute("aria-hidden", "true");
  status.append(dot, document.createTextNode(text));
  return status;
}

function swatch(className) {
  const mark = el("i", `sw ${className}`);
  mark.setAttribute("aria-hidden", "true");
  return mark;
}

/* Desk Vol Gauge (Live): one gauge, green below 2 and red at 2 and above. Series: public/data/vault/vol-stress/series.json. */

const GAUGE_LOW = "var(--mh-soft, #25794a)";
const GAUGE_HIGH = "var(--mh-crowded, #c13b3b)";

export function fmtGauge(value) {
  const text = formatSvb(value);
  return text.startsWith("-") ? `−${text.slice(1)}` : text;
}

const isGap = (point) => point.gap === true || point.value === null || !Number.isFinite(point.value);

/** The latest filed close, its color, and the sessions with no close. Gaps are never filled. */
export function deskGaugeView(series) {
  const level = series.signal ?? SIGNAL;
  const points = series.points ?? [];
  const valued = points.filter((point) => !isGap(point));
  if (!valued.length) throw new Error("desk vol gauge has no close");
  const last = valued.at(-1);
  const on = signalOn(last.value, level);
  return {
    level,
    last,
    on,
    tone: on ? "red" : "green",
    value: fmtGauge(last.value),
    pill: on ? "At or above 2" : "Below 2",
    stamp: `${formatSession(last.date, { weekday: true })} close`,
    gaps: points.filter(isGap).map((point) => point.date),
  };
}

export function deskGaugeTip(point, level = SIGNAL) {
  if (isGap(point)) return [formatSession(point.date, { weekday: true }), CARD_NAME, "No close filed"];
  return [formatSession(point.date, { weekday: true }), `${CARD_NAME} ${fmtGauge(point.value)}`, signalOn(point.value, level) ? "At or above 2" : "Below 2"];
}

function deskGaugeBody(series, view) {
  const body = el("div", "pchart-body");
  const read = el("div", "svb-read is-public is-gauge");
  const num = el("p", `svb-est svb-gauge-value is-${view.tone}`, view.value);
  num.dataset.svbGauge = view.value;
  num.dataset.tone = view.tone;
  num.setAttribute("aria-label", `${CARD_NAME} ${view.value}`);
  const figure = el("div", "svb-public-figure");
  figure.append(num, statusPill(view.pill, view.tone), el("p", "svb-session", view.stamp));
  read.append(figure);

  const plate = el("div", "svb-plot");
  const legend = el("div", "legend");
  const low = el("span");
  low.append(swatch("svb-sw-green"), document.createTextNode("Below 2"));
  const high = el("span");
  high.append(swatch("svb-sw-red"), document.createTextNode("2 and above"));
  legend.append(low, high);
  const host = el("div", "pc-plot");
  host.id = "svb-plot";
  plate.append(legend, host);
  const sessions = el("ul", "visually-hidden");
  for (const point of series.points) sessions.append(el("li", "", deskGaugeTip(point, view.level).join(", ")));
  plate.append(sessions);

  body.append(read, plate);
  if (view.gaps.length) {
    body.append(el("p", "svb-close", `No close is filed for ${view.gaps.map((date) => formatSession(date)).join(" or ")}. Those sessions stay blank.`));
  }
  return body;
}

function gaugeSpec(series, view) {
  const points = series.points;
  return {
    label: `${CARD_NAME} daily closes, ${formatSession(points[0].date)} through ${formatSession(view.last.date)}. Last close ${view.value}, ${view.on ? "at or above 2" : "below 2"}. Green below 2, red at 2 and above. Sessions with no close are left blank.`,
    axisLabel: CARD_NAME,
    labels: axisTicks(points),
    values: points.map((point) => (isGap(point) ? null : point.value)),
    signal: view.level,
    signalLabel: "2",
    lowColor: GAUGE_LOW,
    highColor: GAUGE_HIGH,
    endLabel: `${formatSession(view.last.date).replace(/, \d{4}$/, "")} · ${view.value}`,
    grid: TONE.grid,
    tip: (index) => deskGaugeTip(points[index], view.level),
  };
}

async function loadDeskGauge(card) {
  const res = await fetch(DESK_GAUGE);
  if (!res.ok) throw new Error(`desk vol gauge ${res.status}`);
  const series = await res.json();
  if (series.sku !== "desk-vol-gauge" || !Array.isArray(series.points) || series.points.length < 2) throw new Error("series is not a close line");
  const view = deskGaugeView(series);
  const body = deskGaugeBody(series, view);
  card.querySelector("#svb-asof").textContent = view.stamp;
  card.querySelector("#svb-body").replaceChildren(body);
  const paint = mountPlot(body.querySelector("#svb-plot"), drawGaugeLine);
  paint(gaugeSpec(series, view));
}

function svbBody(series, view) {
  const read = el("div", "svb-read");
  const primary = el("div", "svb-hero");
  const instrument = el("div", "svb-instrument");
  instrument.append(svbDial(Number(view.gauge), series.signal ?? SIGNAL));
  const gauge = el("p", view.gaugeOn ? "pct svb-gauge is-signal" : "pct svb-gauge", view.gauge);
  gauge.dataset.svbGauge = view.gauge;
  gauge.setAttribute("aria-label", `Gauge ${view.gauge}`);
  instrument.append(gauge);
  primary.append(instrument, el("p", "pct-kicker", "Gauge"), statusPill(view.gaugeOn ? "Possible bottom" : "Below 2", view.gaugeOn ? "signal" : "mid"), el("p", "svb-session", view.session));

  const desk = el("div", "svb-desk");
  const est = el("p", view.estimateOn ? "svb-est is-signal" : "svb-est", view.estimate);
  est.dataset.svbEstimate = view.estimate;
  desk.append(est, el("p", "svb-kicker", view.estimateLabel), statusPill(view.estimateOn ? "At or above 2" : "Below 2", view.estimateOn ? "signal" : "mid"));
  read.append(primary, desk);

  const body = el("div", "pchart-body");
  body.append(read, el("p", "svb-agree", view.agreement));
  if (view.formalWait) body.append(el("p", "svb-wait", view.formalWait));

  body.append(closePlate(series, series.signal ?? SIGNAL), closesBlock(series), el("p", "svb-note", series.note), el("p", "svb-close", view.closeNote));
  return body;
}

function closePlate(series, level) {
  const plate = el("div", "svb-plot");
  const legend = el("div", "legend");
  const line = el("span");
  line.append(swatch("svb-sw-line"), document.createTextNode(cardName()));
  const spx = el("span");
  spx.append(swatch("svb-sw-spx"), document.createTextNode("SPX"));
  const band = el("span");
  band.append(swatch("svb-sw-band svb-sw-event"), document.createTextNode("≥ 2 possible bottom"));
  legend.append(line, spx, band);
  const host = el("div", "pc-plot");
  host.id = "svb-plot";
  plate.append(legend, host);
  plate.dataset.host = "1";

  const signals = series.points.filter((point) => signalOn(point.svb, level));
  const list = el("ul", "visually-hidden");
  for (const point of signals) list.append(el("li", "", spotVolTip(point, level).join(", ")));
  if (!signals.length) list.append(el("li", "", "No close at or above 2 in this series."));
  plate.append(list);
  return plate;
}

function closeFigure(label, value, on, note) {
  const box = el("div", on ? "svb-close-figure is-signal" : "svb-close-figure");
  box.append(el("p", "svb-close-label", label), el("p", "svb-close-value", value));
  if (note) box.append(el("p", "svb-close-sub", note));
  return box;
}

function closesBlock(series) {
  const rows = closeRows(series, 10);
  const wrap = el("section", "svb-closes");
  wrap.setAttribute("aria-label", "Session closes");
  const head = el("div", "svb-closes-head");
  head.append(el("h3", "", "Session closes"), el("p", "svb-closes-hint", "One close per session, written after the cash close. The gauge above can move through the day; only closes land here."));
  wrap.append(head);
  if (!rows.length) {
    wrap.append(el("p", "svb-closes-empty", "No session close is recorded yet."));
    return wrap;
  }
  const last = rows[0];
  const latest = el("div", "svb-close-latest");
  latest.append(
    closeFigure("Gauge close", last.gauge, last.gaugeOn, "Gauge"),
    closeFigure(`${ESTIMATE_LABEL} close`, last.estimate, last.estimateOn, last.estimate === "—" ? "Not recorded for this close" : "Desk"),
  );
  const stamp = el("div", "svb-close-stamp");
  stamp.append(
    el("p", "svb-close-date", `${last.dateLabel} close`),
    el("p", "svb-close-sub", `SPX ${last.spx} · ${last.spxPct} · VIX close move ${last.vix}`),
    statusPill(last.event.label, last.event.tone),
  );
  const tag = el("span", last.seeded ? "svb-origin is-seed" : "svb-origin", last.origin);
  stamp.append(tag);
  latest.append(stamp);
  wrap.append(latest);

  const scroller = el("div", "svb-close-scroll");
  const table = el("table", "svb-close-table");
  const thead = el("thead");
  const headRow = el("tr");
  for (const label of ["Session", "Gauge close", "Desk estimate close", "SPX", "SPX %", "VIX move", "Close read", "Entered by"]) headRow.append(el("th", "", label));
  thead.append(headRow);
  const tbody = el("tbody");
  for (const row of rows) {
    const tr = el("tr");
    tr.dataset.session = row.date;
    tr.append(
      el("td", "", row.dateLabel),
      el("td", row.gaugeOn ? "is-num is-signal" : "is-num", row.gauge),
      el("td", row.estimateOn ? "is-num is-signal" : "is-num", row.estimate),
      el("td", "is-num", row.spx),
      el("td", "is-num", row.spxPct),
      el("td", "is-num", row.vix),
      el("td", row.event.tone === "signal" ? "is-signal" : "", row.event.label),
      el("td", row.seeded ? "is-seed" : "", row.origin),
    );
    tbody.append(tr);
  }
  table.append(thead, tbody);
  scroller.append(table);
  wrap.append(scroller);
  const seeded = rows.filter((row) => row.seeded).length;
  wrap.append(
    el(
      "p",
      "svb-closes-hint",
      seeded
        ? `${seeded} of the last ${rows.length} closes are seeded: committed with the wall before the close routine wrote a session. Closes from the routine land on top and earlier points are never rewritten. ≥ 2 on the gauge close is the band, and a formal vol event needs a VIX close move of 2 points or more.`
        : `≥ 2 on the gauge close is the band, and a formal vol event needs a VIX close move of 2 points or more.`,
    ),
  );
  return wrap;
}

function chartSpec(series) {
  const level = series.signal ?? SIGNAL;
  return {
    label: `${cardName()} daily closes, ${formatSession(series.points[0].date)} through ${formatSession(series.points.at(-1).date)}. Last close ${formatSvb(series.points.at(-1).svb)}. S&P 500 on its own scale. Dashed line at ${formatSvb(level)}.`,
    axisLabel: cardName(),
    overlayLabel: "SPX",
    endLabel: `${formatSession(series.points.at(-1).date).replace(/, \d{4}$/, "")} · ${formatSvb(series.points.at(-1).svb)}`,
    labels: axisTicks(series.points),
    primary: series.points.map((point) => point.svb),
    overlay: series.points.map((point) => point.spx),
    signal: level,
    signalLabel: "≥ 2",
    primaryColor: TONE.ink,
    signalColor: "var(--warn-ink, #6e5340)",
    overlayColor: "var(--chart-cat-2, #5a6f80)",
    overlayFill: "rgba(var(--p-shade, 24, 28, 31), 0.06)",
    bandFill: "rgba(var(--gold-rgb, 110, 83, 64), 0.22)",
    markFill: "rgba(var(--gold-rgb, 110, 83, 64), 0.4)",
    grid: TONE.grid,
    tip: (index) => spotVolTip(series.points[index], level),
  };
}

async function load(card) {
  if (!isFamilySurface()) return loadDeskGauge(card);
  const indexRes = await fetch(`${DATA}index.json`);
  if (!indexRes.ok) throw new Error(`index ${indexRes.status}`);
  const files = await indexRes.json();
  const seriesRes = await fetch(`${DATA}${files.series}`);
  const latestRes = await fetch(`${DATA}${files.latest}`);
  if (!seriesRes.ok || !latestRes.ok) throw new Error("spot vol beta files missing");
  const series = await seriesRes.json();
  const latest = await latestRes.json();
  if (series.sku !== "spot-vol-beta" || !Array.isArray(series.points) || series.points.length < 2) throw new Error("series is not a close line");
  if (typeof latest.gauge !== "number" || typeof latest.estimate !== "number" || typeof latest.spxPct !== "number") throw new Error("gauge is missing its desk estimate");
  const view = readout(latest, series);
  const body = svbBody(series, view);
  card.querySelector("#svb-asof").textContent = `${latest.asOfLabel} · ${view.feed}`;
  card.querySelector("#svb-body").replaceChildren(body);
  const host = body.querySelector("#svb-plot");
  const paint = mountPlot(host, drawDualLine);
  paint(chartSpec(series));
}

if (typeof document !== "undefined") {
  onDeskReady(() => {
    const card = document.getElementById("spot-vol-beta");
    if (!card || card.dataset.ready === "1") return;
    card.dataset.ready = "1";
    load(card).catch((error) => {
      console.error(error);
      const status = card.querySelector("#svb-status");
      if (status) status.textContent = `${cardName()} did not load. Refresh to try again.`;
    });
  });
}
