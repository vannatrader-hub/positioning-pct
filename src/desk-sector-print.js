/**
 * The latest filed J.P. Morgan US sector print, published for the Desk
 * (public/data/desk/sector-prints.json, one dated print). Sectors the print
 * leaves off stay off; nothing is filled from the weekly series.
 */
import sectorPrints from "../public/data/desk/sector-prints.json" with { type: "json" };
import { currentPrint, longDay } from "./basis-prints.js";
import { SECTORS, levelOf } from "./readings.js";

export const DESK_SECTOR_PRINTS = sectorPrints;

export function latestSectorPrint(doc = sectorPrints) {
  const print = currentPrint(doc);
  if (!print) return null;
  const sectors = SECTORS.filter((meta) => Number.isFinite(print.sectors?.[meta.ticker])).map((meta) => {
    const points = Math.round(print.sectors[meta.ticker] * 100);
    return { ticker: meta.ticker, short: meta.short, name: meta.name, points, display: (points / 100).toFixed(2), level: levelOf(points) };
  });
  return { asOf: print.asOf, asOfLabel: longDay(print.asOf), sourceLabel: doc.sourceLabel, sectors };
}

/** Sectors on a print by pack band: extreme soft (under 0.25) softest first, crowded (0.67 and up) most crowded first. */
export function sectorLists(print) {
  const sectors = print?.sectors ?? [];
  return {
    soft: sectors.filter((sector) => sector.level === "extreme soft").sort((a, b) => a.points - b.points || a.ticker.localeCompare(b.ticker)),
    crowded: sectors.filter((sector) => sector.level === "crowded").sort((a, b) => b.points - a.points || a.ticker.localeCompare(b.ticker)),
  };
}

/** Financials on the latest sector print, for the Dashboard bull case. Null when the print leaves XLF off. */
export function deskFinancials(doc = sectorPrints) {
  const print = latestSectorPrint(doc);
  const xlf = print?.sectors.find((sector) => sector.ticker === "XLF");
  return xlf ? { points: xlf.points, asOf: print.asOf, asOfLabel: print.asOfLabel } : null;
}
