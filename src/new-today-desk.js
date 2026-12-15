/**
 * New Today, wired to the committed desk data files.
 *
 * Each row is built from one dated public data file on the site: its date is that
 * file's own as-of date and its values are that file's own values. Nothing is
 * hand-written per day, so a newer committed file moves its row with no edit here.
 * A file that is missing, or has no readable as-of date, adds no row.
 *
 * Soft Vol is dated by the day its close was recorded (latest.json asOf), which is
 * the date the desk calls the Soft Vol date; the row names the session it closed.
 * Bank prints are dated only when the print carries a full calendar day.
 */
import { deskDay, deskDayStart, publicDeskItems } from "./new-today-window.js";

const DATA = "data/";

/** Files read for the wired rows, relative to data/. */
export const DESK_FEEDS = {
  composite: "desk-composite.json",
  brief: "desk/brief.json",
  softVol: "vault/soft-vol/latest.json",
  breadth: "vault/breadth/index.json",
  nysi: "vault/breadth/nysi.json",
  nasi: "vault/breadth/nasi.json",
  credit: "vault/credit-spread-regime/csr.json",
  deskVol: "vault/vol-stress/series.json",
  mag7: "vault/mag7/oscillator.json",
  history: "desk/positioning-history.json",
  crossAsset: "desk/cross-asset-prints.json",
  sectorPrints: "desk/sector-prints.json",
  bankExtra: "bank-prints/desk-extra.json",
  bankGsBoa: "bank-prints/gs-boa.json",
  bankJpm: "bank-prints/jpm.json",
};

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

const isDay = (value) => typeof value === "string" && DAY.test(value);
const num = (value) => (typeof value === "number" ? value : typeof value === "string" && value.trim() !== "" && Number.isFinite(Number(value)) ? Number(value) : null);

/** "Dec 10" for a YYYY-MM-DD date. */
export function shortDay(day) {
  if (!isDay(day)) return "";
  const [, m, d] = day.split("-").map(Number);
  return [MONTHS[m - 1], " ", d].join("");
}

function noonStamp(day) {
  /* Noon CT keeps the calendar day on both sides of a clock change. */
  return new Date(Date.parse(deskDayStart(day)) + 12 * 3600000).toISOString();
}

function stampFor(day, stamp) {
  if (typeof stamp === "string" && !Number.isNaN(Date.parse(stamp)) && deskDay(stamp) === day) return stamp;
  return noonStamp(day);
}

function signed(value, places = 1) {
  const n = num(value);
  if (n === null) return null;
  const text = Math.abs(n).toFixed(places);
  return n < 0 ? "−" + text : n > 0 ? "+" + text : text;
}

function fixed(value, places = 2) {
  const n = num(value);
  return n === null ? null : n.toFixed(places);
}

function row({ id, section, day, stamp, title, summary, href, sourceLabel = "Desk", file }) {
  if (!isDay(day) || !title || !summary) return null;
  const timed = typeof stamp === "string" && !Number.isNaN(Date.parse(stamp)) && deskDay(stamp) === day;
  return {
    id: "desk-data-" + id,
    section,
    title,
    summary,
    href,
    publishedAt: stampFor(day, stamp),
    sourceLabel,
    deskData: true,
    dateOnly: !timed,
    file: DATA + file,
    asOf: day,
  };
}

function lastBar(doc) {
  const bar = doc?.bars?.at?.(-1);
  return bar && isDay(bar.t) ? bar : null;
}

function breadthDays(docs) {
  const index = docs.breadth;
  return [index?.asOf, ...(index?.charts ?? []).map((chart) => chart.asOf), lastBar(docs.nysi)?.t, lastBar(docs.nasi)?.t].filter(isDay);
}

function breadthRow(docs) {
  const days = breadthDays(docs);
  if (!days.length) return null;
  const day = days.sort().at(-1);
  const bits = [];
  const nysi = lastBar(docs.nysi);
  const nasi = lastBar(docs.nasi);
  if (nysi && nysi.t === day && num(nysi.c) !== null) bits.push("NY Summation " + signed(nysi.c, 2));
  if (nasi && nasi.t === day && num(nasi.c) !== null) bits.push("Nasdaq Summation " + signed(nasi.c, 2));
  return row({
    id: "breadth",
    section: "research",
    day,
    title: "Breadth: Desk wall as of " + shortDay(day),
    summary: bits.length ? bits.join(", ") + " at the " + shortDay(day) + " close." : "Breadth charts on the Desk wall through the " + shortDay(day) + " close.",
    href: "desk/#wall",
    file: DESK_FEEDS.breadth,
  });
}

function volPointsOf(doc) {
  return (doc?.points ?? [])
    .filter((point) => point && num(point.value) !== null && point.gap !== true && isDay(point.date))
    .sort((a, b) => a.date.localeCompare(b.date));
}

function marketHealthRow(docs) {
  const dates = [...breadthDays(docs)];
  const csrLast = docs.credit?.series?.t?.at?.(-1);
  if (isDay(csrLast)) dates.push(csrLast);
  const mag7 = docs.mag7?.dates?.at?.(-1);
  if (isDay(mag7)) dates.push(mag7);
  const vol = volPointsOf(docs.deskVol);
  if (vol.length) dates.push(vol.at(-1).date);
  if (!dates.length) return null;
  const day = dates.sort().at(-1);
  return row({
    id: "market-health",
    section: "research",
    day,
    title: "Market Health board through " + shortDay(day),
    summary: "The Market Health board reads its newest print from " + shortDay(day) + ", the latest close across its credit, breadth, Mag 7, and Desk Vol Gauge inputs.",
    href: "desk/#market-health",
    file: DESK_FEEDS.breadth,
  });
}

const BANK_LABEL = {
  "Goldman Sachs": "GS",
  BofA: "BoA",
  "J.P. Morgan": "JPM",
  "Deutsche Bank": "Deutsche Bank",
  "Citadel Securities": "Citadel",
};

function bankPrintDay(print) {
  if (print?.asOfPrecision === "day" || print?.asOfPrecision === "published") return isDay(print.asOf) ? print.asOf : null;
  return null;
}

function bankRows(docs) {
  const prints = [docs.bankExtra, docs.bankGsBoa, docs.bankJpm].flatMap((doc) => (Array.isArray(doc?.prints) ? doc.prints : []));
  const latest = new Map();
  for (const print of prints) {
    const day = bankPrintDay(print);
    if (!day || !print.bank || print.status === "UNREADABLE") continue;
    const prior = latest.get(print.bank);
    if (!prior || day > prior.day) latest.set(print.bank, { day, prints: [print] });
    else if (day === prior.day) prior.prints.push(print);
  }
  return [...latest.entries()].map(([bank, { day, prints: same }]) => {
    const label = BANK_LABEL[bank] ?? "Desk";
    const series = same.map((print) => print.series).filter(Boolean);
    return row({
      id: "bank-" + bank.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
      section: "positioning",
      day,
      title: label + " bank print: " + (series.join("; ") || "positioning"),
      summary: "Latest dated " + label + " print on the Desk, as of " + shortDay(day) + ".",
      href: "positioning/charts/",
      sourceLabel: label === "Deutsche Bank" ? "Desk" : label,
      file: DESK_FEEDS.bankGsBoa,
    });
  });
}

/** Rows built from the wired files. docs maps DESK_FEEDS keys to parsed JSON (or null). */
export function deskDataRows(docs = {}) {
  const out = [];
  const add = (item) => {
    if (item) out.push(item);
  };

  const composite = docs.composite;
  if (composite && isDay(composite.date) && num(composite.overall?.score) !== null) {
    const score = fixed(composite.overall.score);
    const bucket = composite.overall.bucket ?? "";
    add(row({
      id: "composite",
      section: "positioning",
      day: composite.date,
      stamp: composite.generated_at,
      title: ["Desk composite", score, bucket].filter(Boolean).join(" "),
      summary: "Desk composite as of " + shortDay(composite.date) + ": " + score + (bucket ? ", " + bucket : "") + "." + (composite.no_new_input ? " No new input." : ""),
      href: "positioning/desk/",
      file: DESK_FEEDS.composite,
    }));
  }

  const brief = docs.brief;
  if (brief && isDay(brief.asOf) && typeof brief.title === "string" && brief.title.trim()) {
    add(row({
      id: "brief",
      section: "research",
      day: brief.asOf,
      stamp: brief.publishedAt,
      title: "Desk brief as of " + shortDay(brief.asOf),
      summary: brief.title.trim(),
      href: "desk/#desk-brief-desk",
      file: DESK_FEEDS.brief,
    }));
  }

  const soft = docs.softVol;
  if (soft && num(soft.softVol) !== null) {
    const recorded = typeof soft.asOf === "string" ? deskDay(soft.asOf) : null;
    const day = recorded ?? (isDay(soft.session) ? soft.session : null);
    if (day) {
      const value = signed(soft.softVol);
      const session = isDay(soft.session) && soft.session !== day ? ", " + shortDay(soft.session) + " session close" : "";
      add(row({
        id: "soft-vol",
        section: "research",
        day,
        stamp: recorded ? soft.asOf : null,
        title: "Soft Vol " + value + (soft.bucket && soft.bucket !== "Soft Vol" ? " · " + soft.bucket : ""),
        summary: "Soft Vol reads " + value + (soft.bucket && soft.bucket !== "Soft Vol" ? ", " + soft.bucket : "") + session + ".",
        href: "positioning/charts/#soft-vol",
        file: DESK_FEEDS.softVol,
      }));
    }
  }

  add(breadthRow(docs));
  add(marketHealthRow(docs));

  const credit = docs.credit;
  const creditDay = isDay(credit?.asOf) ? credit.asOf : isDay(credit?.snapshot?.date) ? credit.snapshot.date : null;
  if (creditDay) {
    const snap = credit.snapshot ?? {};
    const bits = [];
    if (snap.regime) bits.push("regime " + snap.regime);
    if (num(snap.hy) !== null) bits.push("high yield " + snap.hy + " bp");
    if (num(snap.ig) !== null) bits.push("investment grade " + snap.ig + " bp");
    if (num(snap.z) !== null) bits.push("z " + Number(snap.z).toFixed(2));
    add(row({
      id: "credit",
      section: "research",
      day: creditDay,
      title: "Credit spread regime" + (snap.regime ? ": " + snap.regime : ""),
      summary: "Credit spread regime as of " + shortDay(creditDay) + (bits.length ? ": " + bits.join(", ") : "") + ".",
      href: "desk/#credit-spread-regime",
      file: DESK_FEEDS.credit,
    }));
  }

  const volLast = volPointsOf(docs.deskVol).at(-1);
  if (volLast) {
    const signal = num(docs.deskVol.signal);
    const side = signal === null ? "" : volLast.value < signal ? ", below " + signal : ", at or above " + signal;
    add(row({
      id: "desk-vol",
      section: "research",
      day: volLast.date,
      title: "Desk Vol Gauge " + signed(volLast.value, 2),
      summary: "Desk Vol Gauge reads " + signed(volLast.value, 2) + " at the " + shortDay(volLast.date) + " close" + side + ".",
      href: "desk/#spot-vol-beta",
      file: DESK_FEEDS.deskVol,
    }));
  }

  const mag7 = docs.mag7;
  const mag7Day = typeof mag7?.asOf === "string" && isDay(mag7.asOf.slice(0, 10)) ? mag7.asOf.slice(0, 10) : mag7?.dates?.at?.(-1);
  if (isDay(mag7Day) && num(mag7?.snapshot?.value) !== null) {
    add(row({
      id: "mag7",
      section: "research",
      day: mag7Day,
      title: "Mag 7 oscillator " + signed(mag7.snapshot.value, 2) + (mag7.snapshot.signal ? " · " + mag7.snapshot.signal : ""),
      summary: "Mag 7 oscillator reads " + signed(mag7.snapshot.value, 2) + (mag7.snapshot.signal ? ", " + mag7.snapshot.signal : "") + " as of " + shortDay(mag7Day) + ".",
      href: "desk/#mag7",
      file: DESK_FEEDS.mag7,
    }));
  }

  const history = docs.history;
  if (history && isDay(history.last)) {
    const week = (history.weeks ?? []).find((entry) => entry.week === history.last);
    const score = fixed(week?.composite?.score);
    const bucket = week?.composite?.bucket;
    const count = num(history.count);
    const span = isDay(history.first) ? shortDay(history.first) + " through " + shortDay(history.last) : "through " + shortDay(history.last);
    add(row({
      id: "positioning-history",
      section: "positioning",
      day: history.last,
      title: "Positioning history through the week of " + shortDay(history.last),
      summary: (count !== null ? count + " Monday Desk packs, " : "Monday Desk packs ") + span + (score ? ". Week of " + shortDay(history.last) + " composite " + score + (bucket ? " " + bucket : "") : "") + ".",
      href: "positioning/charts/#positioning-history",
      file: DESK_FEEDS.history,
    }));
  }

  const sectorDates = Object.values(composite?.sectors ?? {}).map((sector) => sector?.as_of).filter(isDay);
  const jpmSector = (docs.sectorPrints?.prints ?? []).map((print) => print.asOf).filter(isDay);
  const sectorDay = [...sectorDates, ...jpmSector].sort().at(-1);
  if (sectorDay) {
    const parts = Object.entries(composite?.sectors ?? {})
      .filter(([, sector]) => sector?.as_of === sectorDay && num(sector.score) !== null)
      .map(([ticker, sector]) => ticker + " " + fixed(sector.score));
    add(row({
      id: "sector-prints",
      section: "positioning",
      day: sectorDay,
      title: "Sector prints as of " + shortDay(sectorDay),
      summary: "Newest bank sector prints, as of " + shortDay(sectorDay) + (parts.length ? ": " + parts.join(", ") : "") + ".",
      href: "positioning/charts/#sectors",
      file: DESK_FEEDS.composite,
    }));
  }

  const cross = (docs.crossAsset?.prints ?? []).filter((print) => isDay(print.asOf)).sort((a, b) => a.asOf.localeCompare(b.asOf)).at(-1);
  if (cross) {
    const equities = fixed(cross.crossAsset?.Equities);
    add(row({
      id: "cross-asset",
      section: "positioning",
      day: cross.asOf,
      title: "Bank cross-asset print as of " + shortDay(cross.asOf),
      summary: "Bank cross-asset positioning print as of " + shortDay(cross.asOf) + (equities ? ": Equities " + equities : "") + ".",
      href: "positioning/charts/",
      file: DESK_FEEDS.crossAsset,
    }));
  }

  for (const item of bankRows(docs)) add(item);
  return out.sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt));
}

/** Existing feed rows plus wired rows, newest first. Feed rows keep their stored fields. */
export function mergeDeskRows(feedItems, deskRows) {
  const seen = new Set();
  return [...(feedItems ?? []), ...(deskRows ?? [])]
    .filter((item) => item && item.id && !seen.has(item.id) && seen.add(item.id))
    .sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt));
}

/** Newest as-of day among public rows. */
export function newestRowDay(items) {
  return publicDeskItems(items ?? [])
    .map((item) => deskDay(item.publishedAt))
    .filter(Boolean)
    .sort()
    .at(-1) ?? null;
}

/** Fetch the wired files from the site. A failed file is null and adds no row. */
export async function loadDeskDocs(base = "/") {
  const entries = await Promise.all(
    Object.entries(DESK_FEEDS).map(async ([key, path]) => {
      try {
        const response = await fetch(base + DATA + path, { cache: "no-cache" });
        return [key, response.ok ? await response.json() : null];
      } catch {
        return [key, null];
      }
    }),
  );
  return Object.fromEntries(entries);
}
