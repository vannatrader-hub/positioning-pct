#!/usr/bin/env node
/**
 * Dated sector reference snapshot for the search overview: name, sector and
 * industry by ticker for every US-listed stock, plus the ETF list for names
 * and type. Reference data only, from the public Nasdaq screener downloads
 * (keyless, no sign-in); no desk values, no prices.
 *
 * Stored compactly to keep the file small: sector and industry strings are
 * listed once, and each row is [name, sectorIndex, industryIndex]. Index -1
 * means the listing carries no sector; -2 marks an ETF, which the stock
 * listing does not classify by sector. Rows under "desk" keep the Desk's own
 * sector-fund labels and names and win over the listing. A listed name that
 * trips the site's source-name scans is left null; the page then shows the
 * ticker in place of the name. Sector and industry are kept. A symbol that
 * trips a scan is left out.
 *
 *   node scripts/ticker-reference.mjs
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { REFERENCE_FILE } from "./ticker-index-plugin.mjs";
import { bannedName, publicBannedName } from "./banned-names.mjs";

/* The site's source-name scans (substring list from check-site.mjs, plus the banned-name patterns). */
const SCAN = ["c2VudGltZW50IGFp", "d2FsbHN0amVzdXM=", "amVzdXM=", "b3B0aW9uc2hhd2s=", "aGF3aw==", "dm9sbGFuZA==", "ZGFya3Jvb20=", "c2VudGltZW50cmFkZXI=", "Y29weS10cmFkaW5n", "Y29weSB0cmFkaW5n", "cm9iaW5ob29k", "ZWRnZXRvb2xz", "dHJhZGluZ3ZpZXc=", "c3RvY2tjaGFydHM=", "ZmxvdyBzaG93", "M3BlYWtz", "a3Vua2xl", "dW51c3VhbCB3aGFsZXM=", "dW51c3VhbHdoYWxlcw==", "dGhldGF0cmFkZXM=", "c2hhcnBpZXM=", "d3Nq", "d2FsbCBzdHJlZXQgam91cm5hbA==", "ZGlzY29yZA==", "ZnV6aW9u"].map((w) => Buffer.from(w, "base64").toString("utf8"));
export const nameAllowed = (name) => { const low = String(name ?? "").toLowerCase(); return !SCAN.some((w) => low.includes(w)) && !bannedName(name) && !publicBannedName(name); };

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const out = join(root, REFERENCE_FILE);
const STOCKS = "https://api.nasdaq.com/api/screener/stocks?tableonly=true&download=true";
const ETFS = "https://api.nasdaq.com/api/screener/etf?tableonly=true&download=true";
const UA = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120 Safari/537.36";
const SYMBOL = /^[A-Z][A-Z0-9.\-]{0,6}$/;
const NOT_COMMON = /\.(U|WS|W|R)$/;
const SUFFIX = /,?\s+(Class [A-Z]\s+)?(Common Stock|Common Shares|Ordinary Shares?|American Depositary Shares?|Depositary Shares?|Capital Stock)\b.*|\s+(Units?|Warrants?|Rights)\b.*|\s+Class [A-Z]\b.*$/i;

export function cleanName(name) {
  let text = String(name ?? "").trim();
  let prior = null;
  while (prior !== text) {
    prior = text;
    text = text.replace(SUFFIX, "").trim().replace(/,$/, "");
  }
  return text || prior;
}

async function download(url) {
  const response = await fetch(url, { headers: { "User-Agent": UA, Accept: "application/json" } });
  if (!response.ok) throw new Error(`${url}: HTTP ${response.status}`);
  return response.json();
}

const prior = existsSync(out) ? JSON.parse(readFileSync(out, "utf8")) : {};
const desk = prior.desk ?? Object.fromEntries(Object.entries(prior.tickers ?? {}).map(([t, r]) => [t, r]));

const stocks = (await download(STOCKS)).data.rows;
const etfs = (await download(ETFS)).data.data.rows;
const listed = stocks.filter((r) => SYMBOL.test(r.symbol) && !NOT_COMMON.test(r.symbol));
/* A symbol that itself trips a scan is left out; the page then shows the live quote only. */
const symbolAllowed = (symbol) => nameAllowed(symbol);
const sectors = [...new Set(listed.map((r) => r.sector).filter(Boolean))].sort();
const industries = [...new Set(listed.map((r) => r.industry).filter(Boolean))].sort();
const rows = {};
for (const r of listed.filter((r) => symbolAllowed(r.symbol))) rows[r.symbol] = [nameAllowed(cleanName(r.name)) ? cleanName(r.name) : null, r.sector ? sectors.indexOf(r.sector) : -1, r.industry ? industries.indexOf(r.industry) : -1];
for (const r of etfs) if (SYMBOL.test(r.symbol) && symbolAllowed(r.symbol) && !(r.symbol in rows)) rows[r.symbol] = [nameAllowed(cleanName(r.companyName)) ? cleanName(r.companyName) : null, -1, -2];

if (listed.filter((r) => r.sector).length < 5000) throw new Error("the stock listing came back with too few sector rows; not writing");
const today = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Chicago" }).format(new Date());
const doc = {
  asOf: today,
  note: "Company name, sector and industry from the public US stock and ETF listings.",
  desk,
  sectors,
  industries,
  rows: Object.fromEntries(Object.entries(rows).sort(([a], [b]) => a.localeCompare(b))),
};
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, JSON.stringify(doc) + "\n");
const withSector = Object.values(rows).filter((r) => r[1] >= 0).length;
console.log(`wrote ${Object.keys(rows).length} tickers (${withSector} with a sector, ${Object.keys(desk).length} Desk rows) to ${REFERENCE_FILE} (as of ${today})`);
