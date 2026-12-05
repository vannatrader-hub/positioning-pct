/**
 * Desk wall buy / sell zone bands for breadth and oscillator panes.
 *
 * Painted today: %-above-MA Soft/Crowded bands only (CEO-locked 10–20 / 80–90).
 * NYSI/NASI and MAG7 stay on their locked lines (−1000, −5 / +9) with no zone
 * fill until the CEO locks outer bounds.
 *
 * Proposed outers (OFF by default — do not paint, label, or widen the y-domain):
 * Method: 10th percentile of closes beyond the locked edge (90th percentile
 * above a sell lock), rounded to nearest 25 for summation and nearest 1 for MAG7.
 *   NYSI −1225, NASI −1250, MAG7 −11 / +15
 * Sample: NYSI/NASI 2,788 bars 2015-10-29→2026-12-01; MAG7 707 bars 2024-01-02→2026-10-30.
 */

import { BUY_LINE, CROWDED_PCTILE, SOFT_PCTILE } from "./breadth.js";
import { DEFAULTS as MAG7_DEFAULTS } from "./mag7-osc.js";

/** %-above-MA buy band outer edge (CEO-locked with Soft rail at 20). */
export const PCT_BUY_ZONE_LO = 10;
/** %-above-MA buy band inner edge — matches SOFT_PCTILE / rail 20. */
export const PCT_BUY_ZONE_HI = SOFT_PCTILE;
/** %-above-MA stretched band inner edge — matches CROWDED_PCTILE / rail 80. */
export const PCT_SELL_ZONE_LO = CROWDED_PCTILE;
/** %-above-MA stretched band outer edge (CEO-locked). */
export const PCT_SELL_ZONE_HI = 90;

/** Locked NYSI/NASI buy line. */
export const SUMMATION_BUY_LINE = BUY_LINE;

/** Locked MAG7 stretched pivot (−5, long-index). */
export const MAG7_STRETCHED = MAG7_DEFAULTS.stretched;
/** Locked MAG7 caution pivot (+9). */
export const MAG7_CAUTION = MAG7_DEFAULTS.caution;

/**
 * PROPOSED outer edges — pending CEO. Never paint, label, or fold into the
 * y-domain while PAINT_PROPOSED_ZONE_OUTERS is false.
 */
export const PAINT_PROPOSED_ZONE_OUTERS = false;
/** NYSI buy-band outer. PROPOSED, pending CEO. */
export const NYSI_BUY_ZONE_OUTER = -1225; // PROPOSED, pending CEO
/** NASI buy-band outer. PROPOSED, pending CEO. */
export const NASI_BUY_ZONE_OUTER = -1250; // PROPOSED, pending CEO
/** MAG7 stretched-band outer. PROPOSED, pending CEO. */
export const MAG7_STRETCHED_ZONE_OUTER = -11; // PROPOSED, pending CEO
/** MAG7 caution-band outer. PROPOSED, pending CEO. */
export const MAG7_CAUTION_ZONE_OUTER = 15; // PROPOSED, pending CEO

export const ZONE_EDGE_DASH = "3 3";
export const ZONE_LABEL_MIN_BAND_PX = 14;
export const ZONE_LABEL_MIN_PLOT_PX = 140;
export const ZONE_LABEL_INSET = 6;

const ZONE_TOKEN_FALLBACKS = {
  "--zone-buy-fill": "rgba(37, 121, 74, 0.07)",
  "--zone-sell-fill": "rgba(193, 59, 59, 0.06)",
  "--zone-buy-edge": "rgba(37, 121, 74, 0.35)",
  "--zone-sell-edge": "rgba(193, 59, 59, 0.35)",
  "--zone-buy-label": "#25794a",
  "--zone-sell-label": "#c13b3b",
};

/** Read zone colors from the live theme, same pattern as PCT_LINE in vault-breadth. */
export function zoneColors(root = typeof document !== "undefined" ? document.documentElement : null) {
  if (!root || typeof getComputedStyle !== "function") {
    return {
      buyFill: ZONE_TOKEN_FALLBACKS["--zone-buy-fill"],
      sellFill: ZONE_TOKEN_FALLBACKS["--zone-sell-fill"],
      buyEdge: ZONE_TOKEN_FALLBACKS["--zone-buy-edge"],
      sellEdge: ZONE_TOKEN_FALLBACKS["--zone-sell-edge"],
      buyLabel: ZONE_TOKEN_FALLBACKS["--zone-buy-label"],
      sellLabel: ZONE_TOKEN_FALLBACKS["--zone-sell-label"],
    };
  }
  const style = getComputedStyle(root);
  const read = (name) => style.getPropertyValue(name).trim() || ZONE_TOKEN_FALLBACKS[name];
  return {
    buyFill: read("--zone-buy-fill"),
    sellFill: read("--zone-sell-fill"),
    buyEdge: read("--zone-buy-edge"),
    sellEdge: read("--zone-sell-edge"),
    buyLabel: read("--zone-buy-label"),
    sellLabel: read("--zone-sell-label"),
  };
}

/** True minus and optional leading plus for oscillator labels. */
export function formatZoneNumber(value, { plus = false } = {}) {
  const abs = Math.abs(value);
  const body = String(abs);
  if (value < 0) return `−${body}`;
  if (plus) return `+${body}`;
  return body;
}

export function formatZoneRange(lo, hi, { plus = false } = {}) {
  return `${formatZoneNumber(lo, { plus })}–${formatZoneNumber(hi, { plus })}`;
}

function shortLabel(full) {
  if (full.startsWith("BUY ZONE")) return "BUY ZONE";
  if (full.startsWith("STRETCHED")) return "STRETCHED";
  if (full.startsWith("CAUTION")) return "CAUTION";
  return full.split(" ")[0];
}

/** %-above-MA Soft / Crowded bands (CEO-locked 10–20 and 80–90). */
export function pctAboveMaZones() {
  const buy = formatZoneRange(PCT_BUY_ZONE_LO, PCT_BUY_ZONE_HI);
  const sell = formatZoneRange(PCT_SELL_ZONE_LO, PCT_SELL_ZONE_HI);
  return [
    {
      id: "buy",
      side: "buy",
      lo: PCT_BUY_ZONE_LO,
      hi: PCT_BUY_ZONE_HI,
      label: `BUY ZONE ${buy}`,
      tip: `In buy zone (${buy})`,
      reuseEdges: [PCT_BUY_ZONE_HI],
    },
    {
      id: "sell",
      side: "sell",
      lo: PCT_SELL_ZONE_LO,
      hi: PCT_SELL_ZONE_HI,
      label: `STRETCHED ${sell}`,
      tip: `In stretched zone (${sell})`,
      reuseEdges: [PCT_SELL_ZONE_LO],
    },
  ];
}

/**
 * NYSI / NASI: no painted band while proposed outers are off (line-only at −1000).
 * Kept for docs / future CEO lock; returns [] unless PAINT_PROPOSED_ZONE_OUTERS.
 */
export function summationZones(chartId) {
  if (!PAINT_PROPOSED_ZONE_OUTERS) return [];
  const outer = chartId === "nasi" ? NASI_BUY_ZONE_OUTER : NYSI_BUY_ZONE_OUTER;
  const inner = SUMMATION_BUY_LINE;
  const lo = Math.min(outer, inner);
  const hi = Math.max(outer, inner);
  const range = formatZoneRange(lo, hi);
  return [
    {
      id: "buy",
      side: "buy",
      lo,
      hi,
      label: `BUY ZONE ${range}`,
      tip: `In buy zone (${range})`,
      reuseEdges: [inner],
    },
  ];
}

/**
 * MAG7: no painted bands (P2 — plaid over regime washes). Locked pivots only.
 * Returns [] unless PAINT_PROPOSED_ZONE_OUTERS. Desk Chief 2026-10-30: −5 Stretched, +9 Caution.
 */
export function mag7Zones() {
  if (!PAINT_PROPOSED_ZONE_OUTERS) return [];
  const buyLo = Math.min(MAG7_STRETCHED_ZONE_OUTER, MAG7_STRETCHED);
  const buyHi = Math.max(MAG7_STRETCHED_ZONE_OUTER, MAG7_STRETCHED);
  const sellLo = Math.min(MAG7_CAUTION, MAG7_CAUTION_ZONE_OUTER);
  const sellHi = Math.max(MAG7_CAUTION, MAG7_CAUTION_ZONE_OUTER);
  const buyRange = formatZoneRange(buyLo, buyHi);
  const sellRange = formatZoneRange(sellLo, sellHi, { plus: true });
  return [
    {
      id: "buy",
      side: "buy",
      lo: buyLo,
      hi: buyHi,
      label: `STRETCHED ${buyRange}`,
      tip: `In stretched zone (${buyRange})`,
      reuseEdges: [MAG7_STRETCHED],
    },
    {
      id: "sell",
      side: "sell",
      lo: sellLo,
      hi: sellHi,
      label: `CAUTION ${sellRange}`,
      tip: `In caution zone (${sellRange})`,
      reuseEdges: [MAG7_CAUTION],
    },
  ];
}

export function zoneAtValue(zones, value) {
  if (value == null || Number.isNaN(value) || !zones.length) return null;
  return zones.find((zone) => value >= zone.lo && value <= zone.hi) ?? null;
}

/**
 * Paint zone fills (under grid/line). Returns levels that already have an edge
 * so callers can restyle a rail instead of drawing a second line.
 */
export function paintZoneFills(svg, { zones, y, left, width, colors, svgNode }) {
  const reused = new Set();
  if (!zones.length) return reused;
  const layer = svgNode("g", { class: "bw-zones", "data-zone-layer": "fills" });
  for (const zone of zones) {
    const top = Math.min(y(zone.hi), y(zone.lo));
    const height = Math.abs(y(zone.lo) - y(zone.hi));
    if (!(height > 0) || !(width > 0)) continue;
    layer.append(
      svgNode("rect", {
        x: left,
        y: top,
        width,
        height,
        fill: zone.side === "buy" ? colors.buyFill : colors.sellFill,
        "data-zone": zone.id,
        "data-zone-fill": zone.side,
        class: "bw-zone-fill",
      }),
    );
    for (const edge of zone.reuseEdges ?? []) reused.add(edge);
  }
  svg.append(layer);
  return reused;
}

/** Dashed edges on both bounds; skip levels that already have a rail / pivot. */
export function paintZoneEdges(svg, { zones, y, left, right, colors, svgNode, skip = new Set() }) {
  if (!zones.length) return;
  const layer = svgNode("g", { class: "bw-zone-edges", "data-zone-layer": "edges" });
  for (const zone of zones) {
    const stroke = zone.side === "buy" ? colors.buyEdge : colors.sellEdge;
    for (const level of [zone.lo, zone.hi]) {
      if (skip.has(level) || (zone.reuseEdges ?? []).includes(level)) continue;
      const ty = y(level);
      layer.append(
        svgNode("line", {
          x1: left,
          x2: right,
          y1: ty,
          y2: ty,
          stroke,
          "stroke-width": 1,
          "stroke-dasharray": ZONE_EDGE_DASH,
          class: `bw-zone-edge is-${zone.side}`,
          "data-zone-edge": String(level),
        }),
      );
    }
  }
  svg.append(layer);
}

/**
 * Labels inside each band: left-aligned, vertically centered, inset 6px.
 * Hidden when the plot is under 140px or the band is under 14px tall.
 * At ~390 width, 9px type and the numbers drop if the label would crowd the axis.
 */
export function paintZoneLabels(svg, { zones, y, left, plotH, colors, svgNode, width }) {
  if (!zones.length || plotH < ZONE_LABEL_MIN_PLOT_PX) return;
  const narrow = width < 420;
  const layer = svgNode("g", { class: "bw-zone-labels", "data-zone-layer": "labels" });
  for (const zone of zones) {
    const top = Math.min(y(zone.hi), y(zone.lo));
    const bandH = Math.abs(y(zone.lo) - y(zone.hi));
    if (bandH < ZONE_LABEL_MIN_BAND_PX) continue;
    const text = narrow ? shortLabel(zone.label) : zone.label;
    layer.append(
      svgNode(
        "text",
        {
          x: left + ZONE_LABEL_INSET,
          y: top + bandH / 2,
          fill: zone.side === "buy" ? colors.buyLabel : colors.sellLabel,
          class: `zone-label${narrow ? " is-narrow" : ""}`,
          "dominant-baseline": "middle",
          "text-anchor": "start",
          "data-zone-label": zone.id,
        },
        text,
      ),
    );
  }
  svg.append(layer);
}

/** Edge color for a reused rail that sits on a zone bound. */
export function railEdgeColor(level, zones, colors) {
  for (const zone of zones) {
    if (level === zone.lo || level === zone.hi || (zone.reuseEdges ?? []).includes(level)) {
      return zone.side === "buy" ? colors.buyEdge : colors.sellEdge;
    }
  }
  return null;
}
