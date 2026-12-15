/**
 * Ticker overview on /search/: name and sector, a live price block, and every
 * Desk mention of the ticker from the build-time index. The model is plain
 * data so the site checks can read it without a browser.
 */
import { ALLOWED_LABELS } from "./ticker-index.js";
import { QUOTE_NOTE } from "./live-quote.js";
import { referenceRow, showableName } from "./sector-reference.js";

export const TICKER_QUERY = /^[A-Za-z][A-Za-z0-9.]{0,5}$/;
export const SHOWN_ROWS = 12;
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function longDay(day) {
  const m = String(day ?? "").match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? `${MONTHS[Number(m[2]) - 1]} ${Number(m[3])}, ${m[1]}` : "";
}

export const noDeskLine = (ticker) => `No desk flow on file for ${ticker}.`;

const money = (x) => (x == null ? "—" : x.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }));
const signed = (x, digits = 2) => (x == null ? "" : (x > 0 ? "+" : x < 0 ? "−" : "") + Math.abs(x).toFixed(digits));

/**
 * ticker: the searched symbol; mentions: index rows for it; reference: the
 * dated snapshot doc; quote: a fetchQuote result, null (unavailable) or
 * undefined (still loading).
 */
export function overviewModel({ ticker, mentions = [], reference = null, quote }) {
  const symbol = String(ticker ?? "").trim().toUpperCase();
  const ref = referenceRow(reference, symbol);
  const name = [ref?.name, quote?.name].map((n) => (n && showableName(n) ? n : null)).find(Boolean) ?? null;
  const sectorParts = ref ? [ref.sector, ref.industry].filter(Boolean) : [];
  let sector = sectorParts.length ? sectorParts.join(" · ") : "Sector not on file";
  if (!sectorParts.length && ref?.type === "ETF") sector = "Sector not on file · exchange-traded fund";
  const sectorNote = sectorParts.length ? `Reference snapshot ${longDay(reference.asOf)}` : "";
  let price;
  if (quote === undefined) price = { state: "loading", text: "Loading live price…" };
  else if (!quote) price = { state: "unavailable", text: `Live price unavailable for ${symbol} right now.`, note: QUOTE_NOTE };
  else {
    const pct = quote.changePct == null ? "" : ` (${signed(quote.changePct)}%)`;
    price = {
      state: "live",
      last: money(quote.last),
      change: quote.change == null ? "" : signed(quote.change) + pct,
      direction: quote.change > 0 ? "up" : quote.change < 0 ? "down" : "flat",
      range: quote.low != null && quote.high != null ? `Day range ${money(quote.low)} – ${money(quote.high)}` : "",
      extended: quote.extended ? `Extended hours ${money(quote.extended.last)}${quote.extended.change == null ? "" : " (" + signed(quote.extended.change) + ")"}${quote.extended.time ? " · " + quote.extended.time : ""}` : "",
      time: quote.time ?? "",
      note: QUOTE_NOTE,
    };
  }
  const rows = mentions.filter((m) => ALLOWED_LABELS.has(m.label)).map((m) => ({ ...m, day: longDay(m.asOf) }));
  return {
    ticker: symbol,
    name: name ?? symbol,
    type: ref?.type ?? null,
    exchange: ref?.exchange ?? quote?.exchange ?? null,
    sector,
    sectorNote,
    price,
    desk: rows.length ? { count: rows.length, line: `${rows.length} Desk mention${rows.length === 1 ? "" : "s"} for ${symbol}, newest first.`, rows } : { count: 0, line: noDeskLine(symbol), rows: [] },
  };
}

function el(doc, tag, className, text) {
  const node = doc.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = text;
  return node;
}

function mentionRow(doc, row, resolve) {
  const tr = el(doc, "tr");
  const src = el(doc, "td", "tov-src");
  const a = el(doc, "a", null, row.title);
  a.href = resolve(row.href);
  src.append(a, el(doc, "span", "tov-srcname", row.source));
  tr.append(el(doc, "td", "tov-day", row.day || "—"), el(doc, "td", "tov-label", row.label), src, el(doc, "td", "tov-val", row.value));
  return tr;
}

function table(doc, rows, resolve) {
  const t = el(doc, "table", "tov-table");
  const head = el(doc, "tr");
  for (const h of ["As of", "Label", "Source", "Value"]) head.append(el(doc, "th", null, h));
  const thead = el(doc, "thead");
  thead.append(head);
  const body = el(doc, "tbody");
  body.append(...rows.map((row) => mentionRow(doc, row, resolve)));
  t.append(thead, body);
  return t;
}

/** The overview section for a model. */
export function renderOverview(doc, model, resolve = (href) => href) {
  const root = el(doc, "section", "tov");
  root.setAttribute("aria-label", `${model.ticker} overview`);
  root.dataset.ticker = model.ticker;
  const head = el(doc, "div", "tov-head");
  const id = el(doc, "div", "tov-id");
  id.append(el(doc, "h2", "tov-ticker", model.ticker), el(doc, "p", "tov-name", model.name));
  const meta = el(doc, "p", "tov-sector");
  meta.dataset.part = "sector";
  meta.append(el(doc, "strong", null, "Sector: "), doc.createTextNode(model.sector));
  if (model.sectorNote) meta.append(el(doc, "span", "tov-note", ` · ${model.sectorNote}`));
  id.append(meta);
  if (model.type || model.exchange) id.append(el(doc, "p", "tov-meta", [model.type, model.exchange].filter(Boolean).join(" · ")));

  const price = el(doc, "div", `tov-price is-${model.price.state}`);
  price.dataset.part = "price";
  if (model.price.state === "live") {
    const line = el(doc, "p", "tov-last");
    line.append(el(doc, "strong", null, model.price.last), el(doc, "span", `tov-chg is-${model.price.direction}`, model.price.change));
    price.append(line);
    for (const text of [model.price.range, model.price.extended, model.price.time ? `As of ${model.price.time}` : ""]) if (text) price.append(el(doc, "p", "tov-sub", text));
  } else {
    price.append(el(doc, "p", "tov-sub", model.price.text));
  }
  if (model.price.note) price.append(el(doc, "p", "tov-note", model.price.note));
  head.append(id, price);

  const desk = el(doc, "div", "tov-desk");
  desk.dataset.part = "desk";
  desk.append(el(doc, "h3", null, "Desk data"), el(doc, "p", model.desk.count ? "tov-sub" : "tov-empty", model.desk.line));
  if (model.desk.count) {
    desk.append(table(doc, model.desk.rows.slice(0, SHOWN_ROWS), resolve));
    if (model.desk.count > SHOWN_ROWS) {
      const more = el(doc, "details", "tov-more");
      more.append(el(doc, "summary", null, `Show all ${model.desk.count} mentions`), table(doc, model.desk.rows.slice(SHOWN_ROWS), resolve));
      desk.append(more);
    }
  }
  root.append(head, desk);
  return root;
}
