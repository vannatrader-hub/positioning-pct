/**
 * Landing page reads. Pure, so `npm run check` can test them without a page.
 *
 * "This week" is the Desk's own one-line read from the Soft ↔ Crowded pack. It is
 * shown only when the latest pack week is the current ISO week on the America/Chicago
 * calendar. Otherwise the landing shows the standing thesis. Nothing here writes a read.
 */
import { isoWeek, isoWeekRange } from "./iso-week.js";
import { deskDay, publicDeskItems } from "./new-today-window.js";
import { GLOW_CROWDED_MIN, GLOW_SOFT_MAX, levelOf } from "./readings.js";

export const THESIS = "See what's soft. Know what's crowded.";
export const PACK_INDEX = "data/vault/soft-crowded/index.json";
export const PACK_PRINTS = "data/desk/cross-asset-prints.json";
export const NEW_TODAY_FEED = "data/new-today.json";
export const LANDING_ROWS = 1;
export const FILED_LINE = "Equities";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

/** "Mon Nov 30, 2026" for a YYYY-MM-DD calendar date. */
export function longDate(day) {
  const [year, month, date] = day.split("-").map(Number);
  const weekday = new Date(Date.UTC(year, month - 1, date, 12)).getUTCDay();
  return `${WEEKDAYS[weekday]} ${MONTHS[month - 1]} ${date}, ${year}`;
}

/** Today's desk day (Chicago calendar) for an instant. */
export function todayOf(now = new Date()) {
  return deskDay(now);
}

function latestPrint(prints, today) {
  const filed = (prints?.prints ?? []).filter((print) => typeof print.asOf === "string" && print.asOf <= today);
  return filed.sort((a, b) => (a.asOf < b.asOf ? -1 : a.asOf > b.asOf ? 1 : 0)).at(-1) ?? null;
}

/**
 * The weekly headline for `today` (YYYY-MM-DD, Chicago calendar).
 * `index` is the pack index; `prints` is the dated basis file. Either may be null.
 */
export function weeklyHeadline({ index, prints = null, today }) {
  const week = isoWeek(today);
  const latest = (index?.weeks ?? []).find((row) => row.week === index?.latest) ?? null;
  const line = typeof latest?.headline === "string" ? latest.headline.trim() : "";
  const fresh = Boolean(latest && latest.isoWeek === week && line);
  const print = latestPrint(prints, today);
  return {
    fresh,
    week,
    weekStart: isoWeekRange(week).start,
    headline: fresh ? line : THESIS,
    latest: latest
      ? { week: latest.week, isoWeek: latest.isoWeek, weekLabel: latest.weekLabel, carryForward: latest.carryForward ?? null }
      : null,
    basis: print ? { asOf: print.asOf, house: prints?.house ?? null } : null,
  };
}

export const NO_READ_DECK = "No new Desk read yet this week.";

/**
 * What This week paints. A fresh read is the headline; without one the section
 * shows a mono deck line instead, so the hero line is never repeated on the page.
 */
export function weekView(read) {
  if (read.fresh) {
    const carried = read.latest?.carryForward ? ` Sector columns are carried from the ${longDate(read.latest.carryForward)} Desk freeze.` : "";
    return {
      fresh: true,
      headline: read.headline,
      meta: `Desk read · ${read.week} · week of ${read.latest.weekLabel}`,
      note: `This week's one-line Desk read of where the crowd sits.${carried} Open the Desk for every card, the Market Health board, and the wall behind it.`,
      cta: "Open this week’s read ",
    };
  }
  return {
    fresh: false,
    deck: NO_READ_DECK,
    meta: `${read.week} · week of ${longDate(read.weekStart)}`,
    note: read.latest
      ? `The latest Desk read is from the week of ${read.latest.weekLabel}. A new one-line read lands here each week.`
      : "A new one-line Desk read lands here each week.",
    cta: "Open the latest read ",
  };
}

/** Split a line into plain, soft, and crowded runs so signal words take their color. */
export function signalParts(text) {
  const parts = [];
  const pattern = /\b(soft(?:er|ened|ening)?|crowd(?:ed|ing))\b/gi;
  let at = 0;
  for (const match of text.matchAll(pattern)) {
    if (match.index > at) parts.push({ text: text.slice(at, match.index), tone: null });
    parts.push({ text: match[0], tone: /^soft/i.test(match[0]) ? "soft" : "crowded" });
    at = match.index + match[0].length;
  }
  if (at < text.length) parts.push({ text: text.slice(at), tone: null });
  return parts;
}

/** The mono as-of strip under the topbar. Public chrome says Desk or bank, never a bank's name. */
export function mastParts(read) {
  const parts = ["This week", `Week of ${longDate(read.weekStart)}`];
  if (read.fresh) parts.push(`Desk read ${read.week}`);
  else if (read.latest) parts.push(`Latest Desk read: week of ${read.latest.weekLabel}`);
  else parts.push("No Desk read filed yet");
  if (read.fresh && read.basis) parts.push(`Basis: ${read.basis.house === "desk" ? "Desk" : "bank"} print as of ${longDate(read.basis.asOf)}`);
  parts.push("Not a forecast");
  return parts;
}

/** Up to `limit` public New Today rows, newest first, each keeping the day it landed. */
/** The newest public New Today rows, each labeled with the day it landed. */
export function landingRows(items, limit = LANDING_ROWS, today = deskDay()) {
  return publicDeskItems(items)
    .filter((item) => item.title && item.publishedAt && deskDay(item.publishedAt))
    .sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt))
    .slice(0, limit)
    .map((item) => {
      const day = deskDay(item.publishedAt);
      return { day, label: longDate(day), title: item.title, summary: item.summary ?? "", href: item.href || "new-today/", isNew: Boolean(today) && day === today };
    });
}

/** Pack bands and glow, from the shared `levelOf` and Desk glow cutoffs. */
export function bandOf(points) {
  const level = levelOf(points);
  const glow = points <= GLOW_SOFT_MAX ? "soft" : points >= GLOW_CROWDED_MIN ? "crowded" : null;
  return { level, tone: level === "extreme soft" ? "soft" : level, glow };
}

export function ordinal(n) {
  const tail = n % 100 >= 11 && n % 100 <= 13 ? "th" : ["th", "st", "nd", "rd"][n % 10] ?? "th";
  return `${n}${tail}`;
}

function plainDate(day) {
  const [year, month, date] = day.split("-").map(Number);
  return `${MONTHS[month - 1]} ${date}, ${year}`;
}

/**
 * One line of the newest bank print filed by `today`, from the public desk prints file,
 * with its own as-of date and the change against the print before it. Null when unfiled.
 */
export function filedLine(doc, today, label = FILED_LINE) {
  const filed = (doc?.prints ?? [])
    .filter((print) => typeof print.asOf === "string" && print.asOf <= today && typeof print.crossAsset?.[label] === "number")
    .sort((a, b) => a.asOf.localeCompare(b.asOf));
  const current = filed.at(-1);
  if (!current) return null;
  const prior = filed.at(-2) ?? null;
  const points = Math.round(current.crossAsset[label] * 100);
  const then = prior ? Math.round(prior.crossAsset[label] * 100) : null;
  return {
    label,
    points,
    display: (points / 100).toFixed(2),
    pctile: `${ordinal(points)} %ile`,
    ...bandOf(points),
    delta: then === null ? null : points - then,
    asOf: current.asOf,
    asOfLabel: plainDate(current.asOf),
    priorLabel: prior ? plainDate(prior.asOf) : null,
    sourceLabel: doc.sourceLabel ?? "",
  };
}
