/**
 * Vault Soft ↔ Crowded basis: the dated J.P. Morgan prints in
 * public/data/vault/soft-crowded/prints.json. Pure functions, shared by the
 * pack page and `npm run check`. Print helpers live in `src/basis-prints.js`;
 * this module adds the sector side, which stays in the Vault.
 */

import {
  CROSS_ASSET_LINES,
  changeLabel,
  crossAssetPrint,
  crossAssetRows,
  currentPrint,
  lineRead,
  longDay,
  priorPrint,
  shortDay,
  sortedPrints,
} from "./basis-prints.js";
import { SECTOR_BUCKETS } from "./pct-charts.js";
import { SECTORS, levelOf, ordinal } from "./readings.js";

export { CROSS_ASSET_LINES, changeLabel, crossAssetPrint, crossAssetRows, currentPrint, lineRead, longDay, priorPrint, shortDay, sortedPrints };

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

/** Financials on the current print, for the Vault bull case. Null when the print leaves XLF off. */
export function financialsOf(doc) {
  const current = currentPrint(doc);
  const row = sectorRows(doc).find((item) => item.ticker === "XLF");
  if (!current || !row || row.points === null) return null;
  return { points: row.points, asOf: current.asOf, asOfLabel: shortDay(current.asOf) };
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
