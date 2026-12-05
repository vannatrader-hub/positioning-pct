/**
 * Desk wall buy / sell zone bands: %-above-MA locked bands paint; proposed
 * outers stay documented and off; MAG7 / summation stay line-only.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { BUY_LINE, CROWDED_PCTILE, SOFT_PCTILE } from "../../src/breadth.js";
import {
  MAG7_CAUTION,
  MAG7_CAUTION_ZONE_OUTER,
  MAG7_STRETCHED,
  MAG7_STRETCHED_ZONE_OUTER,
  NASI_BUY_ZONE_OUTER,
  NYSI_BUY_ZONE_OUTER,
  PAINT_PROPOSED_ZONE_OUTERS,
  PCT_BUY_ZONE_HI,
  PCT_BUY_ZONE_LO,
  PCT_SELL_ZONE_HI,
  PCT_SELL_ZONE_LO,
  SUMMATION_BUY_LINE,
  formatZoneRange,
  mag7Zones,
  pctAboveMaZones,
  summationZones,
} from "../../src/chart-zones.js";
import { DEFAULTS as MAG7_DEFAULTS } from "../../src/mag7-osc.js";

export async function run({ assert, root }) {
  const tokens = readFileSync(join(root, "src/tokens.css"), "utf8");
  const zonesJs = readFileSync(join(root, "src/chart-zones.js"), "utf8");
  const breadthJs = readFileSync(join(root, "src/vault-breadth.js"), "utf8");
  const mag7Js = readFileSync(join(root, "src/mag7-chart.js"), "utf8");
  const styles = readFileSync(join(root, "src/styles.css"), "utf8");

  assert(SOFT_PCTILE === 20 && CROWDED_PCTILE === 80 && BUY_LINE === -1000, "locked Soft/Crowded rails and buy line stay 20 / 80 / −1000");
  assert(MAG7_DEFAULTS.stretched === -5 && MAG7_DEFAULTS.caution === 9, "MAG7 locked pivots stay −5 / +9");
  assert(MAG7_STRETCHED === -5 && MAG7_CAUTION === 9, "chart-zones mirrors MAG7 locked pivots");
  assert(SUMMATION_BUY_LINE === BUY_LINE, "summation buy line is BUY_LINE");

  assert(PCT_BUY_ZONE_LO === 10 && PCT_BUY_ZONE_HI === SOFT_PCTILE, "pct buy band is 10–20 locked to Soft");
  assert(PCT_SELL_ZONE_LO === CROWDED_PCTILE && PCT_SELL_ZONE_HI === 90, "pct stretched band is 80–90 locked to Crowded");

  assert(PAINT_PROPOSED_ZONE_OUTERS === false, "proposed outers stay off by default");
  assert(NYSI_BUY_ZONE_OUTER === -1225 && NASI_BUY_ZONE_OUTER === -1250, "proposed summation outers documented");
  assert(MAG7_STRETCHED_ZONE_OUTER === -11 && MAG7_CAUTION_ZONE_OUTER === 15, "proposed MAG7 outers documented");
  assert(zonesJs.includes("PROPOSED, pending CEO") && zonesJs.includes("PAINT_PROPOSED_ZONE_OUTERS = false"), "proposed outers are commented and gated");

  const pct = pctAboveMaZones();
  assert(pct[0].label === "BUY ZONE 10–20" && pct[1].label === "STRETCHED 80–90", `pct labels ${pct.map((z) => z.label)}`);
  assert(pct[0].tip === "In buy zone (10–20)" && pct[1].tip === "In stretched zone (80–90)", "pct tooltip copy");

  assert(summationZones("nysi").length === 0 && summationZones("nasi").length === 0, "NYSI/NASI paint no band while proposed outers are off");
  assert(mag7Zones().length === 0, "MAG7 paints no zone bands (pivots only)");

  for (const name of ["--zone-buy-fill", "--zone-sell-fill", "--zone-buy-edge", "--zone-sell-edge", "--zone-buy-label", "--zone-sell-label"]) {
    assert(tokens.includes(`${name}:`), `tokens.css defines ${name}`);
  }
  assert(tokens.includes("rgba(37, 121, 74, 0.07)") && tokens.includes("rgba(193, 59, 59, 0.06)"), "light zone alphas");
  assert(tokens.includes("rgba(76, 184, 122, 0.10)") && tokens.includes("rgba(236, 106, 104, 0.09)"), "dark zone alphas");
  assert(styles.includes(".zone-label") && styles.includes("DM Mono"), "zone-label recipe is in styles");
  assert(/\.zone-label\s*\{[^}]*opacity:\s*1(?:\.0)?\s*;/s.test(styles), "zone-label opacity is 1.0 for AA contrast");
  assert(!styles.includes(".mo-legend-zone"), "unused .mo-legend-zone CSS is gone");

  assert(breadthJs.includes("pctAboveMaZones") && breadthJs.includes("paintZoneFills"), "breadth paints %-above-MA zones");
  assert(!/summationZones/.test(breadthJs), "breadth does not paint summation zone bands");
  assert(!/from "\.\/chart-zones\.js"/.test(mag7Js) && !mag7Js.includes("paintZoneFills"), "MAG7 pane does not import zone fills");
  assert(mag7Js.includes('"Caution"') && mag7Js.includes('"Stretched"') && mag7Js.includes("mo-pivot"), "MAG7 keeps locked Caution / Stretched pivot lines");

  const desk = readFileSync(join(root, "desk/index.html"), "utf8");
  assert(desk.includes("Caution +9") && desk.includes("Stretched −5"), "Desk wall key names Caution +9 and Stretched −5");

  /* %-above-MA fill is appended before the series polyline so the fill never covers the line. */
  assert(breadthJs.indexOf("paintZoneFills") >= 0 && breadthJs.indexOf('data-series": "pct"') > breadthJs.indexOf("paintZoneFills"), "pct zone fill is painted before the series line");
  assert(zonesJs.includes('class: "bw-zone-fill"') && !zonesJs.includes("linearGradient"), "zone fills are flat rects");
  assert(formatZoneRange(10, 20) === "10–20", "range uses an en dash");
}
