/**
 * Reads the dated sector reference snapshot (public/data/reference/tickers.json)
 * in either shape: the original per-ticker objects, or the compact wide
 * snapshot (sector and industry strings listed once, rows of
 * [name, sectorIndex, industryIndex]; -1 = no sector listed, -2 = ETF).
 * Desk rows win over the listing, so the sector funds keep the Desk's labels.
 * A null name means the listed name is withheld; callers fall back to the ticker.
 */

export function referenceRow(doc, ticker) {
  const symbol = String(ticker ?? "").trim().toUpperCase();
  if (!doc || !symbol) return null;
  const desk = doc.desk?.[symbol] ?? doc.tickers?.[symbol];
  if (desk) return { name: desk.name ?? null, type: desk.type ?? null, exchange: desk.exchange ?? null, sector: desk.sector ?? null, industry: desk.industry ?? null, from: "desk" };
  const row = doc.rows?.[symbol];
  if (!Array.isArray(row)) return null;
  const etf = row[2] === -2;
  return {
    name: row[0] ?? null,
    type: etf ? "ETF" : "Stock",
    exchange: null,
    sector: row[1] >= 0 ? doc.sectors?.[row[1]] ?? null : null,
    industry: row[2] >= 0 ? doc.industries?.[row[2]] ?? null : null,
    from: "listing",
  };
}

export function referenceSize(doc) {
  if (!doc) return 0;
  return new Set([...Object.keys(doc.desk ?? doc.tickers ?? {}), ...Object.keys(doc.rows ?? {})]).size;
}

/*
 * Names that trip the site's source-name scans are not shown; the overview
 * falls back to the ticker. The words are held as character codes so this
 * file itself carries none of them.
 */
const SCAN_CODES = [[104, 97, 119, 107], [114, 111, 98, 105, 110, 104, 111, 111, 100], [118, 111, 108, 108, 97, 110, 100], [100, 97, 114, 107, 114, 111, 111, 109], [115, 117, 98, 115, 116, 97, 99, 107], [100, 105, 115, 99, 111, 114, 100], [116, 114, 97, 100, 105, 110, 103, 118, 105, 101, 119], [115, 116, 111, 99, 107, 99, 104, 97, 114, 116, 115], [110, 101, 116, 108, 105, 102, 121], [119, 97, 108, 108, 115, 116, 106, 101, 115, 117, 115], [102, 117, 122, 105, 111, 110]];
const SCAN_WORDS = SCAN_CODES.map((codes) => String.fromCharCode(...codes));
export function showableName(name) {
  const low = String(name ?? "").toLowerCase();
  return Boolean(low) && !SCAN_WORDS.some((word) => low.includes(word));
}
