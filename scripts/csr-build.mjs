/**
 * Align the FRED series onto S&P 500 sessions for csr.json.
 *
 * ICE BofA OAS (HY and IG) and the VIX close are carried forward on sessions
 * without a print (holidays, a missing day), but never past the newest date
 * where BOTH HY and IG have really posted. FRED posts the S&P 500 close ahead
 * of the OAS series, so without that cap the newest sessions would show
 * credit levels that were only carried forward, not published.
 */
export function buildCsrSeries(data, scale = { hy: 100, ig: 100 }) {
  const hyDates = [...data.hy.keys()].sort();
  const igDates = [...data.ig.keys()].sort();
  if (!hyDates.length || !igDates.length) throw new Error("csr: empty HY or IG series from FRED");
  const start = hyDates[0];
  const lastOas = hyDates[hyDates.length - 1] < igDates[igDates.length - 1] ? hyDates[hyDates.length - 1] : igDates[igDates.length - 1];
  const sessions = [...data.spx.keys()].filter((date) => date >= start && date <= lastOas).sort();

  const series = { t: [], hy: [], ig: [], spx: [], vix: [] };
  const last = {};
  for (const date of sessions) {
    for (const key of ["hy", "ig", "vix"]) if (data[key].has(date)) last[key] = data[key].get(date);
    if (last.hy === undefined || last.ig === undefined) continue;
    series.t.push(date);
    series.hy.push(Math.round(last.hy * scale.hy));
    series.ig.push(Math.round(last.ig * scale.ig));
    series.spx.push(Number(data.spx.get(date).toFixed(2)));
    series.vix.push(last.vix === undefined ? null : Number(last.vix.toFixed(2)));
  }
  const newest = (map) => [...map.keys()].sort().pop();
  return {
    series,
    latest: { hy: newest(data.hy), ig: newest(data.ig), spx: newest(data.spx), vix: newest(data.vix), lastOas },
  };
}
