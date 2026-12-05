/**
 * Desk wall buy / sell zone bands: locked edges match the locked constants,
 * zone fills are painted under the series line, and proposed outers stay marked.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { BUY_LINE, CROWDED_PCTILE, SOFT_PCTILE } from "../../src/breadth.js";
import {
  MAG7_BUY_ZONE_INNER,
  MAG7_BUY_ZONE_OUTER,
  MAG7_SELL_ZONE_INNER,
  MAG7_SELL_ZONE_OUTER,
  NASI_BUY_ZONE_OUTER,
  NYSI_BUY_ZONE_OUTER,
  PCT_BUY_ZONE_HI,
  PCT_BUY_ZONE_LO,
  PCT_SELL_ZONE_HI,
  PCT_SELL_ZONE_LO,
  SUMMATION_BUY_ZONE_INNER,
  formatZoneRange,
  mag7Zones,
  pctAboveMaZones,
  summationZones,
} from "../../src/chart-zones.js";
import { DEFAULTS as MAG7_DEFAULTS } from "../../src/mag7-osc.js";

function sourceOrder(src, earlier, later, label) {
  const a = src.indexOf(earlier);
  const b = src.indexOf(later);
  return a >= 0 && b >= 0 && a < b;
}

export async function run({ assert, root }) {
  const tokens = readFileSync(join(root, "src/tokens.css"), "utf8");
  const zonesJs = readFileSync(join(root, "src/chart-zones.js"), "utf8");
  const breadthJs = readFileSync(join(root, "src/vault-breadth.js"), "utf8");
  const mag7Js = readFileSync(join(root, "src/mag7-chart.js"), "utf8");
  const styles = readFileSync(join(root, "src/styles.css"), "utf8");

  assert(SOFT_PCTILE === 20 && CROWDED_PCTILE === 80 && BUY_LINE === -1000, "locked Soft/Crowded rails and buy line stay 20 / 80 / −1000");
  assert(MAG7_DEFAULTS.stretched === -5 && MAG7_DEFAULTS.caution === 9, "MAG7 locked pivots stay −5 / +9");

  assert(PCT_BUY_ZONE_LO === 10 && PCT_BUY_ZONE_HI === SOFT_PCTILE, "pct buy band is 10–20 locked to Soft");
  assert(PCT_SELL_ZONE_LO === CROWDED_PCTILE && PCT_SELL_ZONE_HI === 90, "pct stretched band is 80–90 locked to Crowded");
  assert(SUMMATION_BUY_ZONE_INNER === BUY_LINE, "summation buy-band inner edge is BUY_LINE");
  assert(MAG7_BUY_ZONE_INNER === MAG7_DEFAULTS.stretched, "MAG7 buy-band inner edge is stretched (−5)");
  assert(MAG7_SELL_ZONE_INNER === MAG7_DEFAULTS.caution, "MAG7 sell-band inner edge is caution (+9)");

  assert(zonesJs.includes("NYSI_BUY_ZONE_OUTER = -1225; // PROPOSED, pending CEO"), "NYSI outer edge is PROPOSED");
  assert(zonesJs.includes("NASI_BUY_ZONE_OUTER = -1250; // PROPOSED, pending CEO"), "NASI outer edge is PROPOSED");
  assert(zonesJs.includes("MAG7_BUY_ZONE_OUTER = -11; // PROPOSED, pending CEO"), "MAG7 buy outer edge is PROPOSED");
  assert(zonesJs.includes("MAG7_SELL_ZONE_OUTER = 15; // PROPOSED, pending CEO"), "MAG7 sell outer edge is PROPOSED");
  assert(NYSI_BUY_ZONE_OUTER === -1225 && NASI_BUY_ZONE_OUTER === -1250, "proposed summation outers");
  assert(MAG7_BUY_ZONE_OUTER === -11 && MAG7_SELL_ZONE_OUTER === 15, "proposed MAG7 outers");

  const pct = pctAboveMaZones();
  assert(pct[0].label === "BUY ZONE 10–20" && pct[1].label === "STRETCHED 80–90", `pct labels ${pct.map((z) => z.label)}`);
  assert(pct[0].tip === "In buy zone (10–20)" && pct[1].tip === "In stretched zone (80–90)", "pct tooltip copy");

  const nysi = summationZones("nysi");
  const nasi = summationZones("nasi");
  assert(nysi.length === 1 && nysi[0].hi === -1000 && nysi[0].lo === -1225, "NYSI band −1225…−1000");
  assert(nasi.length === 1 && nasi[0].hi === -1000 && nasi[0].lo === -1250, "NASI band −1250…−1000");
  assert(nysi[0].label === `BUY ZONE ${formatZoneRange(-1225, -1000)}`, `NYSI label ${nysi[0].label}`);

  const mag = mag7Zones();
  assert(mag[0].lo === -11 && mag[0].hi === -5 && mag[1].lo === 9 && mag[1].hi === 15, "MAG7 bands −11…−5 and +9…+15");
  assert(mag[0].label === "BUY ZONE −11–−5" && mag[1].label === "STRETCHED +9–+15", `MAG7 band labels ${mag.map((z) => z.label)}`);
  assert(mag[0].tip === "In buy zone (−11–−5)" && mag[1].tip === "In stretched zone (+9–+15)", "MAG7 tooltip copy");
  // Pivot chrome on the wall key stays Caution +9 / Stretched −5; band labels do not reuse those words.
  assert(readFileSync(join(root, "desk/index.html"), "utf8").includes("Caution +9") && readFileSync(join(root, "desk/index.html"), "utf8").includes("Stretched −5"), "Desk wall key still names Caution +9 and Stretched −5");

  for (const name of ["--zone-buy-fill", "--zone-sell-fill", "--zone-buy-edge", "--zone-sell-edge", "--zone-buy-label", "--zone-sell-label"]) {
    assert(tokens.includes(`${name}:`), `tokens.css defines ${name}`);
  }
  assert(tokens.includes("rgba(37, 121, 74, 0.07)") && tokens.includes("rgba(193, 59, 59, 0.06)"), "light zone alphas");
  assert(tokens.includes("rgba(76, 184, 122, 0.10)") && tokens.includes("rgba(236, 106, 104, 0.09)"), "dark zone alphas");
  assert(styles.includes(".zone-label") && styles.includes("DM Mono"), "zone-label recipe is in styles");

  assert(breadthJs.includes('import {\n  paintZoneEdges') || breadthJs.includes("from \"./chart-zones.js\""), "breadth panes import chart-zones");
  assert(breadthJs.includes("paintZoneFills") && breadthJs.includes("pctAboveMaZones") && breadthJs.includes("summationZones"), "breadth paints pct and summation zones");
  assert(mag7Js.includes("mag7Zones") && mag7Js.includes("paintZoneFills"), "MAG7 pane paints zones");

  /* Fill layer is appended before the series polyline so the fill never covers the line. */
  assert(
    sourceOrder(breadthJs, 'data-zone-layer": "fills"', 'data-series": "pct"', "pct") ||
      (breadthJs.indexOf("paintZoneFills") < breadthJs.indexOf('data-series": "pct"') &&
        breadthJs.indexOf("paintZoneFills") < breadthJs.lastIndexOf('data-series": "pct"')),
    "pct zone fill is painted before the series line",
  );
  assert(breadthJs.indexOf("paintZoneFills") >= 0 && breadthJs.indexOf('data-series": "summation"') > breadthJs.indexOf("paintZoneFills"), "summation zone fill is before the series line");
  assert(mag7Js.indexOf("paintZoneFills") >= 0 && mag7Js.indexOf('data-series": "mag7"') > mag7Js.indexOf("paintZoneFills"), "MAG7 zone fill is before the series line");

  assert(!breadthJs.includes("paintZoneFills") || /paintZoneFills[\s\S]*bw-pct-line|paintZoneFills[\s\S]*data-series": "pct"/.test(breadthJs), "pct fill precedes the pct line in source");

  /* Zone fills are flat rects, never a gradient wash over the line. */
  assert(zonesJs.includes('class: "bw-zone-fill"') && !zonesJs.includes("linearGradient"), "zone fills are flat rects");
}
