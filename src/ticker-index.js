/**
 * Ticker index for the search overview, built at build time from the Live
 * site's committed public Desk data (see scripts/ticker-index-plugin.mjs).
 * Each mention keeps the value as printed, a Desk or bank label, and its own
 * as-of date. Nothing is computed or filled in: a missing value is skipped.
 *
 * Vault-only prints stay out. The Vault weekly packs and the Vault basis file
 * are not read; the public positioning history (built from the 36 Monday desk
 * packs) is the weekly pack record here, and every mention also passes the
 * same Vault-only collision guard the history uses.
 */

/* Public labels: Desk, or a bank. Anything else is dropped rather than shown. */
export const LABELS = {
  desk: "Desk",
  jpm: "JPM",
  "j.p. morgan": "JPM",
  "jp morgan": "JPM",
  gs: "GS",
  "goldman sachs": "GS",
  "gs prime": "GS Prime",
  ms: "MS",
  "morgan stanley": "MS",
  boa: "BofA",
  bofa: "BofA",
  "bank of america": "BofA",
  db: "DB",
  "deutsche bank": "DB",
  ubs: "UBS",
  "ubs prime": "UBS Prime",
  nomura: "Nomura",
  citi: "Citi",
  barclays: "Barclays",
  bnp: "BNP",
  btig: "BTIG",
};
export const ALLOWED_LABELS = new Set(Object.values(LABELS));

export function labelOf(raw) {
  return LABELS[String(raw ?? "").trim().toLowerCase()] ?? null;
}

const escape = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const dayOf = (value) => (typeof value === "string" && /^\d{4}-\d{2}-\d{2}/.test(value) ? value.slice(0, 10) : null);
const MONTHS = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
const pad = (n) => String(n).padStart(2, "0");

/** "Oct 22, 2026" or "06-Oct-26 (JPM)" to 2026-10-22 / 2026-10-06; null when the text is not a date. */
export function refDay(text) {
  const s = String(text ?? "");
  let m = s.match(/\b([A-Z][a-z]{2})[a-z]*\.? (\d{1,2}), (\d{4})\b/);
  if (m && MONTHS[m[1].toLowerCase()]) return `${m[3]}-${pad(MONTHS[m[1].toLowerCase()])}-${pad(m[2])}`;
  m = s.match(/\b(\d{1,2})-([A-Z][a-z]{2})-(\d{2})\b/);
  if (m && MONTHS[m[2].toLowerCase()]) return `20${m[3]}-${pad(MONTHS[m[2].toLowerCase()])}-${pad(m[1])}`;
  return null;
}

const num = (value, digits = 2) => (Number.isFinite(value) ? value.toFixed(digits).replace("-", "−") : null);

/**
 * docs: { composite, sectorPrints, history, oscillator, feedItems, studyMarks, indicators, houses }
 * guard(text): false when "TICKER value" collides with a Vault-only print.
 */
export function buildTickerIndex(docs = {}, guard = () => true) {
  const { composite, sectorPrints, history, oscillator, feedItems = [], studyMarks, indicators = [], houses = {} } = docs;
  const tickers = {};
  const seen = new Set();
  let dropped = 0;
  const sectorTickers = Object.keys(composite?.sectors ?? {});
  const ew = oscillator?.ew?.ticker ?? null;
  const mag7 = [...(oscillator?.names ?? []), ...(ew ? [ew] : [])];
  const universe = [...new Set([...sectorTickers, ...mag7])];

  const add = (ticker, mention) => {
    if (!ticker || mention.value == null || mention.value === "" || /^[—-]$/.test(String(mention.value))) return;
    if (!mention.label || !ALLOWED_LABELS.has(mention.label)) return;
    if (!guard(`${ticker} ${mention.value}`)) {
      dropped += 1;
      return;
    }
    const key = [ticker, mention.label, mention.source, mention.title, mention.asOf, mention.value].join("|");
    if (seen.has(key)) return;
    seen.add(key);
    (tickers[ticker] ??= []).push({ source: mention.source, title: mention.title, value: String(mention.value), label: mention.label, asOf: mention.asOf ?? null, href: mention.href });
  };

  /* Desk composite, by sector. */
  for (const [ticker, row] of Object.entries(composite?.sectors ?? {})) {
    if (row?.no_verified_read || !Number.isFinite(row?.score)) continue;
    const banks = (row.banks ?? []).map(labelOf).filter(Boolean);
    const from = banks.length ? " · from " + banks.join(", ") : "";
    add(ticker, { source: "Desk composite", title: `Desk composite · ${row.short ?? ticker}${from}`, value: `${num(row.score)} · ${row.bucket}`, label: "Desk", asOf: dayOf(row.as_of) ?? dayOf(composite.date), href: "desk/" });
  }

  /* Public bank sector prints. */
  const printLabel = labelOf(sectorPrints?.house);
  for (const print of sectorPrints?.prints ?? []) {
    for (const [ticker, value] of Object.entries(print.sectors ?? {})) {
      add(ticker, { source: "Bank sector print", title: "Cross-asset positioning monitor · US sectors", value: num(value) ? `${num(value)} percentile` : null, label: printLabel, asOf: dayOf(print.asOf), href: "positioning/desk/" });
    }
  }

  /* Positioning history: weekly Desk sector reads and every card that prints a ticker value. */
  const cardRes = universe.map((ticker) => [ticker, new RegExp("\\b" + escape(ticker) + "\\b\\s*:?\\s*([−-]?\\d*\\.?\\d+%?)(?![\\d.])")]);
  for (const week of history?.weeks ?? []) {
    for (const sector of week.sectors ?? []) {
      if (!sector?.ticker || !sector.display || sector.display === "—") continue;
      const asOf = Array.isArray(sector.asOf) ? sector.asOf.filter(Boolean).sort().at(-1) : sector.asOf;
      const bucket = sector.bucket ? " · " + sector.bucket : "";
      add(sector.ticker, { source: "Positioning history", title: `Desk sector read · week of ${week.weekLabel ?? week.week}`, value: sector.display + bucket, label: "Desk", asOf: dayOf(asOf) ?? week.week, href: "positioning/desk/#positioning-history" });
    }
    for (const section of week.sections ?? []) {
      for (const card of section.cards ?? []) {
        const label = labelOf(card.bank);
        if (!label) continue;
        for (const [ticker, re] of cardRes) {
          const m = String(card.display ?? "").match(re);
          if (m) add(ticker, { source: "Positioning history", title: card.title, value: m[1].replace("-", "−"), label, asOf: dayOf(card.asOf), href: "positioning/desk/#positioning-history" });
        }
      }
    }
  }

  /* MAG7 Oscillator: each name's last committed close, and the Market Health Mag 7 row. */
  if (oscillator) {
    const last = (oscillator.dates ?? []).length - 1;
    const asOf = dayOf(oscillator.lastBar) ?? dayOf(oscillator.asOf);
    const label = labelOf(oscillator.houseLabel) ?? "Desk";
    const snap = oscillator.snapshot;
    for (const ticker of mag7) {
      const close = last >= 0 ? oscillator.closes?.[ticker]?.[last] : null;
      add(ticker, { source: "MAG7 Oscillator", title: ticker === ew ? "MAG7 Oscillator · equal-weight benchmark close" : "MAG7 Oscillator · last split-adjusted close", value: num(close), label, asOf: dayOf(oscillator.dates?.[last]) ?? asOf, href: "desk/#mag7" });
      if (snap && Number.isFinite(snap.value) && ticker !== ew) {
        add(ticker, { source: "Market Health", title: "Market Health · Mag 7 row (MAG7 Oscillator)", value: `${num(snap.value)} · ${String(snap.signal ?? "").toLowerCase()}`, label, asOf, href: "desk/#market-health" });
      }
    }
  }

  /* Study card positioning percentile on the public trade idea. */
  for (const [ticker, row] of Object.entries(studyMarks?.underlyings ?? {})) {
    add(ticker, { source: "Trade idea study", title: `Trade idea study · ${row.name ?? ticker} positioning`, value: num(row.percentile) ? `${num(row.percentile)} percentile` : null, label: "Desk", asOf: dayOf(studyMarks.asOf), href: "positioning/ideas/" });
  }

  /* Desk cards with ticker rows and a dated reference (desk estimates without a reference are skipped). */
  for (const card of indicators) {
    if (card.bankCard || !card.ref) continue;
    const asOf = refDay(card.ref);
    const label = labelOf(houses[card.house] ?? card.house);
    if (!asOf || !label) continue;
    for (const item of card.rows?.items ?? []) {
      if (!universe.includes(item.label)) continue;
      add(item.label, { source: "Desk card", title: card.title, value: item.text ?? num(item.value, 1), label, asOf, href: `positioning/desk/#${card.section}` });
    }
  }

  /* New Today: rows whose title or summary names a ticker. */
  for (const item of feedItems) {
    const label = labelOf(item.sourceLabel ?? "Desk");
    const text = (item.title ?? "") + " " + (item.summary ?? "");
    for (const ticker of new Set(text.match(/\b[A-Z][A-Z0-9]{1,5}\b/g) ?? [])) {
      if (labelOf(ticker)) continue;
      add(ticker, { source: "New Today", title: item.title, value: item.title, label, asOf: dayOf(item.publishedAt), href: item.href || "new-today/" });
    }
  }

  for (const list of Object.values(tickers)) list.sort((a, b) => String(b.asOf ?? "").localeCompare(String(a.asOf ?? "")) || a.source.localeCompare(b.source));
  const asOfs = Object.values(tickers).flat().map((m) => m.asOf).filter(Boolean).sort();
  return { newest: asOfs.at(-1) ?? null, dropped, tickers };
}
