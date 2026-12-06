/**
 * Wall status strip: a single Last Update from the newest date across the
 * committed wall data files, shown in America/Chicago as "Dec 5, 2026".
 */

import { onDeskReady } from "./when-mounted.js";

const BASE = `${import.meta.env?.BASE_URL ?? "/"}data/vault/`;
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function dayLabel(iso) {
  const [year, month, day] = iso.slice(0, 10).split("-").map(Number);
  return `${MONTHS[month - 1]} ${day}, ${year}`;
}

export function ctTime(stamp) {
  const [hour, minute] = stamp.slice(11, 16).split(":").map(Number);
  return `${hour % 12 || 12}:${String(minute).padStart(2, "0")} ${hour < 12 ? "AM" : "PM"} CT`;
}

/** Today's date in Central time, YYYY-MM-DD. */
export function centralToday(now = new Date()) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", { timeZone: "America/Chicago", year: "numeric", month: "2-digit", day: "2-digit" })
      .formatToParts(now)
      .map((part) => [part.type, part.value]),
  );
  return `${parts.year}-${parts.month}-${parts.day}`;
}

/** Weekday sessions after `iso` up to and including `today`, holidays not counted. */
export function sessionsBehind(iso, today) {
  let count = 0;
  const cursor = new Date(`${iso.slice(0, 10)}T12:00:00Z`);
  const end = new Date(`${today}T12:00:00Z`);
  while (cursor < end) {
    cursor.setUTCDate(cursor.getUTCDate() + 1);
    const day = cursor.getUTCDay();
    if (day !== 0 && day !== 6) count += 1;
  }
  return count;
}

/** Age line for a data date: today, one session back, or older. Older than one session reads as behind. */
export function freshness(iso, today) {
  const behind = sessionsBehind(iso, today);
  if (behind <= 0) return { tone: "fresh", text: "Today" };
  if (behind === 1) return { tone: "fresh", text: "Last session" };
  return { tone: "stale", text: `${behind} sessions behind` };
}

/** Collect one YYYY-MM-DD per feed from the same files the wall cards read. */
export function statusLines(files) {
  const lines = [];
  const { svbLatest, svbSeries, csr, mag7, breadth } = files;
  if (svbLatest && svbSeries) {
    const last = svbSeries.points.at(-1);
    lines.push({
      id: "spot-vol-beta",
      name: "Vol Stress",
      date: svbLatest.closed ? svbLatest.session : last.date,
    });
  }
  if (csr) {
    lines.push({ id: "credit-spread-regime", name: "Credit Spread Regime", date: csr.asOf });
  }
  if (mag7) {
    lines.push({ id: "mag7", name: "MAG7 Oscillator", date: mag7.asOf.slice(0, 10) });
  }
  if (breadth) {
    for (const chart of breadth.charts ?? []) {
      const date = chart.asOf || breadth.asOf;
      if (date) lines.push({ id: chart.id, name: chart.id, date: date.slice(0, 10) });
    }
  }
  return lines;
}

/** Newest YYYY-MM-DD across the wall feeds, or "". */
export function latestUpdateDate(lines) {
  const dates = lines.map((line) => (typeof line.date === "string" ? line.date.slice(0, 10) : "")).filter(Boolean).sort();
  return dates.at(-1) ?? "";
}

async function json(path) {
  const res = await fetch(`${BASE}${path}`);
  if (!res.ok) throw new Error(`${path} ${res.status}`);
  return res.json();
}

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

async function render(host) {
  const settle = (promise) => promise.then((value) => value, () => null);
  const [svbLatest, svbSeries, csr, mag7, breadth] = await Promise.all([
    settle(json("spot-vol-beta/latest.json")),
    settle(json("spot-vol-beta/series.json")),
    settle(json("credit-spread-regime/csr.json")),
    settle(json("mag7/oscillator.json")),
    settle(json("breadth/index.json")),
  ]);
  const lines = statusLines({ svbLatest, svbSeries, csr, mag7, breadth });
  const latest = latestUpdateDate(lines);
  const today = centralToday();
  host.replaceChildren();
  if (!latest) {
    host.append(el("p", "hint", "The wall status did not load. Each card still says how old its own data is."));
    return;
  }
  const age = freshness(latest, today);
  const line = el("p", `wall-last-update is-${age.tone}`);
  line.append(el("span", "wall-last-label", "Last Update:"), el("strong", "", dayLabel(latest)));
  host.append(line);
}

if (typeof document !== "undefined") {
  onDeskReady(() => {
    const host = document.getElementById("wall-asof");
    if (!host || host.dataset.ready === "1") return;
    host.dataset.ready = "1";
    render(host).catch((error) => {
      console.error(error);
      host.replaceChildren(el("p", "hint", "The wall status did not load. Each card still says how old its own data is."));
    });
  });
}
