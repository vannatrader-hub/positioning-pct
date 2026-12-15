/**
 * Name search: tickers and names across the Live site's committed data.
 * Sources: the positioning history (sector funds), the Desk cards, the Desk
 * wall charts and the MAG7 oscillator names, and the public New Today feed.
 * Nothing is added that the data does not already carry. The page itself
 * (src/search-page.js) adds the ticker overview on top of these matches.
 */
import { HOUSES, INDICATORS, SECTIONS } from "./desk.js";
import { deskDay, publicDeskItems } from "./new-today-window.js";

/* Bank names spelled out so a search for the full name finds the short label. */
export const HOUSE_NAMES = { jpm: "J.P. Morgan", gs: "Goldman Sachs", ms: "Morgan Stanley", boa: "Bank of America", desk: "Desk" };

/* Desk wall charts, with the anchors and titles they carry on /desk/. */
export const WALL_CHARTS = [
  { id: "market-health", title: "Market Health board", tickers: [] },
  { id: "spot-vol-beta", title: "Desk Vol Gauge", tickers: [] },
  { id: "credit-spread-regime", title: "Credit Spread Regime", tickers: ["CSR"] },
  { id: "mag7", title: "MAG7 Oscillator", tickers: ["MAG7"] },
  { id: "nysi", title: "NY Summation", tickers: ["NYSI"] },
  { id: "nasi", title: "Nasdaq Summation", tickers: ["NASI"] },
  { id: "ncfd", title: "Nasdaq 5-day", tickers: ["NCFD"] },
  { id: "ndtw", title: "Nasdaq-100 20-day", tickers: ["NDTW"] },
  { id: "ncfi", title: "Nasdaq 50-day", tickers: ["NCFI"] },
  { id: "ncth", title: "Nasdaq 200-day", tickers: ["NCTH"] },
  { id: "nyhl", title: "NY Highs − Lows", tickers: ["NYHL"] },
  { id: "nyad", title: "NY Advance − Decline", tickers: ["NYAD"] },
];

const norm = (text) => String(text ?? "").normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();

/** One flat list of searchable entries from the committed docs. */
export function buildSearchIndex({ history = null, oscillator = null, feedItems = [] } = {}) {
  const entries = [];
  const latest = history?.weeks?.at?.(-1) ?? null;
  for (const sector of latest?.sectors ?? []) {
    if (!sector?.ticker) continue;
    const asOf = Array.isArray(sector.asOf) ? sector.asOf.filter(Boolean).sort().at(-1) : sector.asOf;
    const read = sector.display ? `${sector.display}${sector.bucket ? " · " + sector.bucket : ""}` : "No print";
    entries.push({
      kind: "Sector",
      tickers: [sector.ticker],
      title: `${sector.ticker} · ${sector.short ?? ""}`.replace(/ · $/, ""),
      detail: `${read} · week of ${latest.weekLabel ?? latest.week}${asOf ? " · as of " + asOf : ""}`,
      href: "positioning/desk/#positioning-history",
      words: [sector.short, "sector"],
    });
  }
  const sectionTitle = Object.fromEntries((SECTIONS ?? []).map((section) => [section.id, section.nav ?? section.title]));
  for (const card of INDICATORS) {
    if (card.bankCard) continue;
    const house = HOUSES[card.house] ?? card.house;
    entries.push({
      kind: "Desk card",
      tickers: [...(card.title.match(/\b[A-Z][A-Z0-9]{1,5}\b/g) ?? [])],
      title: card.title,
      detail: `${house}${sectionTitle[card.section] ? " · " + sectionTitle[card.section] : ""}`,
      href: `positioning/desk/#${card.section}`,
      words: [house, HOUSE_NAMES[card.house], card.sub],
    });
  }
  for (const chart of WALL_CHARTS) {
    entries.push({ kind: "Desk wall", tickers: chart.tickers, title: chart.title, detail: "Desk wall chart", href: `desk/#${chart.id}`, words: [] });
  }
  for (const name of oscillator?.names ?? []) {
    entries.push({ kind: "MAG7 name", tickers: [name], title: name, detail: `One of the seven names in the MAG7 Oscillator${oscillator.asOf ? " · as of " + String(oscillator.asOf).slice(0, 10) : ""}`, href: "desk/#mag7", words: [] });
  }
  for (const item of publicDeskItems(feedItems ?? [])) {
    if (!item?.title) continue;
    const day = item.publishedAt ? deskDay(item.publishedAt) : null;
    entries.push({ kind: "New Today", tickers: [], title: item.title, detail: day ? `Landed ${day}` : "New Today", href: item.href || "new-today/", words: [item.summary] });
  }
  return entries;
}

/** Ranked matches for a query: exact ticker, ticker prefix, word prefix, then substring. */
export function searchIndex(entries, query, limit = 40) {
  const q = norm(query);
  if (!q) return [];
  const scored = [];
  for (const entry of entries) {
    const tickers = entry.tickers.map(norm);
    const hay = norm([entry.title, ...entry.tickers, ...(entry.words ?? [])].filter(Boolean).join(" "));
    let score = 0;
    if (tickers.includes(q)) score = 100;
    else if (tickers.some((t) => t.startsWith(q))) score = 80;
    else if (new RegExp("(^|[^a-z0-9])" + q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).test(hay)) score = 60;
    else if (q.length >= 3 && hay.includes(q)) score = 40;
    if (score) scored.push({ entry, score: score + (entry.kind === "Sector" || entry.kind === "MAG7 name" ? 5 : 0) });
  }
  return scored.sort((a, b) => b.score - a.score || a.entry.title.localeCompare(b.entry.title)).slice(0, limit).map((hit) => hit.entry);
}
