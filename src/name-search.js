/**
 * Name search: tickers and names across the Live site's committed data.
 * Sources: the positioning history (sector funds), the Desk cards, the Desk
 * wall charts and the MAG7 oscillator names, and the public New Today feed.
 * Nothing is added that the data does not already carry.
 */
import "./name-search.css";
import { HOUSES, INDICATORS, SECTIONS } from "./desk.js";
import { deskDay, publicDeskItems, resolveHref } from "./new-today-window.js";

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

async function getJson(base, path) {
  try {
    const response = await fetch(`${base}${path}`, { cache: "no-cache" });
    return response.ok ? await response.json() : null;
  } catch {
    return null;
  }
}

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = text;
  return node;
}

async function mount() {
  const form = document.getElementById("ns-form");
  const input = document.getElementById("ns-q");
  const out = document.getElementById("ns-results");
  const status = document.getElementById("ns-status");
  if (!form || !input || !out) return;
  const base = import.meta.env?.BASE_URL ?? "/";
  const [history, oscillator, feed] = await Promise.all([
    getJson(base, "data/desk/positioning-history.json"),
    getJson(base, "data/vault/mag7/oscillator.json"),
    getJson(base, "data/new-today.json"),
  ]);
  const entries = buildSearchIndex({ history, oscillator, feedItems: feed?.items ?? [] });
  const paint = () => {
    const query = input.value.trim();
    const hits = searchIndex(entries, query);
    const url = new URL(window.location.href);
    if (query) url.searchParams.set("q", query);
    else url.searchParams.delete("q");
    window.history.replaceState(null, "", url);
    if (!query) {
      status.textContent = `Search ${entries.length} tickers and names from the Desk's committed data.`;
      out.replaceChildren();
      return;
    }
    status.textContent = hits.length ? `${hits.length} match${hits.length === 1 ? "" : "es"} for “${query}”` : `No match for “${query}” in the Desk's committed data.`;
    out.replaceChildren(
      ...hits.map((hit) => {
        const li = el("li");
        const a = el("a", "ns-row");
        a.href = resolveHref(hit.href, base);
        a.append(el("span", "ns-kind", hit.kind), el("strong", "ns-title", hit.title), el("span", "ns-detail", hit.detail));
        li.append(a);
        return li;
      }),
    );
  };
  input.value = new URLSearchParams(window.location.search).get("q") ?? "";
  input.addEventListener("input", paint);
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    paint();
  });
  paint();
}

if (typeof document !== "undefined") {
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", mount);
  else mount();
}
