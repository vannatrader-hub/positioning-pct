/**
 * The Dashboard Market Health board rolls with the committed vault: the last
 * MARKET_HEALTH_SPAN ISO weeks through the newest live print, stamped with
 * that print's date. Rows without a newer print stay at their true last week.
 */

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { MARKET_HEALTH_SPAN, buildMarketHealth, marketHealthAsOf, marketHealthWeekKeys } from "../../src/market-health-engine.js";
import { marketHealthStamp, sessionLabel } from "../../src/market-health.js";
import { isoWeek } from "../../src/iso-week.js";

const FILES = {
  csr: "credit-spread-regime/csr.json",
  svbSeries: "spot-vol-beta/series.json",
  svbLatest: "spot-vol-beta/latest.json",
  mag7: "mag7/oscillator.json",
  nysi: "breadth/nysi.json",
  nasi: "breadth/nasi.json",
  ncfd: "breadth/ncfd.json",
  ndtw: "breadth/ndtw.json",
  ncfi: "breadth/ncfi.json",
  ncth: "breadth/ncth.json",
  nyad: "breadth/nyad.json",
  nyhl: "breadth/nyhl.json",
  spx: "breadth/spx.json",
  deskVol: "vol-stress/series.json",
};

export async function run({ assert, root }) {
  const docs = Object.fromEntries(Object.entries(FILES).map(([key, path]) => [key, JSON.parse(readFileSync(join(root, "public/data/vault", path), "utf8"))]));
  const newest = [docs.csr.series.t.at(-1), ...["nysi", "nasi", "ncfd", "ndtw", "ncfi", "ncth", "nyad", "nyhl", "spx"].map((id) => docs[id].bars.at(-1).t), docs.svbSeries.points.at(-1).date, docs.svbLatest.session, docs.mag7.dates.at(-1)]
    .map((date) => date.slice(0, 10))
    .sort()
    .at(-1);
  const board = buildMarketHealth(docs);
  assert(board.asOf === newest && marketHealthAsOf(docs) === newest, `Market Health is stamped with the newest committed print ${newest}, got ${board.asOf}`);
  assert(board.keys.length === MARKET_HEALTH_SPAN && board.keys.at(-1) === isoWeek(newest), `the live board ends on ${isoWeek(newest)}: ${board.keys.join(",")}`);
  assert(board.rows.every((row) => row.cells.length === board.keys.length), "every live row has one cell per week");
  assert(JSON.stringify(board.weeks) === JSON.stringify(board.keys.map((key) => Number(key.slice(-2)))), "header weeks match the keys");
  for (const id of ["nysi", "nasi", "nyad", "nyhl", "ncfd", "spx-ema"]) {
    const row = board.rows.find((item) => item.id === id);
    const want = isoWeek(docs[id === "spx-ema" ? "spx" : id].bars.at(-1).t);
    assert(want !== board.keys.at(-1) || row.cells.at(-1).kind === "live", `${id} paints its newest week ${want}`);
  }
  /* Desk Vol Gauge row: committed gauge closes through the gauge's last session, then the Desk Vol Gauge series; gaps stay gaps. */
  const gaugeEnd = [docs.svbSeries.points.at(-1).date, docs.svbLatest.session].sort().at(-1);
  const volStress = board.rows.find((row) => row.id === "vol-stress");
  const withoutDeskVol = buildMarketHealth({ ...docs, deskVol: null });
  const gaugeOnly = withoutDeskVol.rows.find((row) => row.id === "vol-stress");
  board.keys.forEach((key, index) => {
    const cell = volStress.cells[index];
    const later = docs.deskVol.points.filter((point) => point.date > gaugeEnd && isoWeek(point.date) === key);
    if (!later.length) {
      assert(JSON.stringify(cell) === JSON.stringify(gaugeOnly.cells[index]), `${key} keeps the committed gauge close`);
      return;
    }
    const last = later.at(-1);
    if (last.gap === true || last.value === null) assert(cell.kind === "gap", `${key} ends on a marked gap (${last.date}) and stays empty`);
    else assert(cell.kind === "live" && cell.tip.includes(`desk estimate`) && cell.tip.includes(last.date), `${key} reads the Desk Vol Gauge close ${last.date}: ${cell.tip}`);
  });
  const gaugeWeeksLater = board.keys.filter((key, index) => gaugeOnly.cells[index].kind !== "gap" && key > isoWeek(gaugeEnd));
  assert(gaugeWeeksLater.length === 0, "the committed gauge has no week after its last session");
  const deskVolLast = docs.deskVol.points.filter((point) => point.value !== null).at(-1);
  const lastWeekCell = volStress.cells[board.keys.indexOf(isoWeek(deskVolLast.date))];
  assert(lastWeekCell && lastWeekCell.kind === "live" && lastWeekCell.tip.includes(deskVolLast.date), `the Desk Vol Gauge row reaches ${deskVolLast.date}`);
  assert(volStress.label === "Desk Vol Gauge", `Market Health row is named ${volStress.label}`);

  const keys = marketHealthWeekKeys("2027-01-05", 4);
  assert(JSON.stringify(keys) === '["2026-W51","2026-W52","2026-W53","2027-W01"]', `the window crosses the year: ${keys}`);
  assert(marketHealthWeekKeys(null).length === 16 && marketHealthWeekKeys(null)[0] === "2026-W29", "no data falls back to the filed board");
  assert(sessionLabel("2026-12-07") === "Mon Dec 7, 2026" && sessionLabel("bad") === null, "session label reads Mon Dec 7, 2026");
  const stamp = marketHealthStamp("2026-12-07");
  assert(stamp.eye === "MARKET HEALTH SNAPSHOT · as of Mon Dec 7, 2026 close CT" && stamp.caption.startsWith("Weekly Soft, Mid, and Crowded through the Mon Dec 7, 2026 close."), `stamp ${JSON.stringify(stamp)}`);
  assert(!marketHealthStamp(null).eye.includes(" as of "), "no print, no invented date");
}
