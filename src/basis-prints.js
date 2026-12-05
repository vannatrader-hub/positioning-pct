/**
 * Dated J.P. Morgan print helpers. Pure functions with no data import, shared
 * by the Vault pack (`src/vault-basis.js`), the public desk cross-asset card,
 * and `npm run check`.
 *
 * A print history is an append-only array keyed by `asOf`. The current print
 * is the latest `asOf`; the comparison print is the one just before it. A
 * change is only ever the difference between two filed prints, and a line
 * missing from either print shows no change. Bands are the pack's: `levelOf`
 * and `SECTOR_BUCKETS`.
 */

import { SECTOR_BUCKETS } from "./pct-charts.js";
import { levelOf, regimeOf } from "./readings.js";

export const CROSS_ASSET_LINES = [
  "Equities",
  "Govt Bonds",
  "Credit",
  "Dollar",
  "Commodities ex Gold",
  "Gold",
  "Bitcoin",
  "EM Equities",
  "EM Bonds/FX",
  "Japan Equities",
  "Europe Equities",
];

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const TONE = Object.fromEntries(SECTOR_BUCKETS.map((bucket) => [bucket.level, bucket.tone]));

export function shortDay(iso) {
  const [, month, day] = iso.split("-").map(Number);
  return `${MONTHS[month - 1]} ${day}`;
}

export function longDay(iso) {
  const [year] = iso.split("-");
  return `${shortDay(iso)}, ${year}`;
}

/** Oldest first. Throws on a duplicate `asOf`, since two prints cannot share a date. */
export function sortedPrints(doc) {
  const prints = [...(doc?.prints ?? [])].sort((a, b) => (a.asOf < b.asOf ? -1 : a.asOf > b.asOf ? 1 : 0));
  for (let i = 1; i < prints.length; i += 1) {
    if (prints[i].asOf === prints[i - 1].asOf) throw new Error(`two prints share asOf ${prints[i].asOf}`);
  }
  return prints;
}

export function currentPrint(doc) {
  return sortedPrints(doc).at(-1) ?? null;
}

export function priorPrint(doc) {
  const prints = sortedPrints(doc);
  return prints.length > 1 ? prints.at(-2) : null;
}

export function changeLabel(current, prior) {
  return `${shortDay(current.asOf)} vs ${shortDay(prior.asOf)} print`;
}

const toPoints = (value) => (typeof value === "number" && Number.isFinite(value) ? Math.round(value * 100) : null);

function signedPts(delta) {
  if (delta > 0) return `+${delta} pts`;
  if (delta < 0) return `−${Math.abs(delta)} pts`;
  return "0 pts";
}

/** Pack band and tone for a 0–100 percentile: extreme soft, soft, mid, crowded. */
export function bandOf(points) {
  const level = levelOf(points);
  return { level, tone: TONE[level] };
}

/** One line read on both prints. `change` is null unless both prints carry the line. */
export function lineRead(label, nowValue, thenValue, current, prior) {
  const points = toPoints(nowValue);
  const then = toPoints(thenValue);
  const band = points === null ? null : bandOf(points);
  const delta = points !== null && then !== null ? points - then : null;
  return {
    label,
    points,
    display: points === null ? "—" : (points / 100).toFixed(2),
    level: band?.level ?? null,
    tone: band?.tone ?? null,
    regime: points === null ? null : regimeOf(points),
    priorPoints: then,
    priorDisplay: then === null ? "—" : (then / 100).toFixed(2),
    change: delta,
    changeText: delta === null || !prior ? "" : `${changeLabel(current, prior)} ${signedPts(delta)}`,
  };
}

export function crossAssetRows(doc) {
  const current = currentPrint(doc);
  const prior = priorPrint(doc);
  if (!current) return [];
  return CROSS_ASSET_LINES.map((label) => lineRead(label, current.crossAsset?.[label], prior?.crossAsset?.[label], current, prior));
}

/** The desk cross-asset card's print: its own as-of, never a desk week. */
export function crossAssetPrint(doc) {
  const current = currentPrint(doc);
  const prior = priorPrint(doc);
  const rows = crossAssetRows(doc);
  const printed = rows.filter((row) => row.points !== null);
  const crowded = [...printed].sort((a, b) => b.points - a.points).slice(0, 3).map((row) => row.label);
  const softest = [...printed].sort((a, b) => a.points - b.points).slice(0, 2).map((row) => row.label);
  const join = (names) => (names.length < 3 ? names.join(" and ") : `${names.slice(0, -1).join(", ")}, and ${names.at(-1)}`);
  return {
    asOf: current.asOf,
    asOfShort: shortDay(current.asOf),
    asOfLabel: longDay(current.asOf),
    priorAsOf: prior?.asOf ?? null,
    sourceLabel: doc.sourceLabel,
    changeLabel: prior ? changeLabel(current, prior) : null,
    rows,
    note: printed.length ? `${join(crowded)} are the most crowded lines. ${join(softest)} are the softest.` : "",
  };
}

/** The public desk file: cross-asset lines only, oldest print first. Sector values never leave the Vault file. */
export function publicCrossAssetDoc(doc) {
  return {
    product: doc.product,
    sourceLabel: doc.sourceLabel,
    house: doc.house,
    scale: doc.scale,
    prints: sortedPrints(doc).map((print) => ({
      asOf: print.asOf,
      crossAsset: Object.fromEntries(CROSS_ASSET_LINES.filter((label) => label in (print.crossAsset ?? {})).map((label) => [label, print.crossAsset[label]])),
    })),
  };
}
