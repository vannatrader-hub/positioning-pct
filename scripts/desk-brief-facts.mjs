/**
 * Desk brief facts, derived from the data files on main.
 *
 * The Desk Writer's Live copy (public/data/desk/brief.json) quotes dates and
 * numbers that also sit in data files: the composite, the credit regime, the
 * breadth closes, Soft Vol, and the Desk Vol Gauge series. This module reads
 * those files so the brief can be checked against them and a lagging brief is
 * reported, not left to drift:
 *
 *   node scripts/desk-brief-facts.mjs           print the as-of dates in the data and in the brief
 *   node scripts/desk-brief-facts.mjs --warn    the same, plus a GitHub ::warning:: line when the brief lags
 *
 * Nothing here writes a file. A lagging brief is reported and never blocks a data refresh.
 */

import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const ISO = /^\d{4}-\d{2}-\d{2}$/;
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

const readJson = (root, path) => JSON.parse(readFileSync(join(root, path), "utf8"));

/** "2026-12-10" → "Dec 10". */
export function shortDay(iso) {
  if (!ISO.test(iso ?? "")) return null;
  const [, month, day] = iso.split("-").map(Number);
  return `${MONTHS[month - 1]} ${day}`;
}

/** Plain two-decimal number with an ASCII minus, as the brief prints closes. */
export const num2 = (value) => (Math.round(value * 100) / 100).toFixed(2);

function lastValued(points) {
  for (let i = points.length - 1; i >= 0; i -= 1) if (Number.isFinite(points[i].value)) return i;
  return -1;
}

/** The newest filed Desk Vol Gauge closes (gaps skipped), newest first. */
export function volCloses(series, count = 4) {
  const valued = (series?.points ?? []).filter((point) => Number.isFinite(point.value));
  return valued.slice(-count).reverse().map((point) => ({ date: point.date, value: point.value }));
}

/** The vol sentences the brief carries, written from the Desk Vol Gauge series on file. */
export function volLines(series) {
  const [latest, ...earlier] = volCloses(series, 4);
  if (!latest) throw new Error("the Desk Vol Gauge series has no close");
  const list = (rows) => rows.map((row) => `${shortDay(row.date)} ${num2(row.value)}`).join(", ");
  return {
    date: latest.date,
    paragraph: `Vol. Desk Vol Gauge as of ${shortDay(latest.date)}: ${num2(latest.value)}. Closes on ${list(earlier)}.`,
    bullet: `Desk Vol Gauge closes are filed through ${shortDay(latest.date)}: ${list([latest, ...earlier.slice(0, 2)])}.`,
  };
}

/** What the data files on main hold right now. */
export function deskFacts(root) {
  const composite = readJson(root, "public/data/desk-composite.json");
  const csr = readJson(root, "public/data/vault/credit-spread-regime/csr.json");
  const nysi = readJson(root, "public/data/vault/breadth/nysi.json").bars;
  const nasi = readJson(root, "public/data/vault/breadth/nasi.json").bars;
  const softVol = readJson(root, "public/data/vault/soft-vol/latest.json");
  const gauge = readJson(root, "public/data/vault/vol-stress/series.json");
  const t = csr.series.t;
  const at = (date) => t.indexOf(date);
  return {
    dates: {
      composite: composite.date,
      credit: csr.asOf,
      softVol: softVol.session,
      breadth: [nysi.at(-1).t, nasi.at(-1).t].sort()[0],
      volGauge: gauge.points[lastValued(gauge.points)]?.date ?? null,
    },
    csr: { asOf: csr.asOf, hy: csr.series.hy[at(csr.asOf)], ig: csr.series.ig[at(csr.asOf)], z: csr.snapshot.z, regime: csr.snapshot.regime, series: csr.series },
    breadth: { nysi: Object.fromEntries(nysi.map((bar) => [bar.t, bar.c])), nasi: Object.fromEntries(nasi.map((bar) => [bar.t, bar.c])) },
    gauge,
  };
}

const paragraphAt = (brief, lead) => (brief.report ?? []).find((text) => text.startsWith(lead)) ?? null;

/**
 * Problems where the brief quotes something its own as-of date does not support in the files.
 * Passes however far the data has moved on: a lagging brief is reported by staleInputs, not here.
 */
export function factProblems(brief, facts) {
  const problems = [];
  const credit = paragraphAt(brief, "Credit.");
  const creditDate = brief.inputsAsOf?.credit;
  if (credit && creditDate) {
    const i = facts.csr.series.t.indexOf(creditDate);
    if (i < 0) problems.push(`credit as-of ${creditDate} is not a session in the credit file`);
    else {
      const hy = facts.csr.series.hy[i];
      const ig = facts.csr.series.ig[i];
      if (!credit.includes(`high yield ${hy} bp`) || !credit.includes(`investment grade ${ig} bp`)) problems.push(`credit paragraph does not read high yield ${hy} bp and investment grade ${ig} bp for ${creditDate}`);
      if (creditDate === facts.csr.asOf && !credit.includes(`z is ${facts.csr.z}`)) problems.push(`credit paragraph does not read z ${facts.csr.z}`);
    }
  }
  const breadth = paragraphAt(brief, "Breadth.");
  const breadthDate = brief.inputsAsOf?.breadth;
  if (breadth && breadthDate) {
    const nysi = facts.breadth.nysi[breadthDate];
    const nasi = facts.breadth.nasi[breadthDate];
    if (nysi == null || nasi == null) problems.push(`breadth as-of ${breadthDate} is not a close in the breadth files`);
    else if (!breadth.includes(`NYSI ${num2(nysi)}`) || !breadth.includes(`NASI ${num2(nasi)}`)) problems.push(`breadth paragraph does not read NYSI ${num2(nysi)} and NASI ${num2(nasi)} for ${breadthDate}`);
  }
  const vol = paragraphAt(brief, "Vol.");
  if (vol) {
    const closes = Object.fromEntries(facts.gauge.points.filter((point) => Number.isFinite(point.value)).map((point) => [shortDay(point.date), point.value]));
    const match = vol.match(/^Vol\. Desk Vol Gauge as of ([A-Z][a-z]{2} \d{1,2}): (-?\d+\.\d{2})\./);
    if (!match) problems.push("vol paragraph does not lead with the Desk Vol Gauge read");
    else if (closes[match[1]] == null || num2(closes[match[1]]) !== match[2]) problems.push(`vol paragraph reads ${match[1]} ${match[2]}, which the Desk Vol Gauge series does not hold`);
  }
  const closes = Object.fromEntries(facts.gauge.points.filter((point) => Number.isFinite(point.value)).map((point) => [shortDay(point.date), point.value]));
  for (const text of [...(brief.whatChanged ?? []), ...(brief.report ?? [])].filter((line) => line.includes("Desk Vol Gauge"))) {
    for (const [, day, value] of text.matchAll(/(?<![:\w])([A-Z][a-z]{2} \d{1,2}) (-?\d+\.\d{2})\b/g)) {
      if (closes[day] == null || num2(closes[day]) !== value) problems.push(`vol close ${day} ${value} is not in the Desk Vol Gauge series`);
    }
  }
  return problems;
}

/** Inputs whose as-of in the brief is older than the file on main. */
export function staleInputs(brief, facts) {
  const rows = [];
  for (const [key, label] of [["composite", "Composite"], ["credit", "Credit"], ["softVol", "Soft Vol"], ["breadth", "Breadth"]]) {
    const data = facts.dates[key];
    const shown = brief.inputsAsOf?.[key] ?? null;
    if (data && (!shown || shown < data)) rows.push({ key, label, brief: shown, data });
  }
  return rows;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const root = join(here, "..");
  const brief = readJson(root, "public/data/desk/brief.json");
  const facts = deskFacts(root);
  const stale = staleInputs(brief, facts);
  for (const [key, label] of [["composite", "Composite"], ["credit", "Credit"], ["softVol", "Soft Vol"], ["breadth", "Breadth"], ["volGauge", "Desk Vol Gauge"]]) {
    console.log(`${label.padEnd(15)} data ${facts.dates[key] ?? "none"}  brief ${brief.inputsAsOf?.[key] ?? "not shown"}`);
  }
  if (stale.length) {
    const text = `desk brief lags the data on main: ${stale.map((row) => `${row.label} ${row.brief ?? "none"} < ${row.data}`).join("; ")}. Ask the Desk Writer for a new edition and run node scripts/desk-brief-live.mjs.`;
    console.log(process.argv.includes("--warn") ? `::warning::${text}` : text);
  } else console.log("desk brief is current with the data on main");
}

