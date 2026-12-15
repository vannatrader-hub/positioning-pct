/**
 * /search/ page: a ticker query opens the ticker overview (name, sector, live
 * price, every Desk mention from the build-time index), and every query also
 * lists matching names across the Desk's committed data.
 */
import { index } from "virtual:ticker-index";
import { referenceRow } from "./sector-reference.js";
import { buildSearchIndex, searchIndex } from "./name-search.js";
import { resolveHref } from "./new-today-window.js";
import { fetchQuote } from "./live-quote.js";
import { TICKER_QUERY, overviewModel, renderOverview } from "./ticker-overview.js";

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
  const slot = document.getElementById("ns-overview");
  if (!form || !input || !out || !slot) return;
  const base = import.meta.env?.BASE_URL ?? "/";
  const resolve = (href) => resolveHref(href, base);
  const [history, oscillator, feed] = await Promise.all([
    getJson(base, "data/desk/positioning-history.json"),
    getJson(base, "data/vault/mag7/oscillator.json"),
    getJson(base, "data/new-today.json"),
  ]);
  const entries = buildSearchIndex({ history, oscillator, feedItems: feed?.items ?? [] });
  const quotes = new Map();
  let reference = null;
  let referenceLoad = null;
  const loadReference = () => (referenceLoad ??= getJson(base, "data/reference/tickers.json").then((doc) => {
    reference = doc;
    paint();
  }));
  let timer = 0;

  const overviewFor = (symbol) => {
    const mentions = index.tickers[symbol] ?? [];
    const known = mentions.length > 0 || Boolean(referenceRow(reference, symbol));
    const quote = quotes.has(symbol) ? quotes.get(symbol) : undefined;
    if (!known && !quote) return null;
    return overviewModel({ ticker: symbol, mentions, reference, quote });
  };

  const paint = () => {
    const query = input.value.trim();
    const hits = searchIndex(entries, query);
    const url = new URL(window.location.href);
    if (query) url.searchParams.set("q", query);
    else url.searchParams.delete("q");
    window.history.replaceState(null, "", url);
    slot.replaceChildren();
    if (!query) {
      status.textContent = `Search a ticker for its overview, or a name across the Desk's committed data.`;
      out.replaceChildren();
      return;
    }
    const symbol = TICKER_QUERY.test(query) ? query.toUpperCase() : null;
    const model = symbol ? overviewFor(symbol) : null;
    if (model) slot.append(renderOverview(document, model, resolve));
    const related = hits.length ? `${hits.length} related match${hits.length === 1 ? "" : "es"} on the Desk for “${query}”` : "";
    status.textContent = model ? related || `No other Desk pages match “${query}”.` : related || (symbol && !quotes.has(symbol) ? `Looking up “${query}”…` : `No match for “${query}” in the Desk's committed data.`);
    out.replaceChildren(
      ...hits.map((hit) => {
        const li = el("li");
        const a = el("a", "ns-row");
        a.href = resolve(hit.href);
        a.append(el("span", "ns-kind", hit.kind), el("strong", "ns-title", hit.title), el("span", "ns-detail", hit.detail));
        li.append(a);
        return li;
      }),
    );
  };

  const lookUp = () => {
    const query = input.value.trim();
    const symbol = TICKER_QUERY.test(query) ? query.toUpperCase() : null;
    if (!symbol) return;
    loadReference();
    if (quotes.has(symbol)) return;
    fetchQuote(symbol).then((quote) => {
      quotes.set(symbol, quote ?? null);
      if (input.value.trim().toUpperCase() === symbol) paint();
    });
  };

  input.value = new URLSearchParams(window.location.search).get("q") ?? "";
  input.addEventListener("input", () => {
    paint();
    clearTimeout(timer);
    timer = setTimeout(lookUp, 500);
  });
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    paint();
    lookUp();
  });
  paint();
  lookUp();
}

if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", mount);
else mount();
