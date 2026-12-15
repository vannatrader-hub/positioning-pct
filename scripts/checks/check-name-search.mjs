/**
 * Name search and ticker overview: the name index is built from committed data
 * only, the ticker index (built at build time) carries Desk and bank labels with
 * as-of dates and no Vault-only value, and the NTSK acceptance test holds: a
 * price block or a clear price-unavailable state, a sector, and the no-desk-flow line.
 */
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { statSync } from "node:fs";
import { pathToFileURL } from "node:url";

const json = (root, path) => JSON.parse(readFileSync(join(root, path), "utf8"));

export async function run({ assert, root }) {
  const mod = (path) => import(pathToFileURL(join(root, path)).href);
  const { buildSearchIndex, searchIndex } = await mod("src/name-search.js");
  const { ALLOWED_LABELS } = await mod("src/ticker-index.js");
  const { overviewModel, noDeskLine, TICKER_QUERY } = await mod("src/ticker-overview.js");
  const { centralStamp, fromFeed, fetchQuote, QUOTE_NOTE } = await mod("src/live-quote.js");
  const { INDEX_FILES, loadTickerIndex } = await mod("scripts/ticker-index-plugin.mjs");
  const { gapCollisions, vaultMatchers } = await mod("scripts/positioning-history.mjs");
  const { bannedName, publicBannedName } = await mod("scripts/banned-names.mjs");

  const history = json(root, "public/data/desk/positioning-history.json");
  const oscillator = json(root, "public/data/vault/mag7/oscillator.json");
  const feed = json(root, "public/data/new-today.json");
  const names = buildSearchIndex({ history, oscillator, feedItems: feed.items ?? [] });
  assert(names.length > 20, `search index carries the Desk's names (${names.length})`);
  const latest = history.weeks.at(-1);
  for (const sector of latest.sectors.filter((s) => s.ticker)) {
    const top = searchIndex(names, sector.ticker)[0];
    assert(top?.kind === "Sector" && top.tickers.includes(sector.ticker), `searching ${sector.ticker} lands on its sector row`);
  }
  for (const name of oscillator.names ?? []) assert(searchIndex(names, name.toLowerCase()).some((hit) => hit.tickers.includes(name)), `searching ${name} finds the MAG7 name`);
  assert(searchIndex(names, "Goldman").some((hit) => hit.kind === "Desk card"), "a full bank name finds that bank's Desk cards");
  assert(searchIndex(names, "").length === 0, "an empty query lists nothing");

  /* Build-time ticker index. */
  const { index } = await loadTickerIndex(root);
  const reference = json(root, "public/data/reference/tickers.json");
  const { referenceRow, referenceSize } = await mod("src/sector-reference.js");
  assert(!Object.values(INDEX_FILES).some((path) => /vault\/soft-crowded/.test(path)), "the ticker index reads no Vault soft-crowded file");
  const all = Object.entries(index.tickers).flatMap(([ticker, rows]) => rows.map((row) => ({ ticker, ...row })));
  assert(all.length > 100, `the ticker index carries Desk mentions (${all.length})`);
  assert(all.every((row) => ALLOWED_LABELS.has(row.label)), "every mention carries a Desk or bank label");
  assert(all.every((row) => /^\d{4}-\d{2}-\d{2}$/.test(row.asOf ?? "")), "every mention carries its own as-of date");
  assert(all.every((row) => row.value && !/^[—-]$/.test(row.value)), "every mention carries a printed value");
  const matchers = vaultMatchers();
  assert(all.every((row) => gapCollisions(`${row.ticker} ${row.value}`, matchers).dropped.length === 0), "no mention carries a Vault-only sector value");
  const text = JSON.stringify({ index, reference });
  assert(!bannedName(text) && !publicBannedName(text), "the ticker index and reference name no banned source");
  for (const ticker of ["XLK", "NVDA"]) assert((index.tickers[ticker] ?? []).length > 0, `${ticker} has Desk mentions in the index`);
  const composite = json(root, "public/data/desk-composite.json");
  const xlk = index.tickers.XLK.find((row) => row.source === "Desk composite");
  assert(xlk && xlk.value.startsWith(composite.sectors.XLK.score.toFixed(2)) && xlk.asOf === composite.sectors.XLK.as_of, "the XLK composite mention is the committed value and date");
  assert(/^\d{4}-\d{2}-\d{2}$/.test(reference.asOf ?? "") && reference.note, "the company reference snapshot is dated");

  /* NTSK acceptance: not in any committed desk data, yet the overview renders price (or unavailable), sector, and the no-desk-flow line. */
  const committed = Object.values(INDEX_FILES).map((path) => readFileSync(join(root, path), "utf8")).join("\n");
  assert(!/\bNTSK\b/.test(committed) && !index.tickers.NTSK, "NTSK is in no committed desk data; if it lands, expect Desk rows here");
  assert(TICKER_QUERY.test("NTSK"), "NTSK opens a ticker overview");
  assert(referenceRow(reference, "NTSK")?.sector, "NTSK has a sector in the reference snapshot");

  /* Wide sector reference: a dated public listing covering the US market, kept compact, with a clear fallback. */
  const size = referenceSize(reference);
  assert(size > 5000, `the sector reference covers the listed market (${size} tickers)`);
  assert(statSync(join(root, "public/data/reference/tickers.json")).size < 1_000_000, "the sector reference stays under 1 MB");
  const withSector = Object.keys(reference.rows ?? {}).filter((t) => referenceRow(reference, t)?.sector).length;
  assert(withSector > 5000, `most listed stocks carry a sector (${withSector})`);
  for (const ticker of ["NTSK", "NVDA", "ANT", "AAPL", "TSLA", "JPM", "AMD"]) assert(referenceRow(reference, ticker)?.sector, `${ticker} has a sector in the reference`);
  assert(referenceRow(reference, "XLE")?.sector === "Energy" && referenceRow(reference, "XLK")?.sector === "Technology", "the sector funds keep the Desk's own sector labels");
  assert(referenceRow(reference, "ZZZQX") === null, "an unlisted symbol has no reference row");
  const ant = overviewModel({ ticker: "ANT", mentions: index.tickers.ANT ?? [], reference, quote: null });
  assert(ant.name && ant.sector.startsWith("Technology") && /Reference snapshot/.test(ant.sectorNote), "ANT shows its name and sector from the listing");
  const spy = overviewModel({ ticker: "SPY", mentions: [], reference, quote: null });
  assert(spy.sector === "Sector not on file · exchange-traded fund", "an ETF with no listed sector keeps a clear fallback");
  const unknown = overviewModel({ ticker: "ZZZQX", mentions: [], reference, quote: null });
  assert(unknown.sector === "Sector not on file" && unknown.desk.line === "No desk flow on file for ZZZQX.", "an unknown ticker keeps the clear fallback");
  assert(!readFileSync(join(root, "scripts/ticker-index-plugin.mjs"), "utf8").includes("export const reference"), "the wide reference is fetched, not bundled into the search script");
  const offline = overviewModel({ ticker: "ntsk", mentions: [], reference, quote: null });
  assert(offline.price.state === "unavailable" && /price unavailable/i.test(offline.price.text), "with no quote, NTSK shows a clear price-unavailable state");
  assert(offline.sector && !/not on file/.test(offline.sector) && /Reference snapshot/.test(offline.sectorNote), "NTSK shows its sector with the snapshot date");
  assert(offline.desk.count === 0 && offline.desk.line === "No desk flow on file for NTSK." && noDeskLine("ABC") === "No desk flow on file for ABC.", "NTSK shows the no-desk-flow line");
  const sample = { symbol: "NTSK", code: 0, name: "Netskope, Inc.", exchange: "NASDAQ", last: "32.81", change: "-0.70", change_pct: "-2.09%", low: "32.35", high: "34.58", last_timedate: "12/14/26 4:00 PM EST", ExtendedMktQuote: { last: "32.85", change: "+0.04", last_timedate: "12/14/26 7:59 PM EST" } };
  const fetcher = async () => ({ ok: true, json: async () => ({ FormattedQuoteResult: { FormattedQuote: [sample] } }) });
  const live = overviewModel({ ticker: "NTSK", mentions: [], reference, quote: await fetchQuote("NTSK", fetcher) });
  assert(live.price.state === "live" && live.price.last === "32.81" && live.price.change === "−0.70 (−2.09%)" && /32\.35 – 34\.58/.test(live.price.range) && live.price.time === "Dec 14, 2026, 3:00 PM CT", "a live NTSK quote shows last, change, day range and a CT timestamp");
  assert(/32\.85 \(\+0\.04\) · Dec 14, 2026, 6:59 PM CT/.test(live.price.extended), "extended hours read in CT");
  assert(centralStamp("12/14/26 EST") === "Dec 14, 2026 close" && centralStamp("01/05/27 12:30 AM EST") === "Jan 4, 2027, 11:30 PM CT" && centralStamp("12:26 AM EST") === "11:26 PM CT" && centralStamp("1:05 PM EST") === "12:05 PM CT", "feed stamps convert to CT");
  assert(live.price.note === QUOTE_NOTE && !bannedName(QUOTE_NOTE) && !/\b(cnbc|yahoo)\b/i.test(QUOTE_NOTE), "the quote note is a generic data credit");
  assert(fromFeed({ ...sample, high: "0.00", low: "0.00" })?.high === null, "a zero day range is not shown");
  assert(fromFeed({ symbol: "X", code: 0 }) === null, "a quote row with no price is unavailable, not zero");
  const failing = async () => ({ ok: false, json: async () => null });
  assert((await fetchQuote("NTSK", failing)) === null, "a failed feed gives the unavailable state");
  const nvda = overviewModel({ ticker: "NVDA", mentions: index.tickers.NVDA, reference, quote: null });
  assert(nvda.desk.count > 0 && nvda.sector.includes("Technology"), "NVDA shows its Desk mentions and sector");

  assert(existsSync(join(root, "search/index.html")) && readFileSync(join(root, "vite.config.js"), "utf8").includes("search/index.html"), "the search page is a build entry");
  const searchHtml = readFileSync(join(root, "search/index.html"), "utf8");
  assert(searchHtml.includes('id="ns-overview"') && searchHtml.includes("/src/search-page.js"), "the search page mounts the ticker overview");
  for (const page of ["index.html", "desk/index.html", "how-to-read/index.html"]) {
    assert(/<nav class="pub-nav"[^>]*>[\s\S]*?search\/">Search<\/a>/.test(readFileSync(join(root, page), "utf8")), `${page} links to Search in the main nav`);
  }
}
