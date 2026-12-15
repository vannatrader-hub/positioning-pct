/**
 * Live quote for the search overview, fetched in the browser from a public,
 * keyless market-data endpoint that answers cross-origin requests from the
 * Live origin. No key and no spend. When it does not answer, the overview
 * shows a clear price-unavailable state instead of a number.
 */

export const QUOTE_NOTE = "Quote: public market-data feed, may be delayed. Not a desk value.";
const FEED = "https://quote.cnbc.com/quote-html-webservice/restQuote/symbolType/symbol";
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

async function getJson(url, ms = 6000, fetcher = globalThis.fetch) {
  const ctrl = typeof AbortController === "function" ? new AbortController() : null;
  const timer = setTimeout(() => ctrl?.abort(), ms);
  try {
    const response = await fetcher(url, { signal: ctrl?.signal, credentials: "omit" });
    return response.ok ? await response.json() : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

const n = (value) => {
  if (value == null || value === "") return null;
  const x = Number(String(value).replace(/[$,%+]/g, ""));
  return Number.isFinite(x) ? x : null;
};

/** "12/14/26 3:59 PM EST" to "Dec 14, 2026, 2:59 PM CT"; a date-only stamp reads as that day's close. */
export function centralStamp(text) {
  const m = String(text ?? "").match(/^(\d{1,2})\/(\d{1,2})\/(\d{2})(?:\s+(\d{1,2}):(\d{2})\s*(AM|PM))?\s*E[SD]?T\b/i);
  if (!m) {
    const t = String(text ?? "").match(/^(\d{1,2}):(\d{2})\s*(AM|PM)\s*E[SD]?T\b/i);
    if (!t) return text ? String(text) : "";
    const h = ((Number(t[1]) % 12) + (t[3].toUpperCase() === "PM" ? 12 : 0) + 23) % 24;
    return `${h % 12 || 12}:${t[2]} ${h >= 12 ? "PM" : "AM"} CT`;
  }
  const day = `${MONTHS[Number(m[1]) - 1]} ${Number(m[2])}, 20${m[3]}`;
  if (!m[4]) return `${day} close`;
  const hour = (Number(m[4]) % 12) + (m[6].toUpperCase() === "PM" ? 12 : 0) - 1;
  /* Just after midnight ET is still the prior evening in CT. */
  if (hour < 0) {
    const prev = new Date(Date.UTC(2000 + Number(m[3]), Number(m[1]) - 1, Number(m[2]) - 1));
    return `${MONTHS[prev.getUTCMonth()]} ${prev.getUTCDate()}, ${prev.getUTCFullYear()}, 11:${m[5]} PM CT`;
  }
  return `${day}, ${hour % 12 || 12}:${m[5]} ${hour >= 12 ? "PM" : "AM"} CT`;
}

/** One quote shape from the feed's row; null when the row carries no price. */
export function fromFeed(row) {
  if (!row || Number(row.code) !== 0 || n(row.last) == null) return null;
  const low = n(row.low);
  const high = n(row.high);
  const ext = row.ExtendedMktQuote;
  return {
    symbol: row.symbol,
    name: row.name ?? null,
    exchange: row.exchange ?? null,
    last: n(row.last),
    change: n(row.change),
    changePct: n(row.change_pct),
    low: low ? low : null,
    high: high ? high : null,
    previousClose: n(row.previous_day_closing),
    time: centralStamp(row.last_timedate),
    extended: ext && n(ext.last) != null ? { last: n(ext.last), change: n(ext.change), time: centralStamp(ext.last_timedate) } : null,
  };
}

export async function fetchQuote(ticker, fetcher = globalThis.fetch) {
  const symbol = String(ticker ?? "").trim().toUpperCase();
  if (!/^[A-Z][A-Z0-9.]{0,6}$/.test(symbol)) return null;
  const doc = await getJson(`${FEED}?symbols=${encodeURIComponent(symbol)}&requestMethod=itv&noform=1&partnerId=2&fund=1&exthrs=1&output=json&events=1`, 6000, fetcher);
  const row = doc?.FormattedQuoteResult?.FormattedQuote?.[0];
  return row && String(row.symbol).toUpperCase() === symbol ? fromFeed(row) : null;
}
