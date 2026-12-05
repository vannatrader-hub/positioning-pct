/**
 * Soft ↔ Crowded basis: the dated J.P. Morgan prints in
 * public/data/vault/soft-crowded/prints.json. Pure data, shared by the Vault
 * pack page, the public desk cross-asset card, and `npm run check`. This is
 * the only module that imports the prints file, so there is one copy.
 *
 * Prints are an append-only history keyed by `asOf`. The current basis is the
 * latest `asOf`; the comparison print is the one just before it. A change is
 * only ever the difference between two filed prints, and a line missing from
 * either print shows no change.
 */

import PRINTS from "../public/data/vault/soft-crowded/prints.json" with { type: "json" };
import { SECTOR_BUCKETS } from "./pct-charts.js";
import { SECTORS, levelOf, ordinal, regimeOf } from "./readings.js";

export { PRINTS };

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

/** One line read on both prints. `change` is null unless both prints carry the line. */
export function lineRead(label, nowValue, thenValue, current, prior) {
  const points = toPoints(nowValue);
  const then = toPoints(thenValue);
  const level = points === null ? null : levelOf(points);
  const delta = points !== null && then !== null ? points - then : null;
  return {
    label,
    points,
    display: points === null ? "—" : (points / 100).toFixed(2),
    level,
    tone: level ? TONE[level] : null,
    regime: points === null ? null : regimeOf(points),
    priorPoints: then,
    priorDisplay: then === null ? "—" : (then / 100).toFixed(2),
    change: delta,
    changeText: delta === null || !prior ? "" : `${changeLabel(current, prior)} ${signedPts(delta)}`,
  };
}

export function sectorRows(doc) {
  const current = currentPrint(doc);
  const prior = priorPrint(doc);
  if (!current) return [];
  return SECTORS.map((meta) => ({
    ticker: meta.ticker,
    short: meta.short,
    name: meta.name,
    ...lineRead(meta.short, current.sectors?.[meta.ticker], prior?.sectors?.[meta.ticker], current, prior),
  }));
}

export function crossAssetRows(doc) {
  const current = currentPrint(doc);
  const prior = priorPrint(doc);
  if (!current) return [];
  return CROSS_ASSET_LINES.map((label) => lineRead(label, current.crossAsset?.[label], prior?.crossAsset?.[label], current, prior));
}

/** The desk cross-asset card's print: its own as-of, never a desk week. */
export function crossAssetPrint(doc = PRINTS) {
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

/** Sector columns on the current print, softest first inside each column, same bands as the weekly packs. */
export function basisBuckets(doc) {
  const current = currentPrint(doc);
  const rows = sectorRows(doc);
  const printed = rows.filter((row) => row.points !== null);
  const buckets = SECTOR_BUCKETS.map((bucket) => ({
    level: bucket.level,
    title: bucket.title,
    range: bucket.range,
    tone: bucket.tone,
    sectors: printed
      .filter((row) => row.level === bucket.level)
      .sort((a, b) => a.points - b.points || a.ticker.localeCompare(b.ticker))
      .map((row) => ({
        ...row,
        ile: `${ordinal(row.points)} %ile`,
        pill: row.level,
        caption: `${ordinal(row.points)} %ile · ${row.regime.toLowerCase()}`,
        wowText: row.changeText || "No change shown",
      })),
  }));
  const unprinted = rows
    .filter((row) => row.points === null)
    .map((row) => ({ ticker: row.ticker, short: row.short, name: row.name, note: `Not on the ${shortDay(current.asOf)} print` }));
  return { buckets, unprinted };
}

/** Short tip-sheet lines read straight off the current print. */
export function basisTips(doc) {
  const sectors = sectorRows(doc).filter((row) => row.points !== null);
  const cross = crossAssetRows(doc).filter((row) => row.points !== null);
  const list = (rows) => rows.map((row) => `${row.short ?? row.label} ${row.display}`).join(", ");
  const byPoints = (dir) => (a, b) => dir * (a.points - b.points);
  const crowded = sectors.filter((row) => row.level === "crowded").sort(byPoints(-1));
  const soft = sectors.filter((row) => row.level === "soft" || row.level === "extreme soft").sort(byPoints(1));
  const crossCrowded = cross.filter((row) => row.level === "crowded").sort(byPoints(-1));
  const crossSoft = cross.filter((row) => row.level === "soft" || row.level === "extreme soft").sort(byPoints(1));
  return {
    crowded: crowded.length ? `Crowded: ${list(crowded)}.` : "Crowded: none.",
    soft: soft.length ? `Soft: ${list(soft)}.` : "Soft: none.",
    crossCrowded: crossCrowded.length ? `Cross-asset crowded: ${list(crossCrowded)}.` : "Cross-asset crowded: none.",
    crossSoft: crossSoft.length ? `Cross-asset soft: ${list(crossSoft)}.` : "Cross-asset soft: none.",
  };
}

function joinNames(names) {
  if (names.length < 3) return names.join(" and ");
  return `${names.slice(0, -1).join(", ")}, and ${names.at(-1)}`;
}

/** One tip-sheet lede off the current print: the sector ends, the most crowded cross-asset line, and the cross-asset floor. */
export function basisLede(doc) {
  const sectors = sectorRows(doc).filter((row) => row.points !== null);
  const cross = crossAssetRows(doc).filter((row) => row.points !== null);
  const crowded = sectors.filter((row) => row.level === "crowded").sort((a, b) => b.points - a.points);
  const soft = sectors.filter((row) => row.level === "soft" || row.level === "extreme soft").sort((a, b) => a.points - b.points);
  const top = cross.filter((row) => row.level === "crowded").sort((a, b) => b.points - a.points)[0];
  const floor = cross.filter((row) => row.level === "extreme soft").sort((a, b) => a.points - b.points);
  const parts = ["Fresh print."];
  if (crowded.length) parts.push(`${joinNames(crowded.map((row) => row.short))} crowded.`);
  if (soft.length) parts.push(`${joinNames(soft.map((row) => row.short))} soft.`);
  if (top) parts.push(`${top.label} tops cross-asset at ${top.display}.`);
  if (floor.length) parts.push(`${joinNames(floor.map((row) => `${row.label} ${row.display}`))} ${floor.length > 1 ? "sit" : "sits"} near the floor.`);
  return parts.join(" ");
}

/** Largest moves between the two prints, by size. Empty with one print on file. */
export function biggestMoves(doc, count = 4) {
  const rows = [...sectorRows(doc), ...crossAssetRows(doc)].filter((row) => row.change !== null && row.change !== 0);
  return rows
    .sort((a, b) => Math.abs(b.change) - Math.abs(a.change) || (a.short ?? a.label).localeCompare(b.short ?? b.label))
    .slice(0, count)
    .map((row) => `${row.short ?? row.label} ${row.priorDisplay} → ${row.display} (${row.change > 0 ? "+" : "−"}${Math.abs(row.change)} pts)`);
}

/** Sectors that changed Soft ↔ Crowded column between the two prints. */
export function basisColumnMoves(doc) {
  const prior = priorPrint(doc);
  if (!prior) return [];
  return sectorRows(doc)
    .filter((row) => row.points !== null && row.priorPoints !== null && levelOf(row.priorPoints) !== row.level)
    .map((row) => ({ ticker: row.ticker, short: row.short, from: levelOf(row.priorPoints), to: row.level }));
}
