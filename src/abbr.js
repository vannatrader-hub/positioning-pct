/**
 * Spell out abbreviations on the Live pages. The first use of each known
 * abbreviation on a page is wrapped in <abbr title="…">, so a hover or long
 * press shows what it stands for. Visible text does not change. Only terms
 * with one accurate expansion are listed; anything unsure stays as written.
 */

export const ABBREVIATIONS = {
  "%ile": "percentile",
  AI: "artificial intelligence",
  BoA: "Bank of America",
  BofA: "Bank of America",
  bp: "basis points",
  CDX: "credit default swap index",
  COR1M: "Cboe 1-Month Implied Correlation Index",
  CSR: "Credit Spread Regime",
  CT: "Central Time",
  CTA: "commodity trading advisor (trend-following fund)",
  CTAs: "commodity trading advisors (trend-following funds)",
  DB: "Deutsche Bank",
  EM: "emerging markets",
  EMA: "exponential moving average",
  EOD: "end of day",
  ETF: "exchange-traded fund",
  ETFs: "exchange-traded funds",
  EUR: "euro",
  EW: "equal weight",
  FICC: "fixed income, currencies and commodities",
  FX: "foreign exchange",
  GS: "Goldman Sachs",
  HF: "hedge funds",
  HG: "high grade",
  HV20: "20-day historical volatility",
  HY: "high yield",
  IG: "investment grade",
  "ISO wk": "ISO week number",
  JPM: "J.P. Morgan",
  MA: "moving average",
  MAs: "moving averages",
  MAG7: "Magnificent Seven big-tech stocks",
  MMFs: "money market funds",
  MS: "Morgan Stanley",
  NAAIM: "National Association of Active Investment Managers",
  NASI: "Nasdaq Summation Index",
  NCFD: "Share of Nasdaq Composite stocks above their 5-day average",
  NCFI: "Share of Nasdaq Composite stocks above their 50-day average",
  NCTH: "Share of Nasdaq Composite stocks above their 200-day average",
  NDTW: "Share of Nasdaq-100 stocks above their 20-day average",
  NYAD: "NYSE advancing minus declining issues",
  NYHL: "NYSE new highs minus new lows",
  NYSE: "New York Stock Exchange",
  NYSI: "NYSE Summation Index",
  OAS: "option-adjusted spread",
  RSI: "Relative Strength Index",
  SMH: "semiconductor ETF",
  SPX: "S&P 500 index",
  VIX: "Cboe Volatility Index",
  WTI: "West Texas Intermediate crude oil",
  XLB: "Materials sector ETF",
  XLC: "Communication Services sector ETF",
  XLE: "Energy sector ETF",
  XLF: "Financials sector ETF",
  XLI: "Industrials sector ETF",
  XLK: "Technology sector ETF",
  XLP: "Consumer Staples sector ETF",
  XLRE: "Real Estate sector ETF",
  XLU: "Utilities sector ETF",
  XLV: "Health Care sector ETF",
  XLY: "Consumer Discretionary sector ETF",
  YTD: "year to date",
};

/* ISO week column heads such as W50. */
const WEEK = /^W(\d{1,2})$/;

const escape = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const KEYS = Object.keys(ABBREVIATIONS).sort((a, b) => b.length - a.length);
const PATTERN = new RegExp(`(?<![A-Za-z0-9%])(${KEYS.map(escape).join("|")}|W\\d{1,2})(?![A-Za-z0-9])`, "g");

const SKIP = new Set(["SCRIPT", "STYLE", "NOSCRIPT", "ABBR", "TEXTAREA", "INPUT", "SELECT", "OPTION", "CODE", "PRE", "TITLE", "CANVAS"]);

/** The expansion for one token, or "" when it is not a listed abbreviation. */
export function expansionOf(token) {
  if (Object.hasOwn(ABBREVIATIONS, token)) return ABBREVIATIONS[token];
  const week = WEEK.exec(token);
  return week ? `ISO week ${Number(week[1])}` : "";
}

/** Every listed abbreviation in a string, in order: [{ token, index, title }]. */
export function findAbbreviations(text) {
  const out = [];
  PATTERN.lastIndex = 0;
  let match;
  while ((match = PATTERN.exec(String(text ?? "")))) {
    const title = expansionOf(match[1]);
    if (title) out.push({ token: match[1], index: match.index, title });
  }
  return out;
}

function skipped(node) {
  for (let el = node.parentElement; el; el = el.parentElement) {
    if (SKIP.has(el.tagName)) return true;
    if (el.namespaceURI === "http://www.w3.org/2000/svg") return true;
    if (el.getAttribute("aria-hidden") === "true" || el.classList.contains("visually-hidden")) return true;
  }
  return false;
}

/** Wrap the first use of each abbreviation under root that is not already marked. */
export function markAbbreviations(root = document.body, doc = document) {
  if (!root) return 0;
  const seen = new Set([...doc.querySelectorAll("abbr[data-abbr]")].flatMap((node) => node.dataset.abbr.split(" ")));
  const walker = doc.createTreeWalker(root, 4 /* NodeFilter.SHOW_TEXT */);
  const jobs = [];
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const hits = findAbbreviations(node.nodeValue).filter((hit) => !seen.has(hit.token));
    if (!hits.length || skipped(node)) continue;
    const fresh = [];
    for (const hit of hits) {
      if (seen.has(hit.token)) continue;
      seen.add(hit.token);
      fresh.push(hit);
    }
    if (fresh.length) jobs.push([node, fresh]);
  }
  for (const [node, hits] of jobs) {
    const text = node.nodeValue;
    /* In a flex or grid box, splitting the text would make new flex items and eat its spaces.
       Wrap the whole run once instead, and name each abbreviation in the title. */
    const box = node.parentElement && doc.defaultView?.getComputedStyle?.(node.parentElement).display;
    if (/flex|grid/.test(box ?? "")) {
      const abbr = doc.createElement("abbr");
      abbr.title = hits.map((hit) => hit.token + ": " + hit.title).join("; ");
      abbr.dataset.abbr = hits.map((hit) => hit.token).join(" ");
      abbr.textContent = text;
      node.replaceWith(abbr);
      continue;
    }
    const frag = doc.createDocumentFragment();
    let at = 0;
    for (const hit of hits) {
      if (hit.index > at) frag.append(doc.createTextNode(text.slice(at, hit.index)));
      const abbr = doc.createElement("abbr");
      abbr.title = hit.title;
      abbr.dataset.abbr = hit.token;
      abbr.textContent = hit.token;
      frag.append(abbr);
      at = hit.index + hit.token.length;
    }
    if (at < text.length) frag.append(doc.createTextNode(text.slice(at)));
    node.replaceWith(frag);
  }
  return jobs.length;
}

if (typeof document !== "undefined" && typeof MutationObserver !== "undefined") {
  let timer = 0;
  const observer = new MutationObserver(() => schedule());
  const run = () => {
    timer = 0;
    observer.disconnect();
    try {
      markAbbreviations(document.body);
    } finally {
      observer.observe(document.body, { childList: true, subtree: true, characterData: true });
    }
  };
  /* Cards render after their data loads; mark again once the page settles. */
  const schedule = () => {
    if (!timer) timer = setTimeout(run, 250);
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", run);
  else run();
}
