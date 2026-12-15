#!/usr/bin/env node
/**
 * Dated company reference snapshot for the search overview: name, sector and
 * industry for every ticker in the build-time index plus any tickers passed on
 * the command line. Reference data only, from a public keyless lookup; no desk
 * values. Sector funds take their sector from the Desk composite's own labels.
 *
 *   node scripts/ticker-reference.mjs [TICKER ...]
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { REFERENCE_FILE } from "./ticker-index-plugin.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const out = join(root, REFERENCE_FILE);
const json = (path) => JSON.parse(readFileSync(join(root, path), "utf8"));
const composite = json("public/data/desk-composite.json");
const oscillator = json("public/data/vault/mag7/oscillator.json");
const prior = existsSync(out) ? JSON.parse(readFileSync(out, "utf8")) : { tickers: {} };
const wanted = [...new Set([...Object.keys(composite.sectors), ...oscillator.names, oscillator.ew.ticker, ...Object.keys(prior.tickers), ...process.argv.slice(2).map((t) => t.toUpperCase())])];

async function lookup(ticker) {
  const url = `https://query2.finance.yahoo.com/v1/finance/search?q=${encodeURIComponent(ticker)}&quotesCount=5&newsCount=0`;
  const response = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0 positioning-pct reference snapshot" } });
  if (!response.ok) throw new Error(`${ticker}: HTTP ${response.status}`);
  const quote = (await response.json()).quotes?.find((row) => String(row.symbol).toUpperCase() === ticker);
  if (!quote) return null;
  return { name: quote.longname ?? quote.shortname ?? null, type: quote.quoteType === "ETF" ? "ETF" : quote.quoteType === "EQUITY" ? "Stock" : quote.quoteType ?? null, exchange: quote.exchDisp ?? null, sector: quote.sectorDisp ?? quote.sector ?? null, industry: quote.industryDisp ?? quote.industry ?? null };
}

const today = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Chicago" }).format(new Date());
const tickers = {};
for (const ticker of wanted.sort()) {
  let row = null;
  try {
    row = await lookup(ticker);
  } catch (error) {
    console.warn(error.message);
  }
  row ??= prior.tickers[ticker] ?? null;
  if (!row) {
    console.warn(`${ticker}: no reference row`);
    continue;
  }
  const fund = composite.sectors[ticker];
  if (fund) row = { ...row, name: fund.name, type: "ETF", sector: fund.short, industry: "Sector fund" };
  tickers[ticker] = row;
  await new Promise((resolve) => setTimeout(resolve, 400));
}
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, JSON.stringify({ asOf: today, note: "Company name, sector and industry from public reference data.", tickers }, null, 2) + "\n");
console.log(`wrote ${Object.keys(tickers).length} tickers to ${REFERENCE_FILE} (as of ${today})`);
