/**
 * Desk wall buy / sell zone bands for breadth and oscillator panes.
 * Locked edges come from existing constants; proposed outer edges are marked
 * PROPOSED, pending CEO, and are easy to retune.
 *
 * Method for every proposed outer edge: 10th percentile of closes beyond the
 * locked edge (90th percentile above a sell lock), rounded to a clean step
 * (nearest 25 for summation, nearest 1 for MAG7).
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

/** NYSI buy-band outer (deep) edge. PROPOSED, pending CEO. */
export const NYSI_BUY_ZONE_OUTER = -1225; // PROPOSED, pending CEO
/** NASI buy-band outer (deep) edge. PROPOSED, pending CEO. */
export const NASI_BUY_ZONE_OUTER = -1250; // PROPOSED, pending CEO
/** Locked top edge of the NYSI/NASI buy band. */
export const SUMMATION_BUY_ZONE_INNER = BUY_LINE;

/** MAG7 buy-band outer (deep) edge. PROPOSED, pending CEO. */
export const MAG7_BUY_ZONE_OUTER = -11; // PROPOSED, pending CEO
/** Locked top edge of the MAG7 stretched band (−5). */
export const MAG7_BUY_ZONE_INNER = MAG7_DEFAULTS.stretched;
/** Locked bottom edge of the MAG7 caution band (+9). */
export const MAG7_SELL_ZONE_INNER = MAG7_DEFAULTS.caution;
/** MAG7 caution-band outer (high) edge. PROPOSED, pending CEO. */
export const MAG7_SELL_ZONE_OUTER = 15; // PROPOSED, pending CEO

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

/** NYSI / NASI buy band: locked −1000 down to the proposed outer. */
export function summationZones(chartId) {
  const outer = chartId === "nasi" ? NASI_BUY_ZONE_OUTER : NYSI_BUY_ZONE_OUTER;
  const inner = SUMMATION_BUY_ZONE_INNER;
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
 * MAG7 Momentum bands. The wall key locks the pivot names as "Stretched −5"
 * and "Caution +9" (desk/index.html); those words are pivot chrome, not Soft /
 * Crowded zone vocabulary. Band labels follow the other Desk wall charts:
 * low = buy side, high = stretched side.
 */
export function mag7Zones() {
  const buyLo = Math.min(MAG7_BUY_ZONE_OUTER, MAG7_BUY_ZONE_INNER);
  const buyHi = Math.max(MAG7_BUY_ZONE_OUTER, MAG7_BUY_ZONE_INNER);
  const sellLo = Math.min(MAG7_SELL_ZONE_INNER, MAG7_SELL_ZONE_OUTER);
  const sellHi = Math.max(MAG7_SELL_ZONE_INNER, MAG7_SELL_ZONE_OUTER);
  const buyRange = formatZoneRange(buyLo, buyHi);
  const sellRange = formatZoneRange(sellLo, sellHi, { plus: true });
  return [
    {
      id: "buy",
      side: "buy",
      lo: buyLo,
      hi: buyHi,
      label: `BUY ZONE ${buyRange}`,
      tip: `In buy zone (${buyRange})`,
      reuseEdges: [MAG7_BUY_ZONE_INNER],
    },
    {
      id: "sell",
      side: "sell",
      lo: sellLo,
      hi: sellHi,
      label: `STRETCHED ${sellRange}`,
      tip: `In stretched zone (${sellRange})`,
      reuseEdges: [MAG7_SELL_ZONE_INNER],
    },
  ];
}

export function zoneAtValue(zones, value) {
  if (value == null || Number.isNaN(value)) return null;
  return zones.find((zone) => value >= zone.lo && value <= zone.hi) ?? null;
}

/**
 * Paint zone fills (under grid/line). Returns levels that already have an edge
 * so callers can restyle a rail instead of drawing a second line.
 */
export function paintZoneFills(svg, { zones, y, left, width, colors, svgNode }) {
  const reused = new Set();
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
  if (plotH < ZONE_LABEL_MIN_PLOT_PX) return;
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
