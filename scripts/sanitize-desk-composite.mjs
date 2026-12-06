#!/usr/bin/env node
/**
 * Build public/data/desk-composite.json from a Research Lead raw composite.
 * Whitelist only: construct a new object. Never delete-from-raw, and never
 * pass through inputs, family, nudges, change_log, surface, or shadow fields.
 *
 * Usage: node scripts/sanitize-desk-composite.mjs <raw.json>
 *    or: npm run desk:composite -- <raw.json>
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { publicBannedName } from "./banned-names.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(root, "public/data/desk-composite.json");

/** Short labels allowed on the public surface. Anything else is dropped. */
const BANK_SHORT = new Map([
  ["j.p. morgan", "JPM"],
  ["jpm", "JPM"],
  ["deutsche bank", "DB"],
  ["db", "DB"],
  ["goldman sachs", "GS"],
  ["goldman sachs prime", "GS"],
  ["gs", "GS"],
  ["ubs", "UBS"],
  ["ubs prime", "UBS"],
  ["bofa", "BofA"],
  ["boa", "BofA"],
  ["citi", "Citi"],
  ["morgan stanley", "MS"],
  ["ms", "MS"],
  ["barclays", "Barclays"],
]);

const SECTOR_META = {
  XLF: { name: "Financial Select Sector SPDR Fund", short: "Financials" },
  XLK: { name: "Technology Select Sector SPDR Fund", short: "Technology" },
  XLE: { name: "Energy Select Sector SPDR Fund", short: "Energy" },
  XLV: { name: "Health Care Select Sector SPDR Fund", short: "Health Care" },
  XLI: { name: "Industrial Select Sector SPDR Fund", short: "Industrials" },
  XLY: { name: "Consumer Discretionary Select Sector SPDR Fund", short: "Consumer Discretionary" },
  XLP: { name: "Consumer Staples Select Sector SPDR Fund", short: "Consumer Staples" },
  XLU: { name: "Utilities Select Sector SPDR Fund", short: "Utilities" },
  XLB: { name: "Materials Select Sector SPDR Fund", short: "Materials" },
  XLRE: { name: "Real Estate Select Sector SPDR Fund", short: "Real Estate" },
  XLC: { name: "Communication Services Select Sector SPDR Fund", short: "Communication Services" },
};

const SECTOR_ORDER = Object.keys(SECTOR_META);

/** Top-level keys allowed in the public file. */
export const COMPOSITE_ROOT_KEYS = Object.freeze([
  "schema",
  "date",
  "generated_at",
  "status",
  "no_new_input",
  "held_from",
  "bucket_labels",
  "overall",
  "sectors",
]);

/** Keys allowed on overall. */
export const COMPOSITE_OVERALL_KEYS = Object.freeze(["score", "bucket"]);

/** Keys allowed on each sector row. */
export const COMPOSITE_SECTOR_KEYS = Object.freeze([
  "ticker",
  "name",
  "short",
  "score",
  "bucket",
  "as_of",
  "low_confidence",
  "single_bank",
  "banks",
  "no_verified_read",
]);

export function bankShort(label) {
  if (typeof label !== "string") return "";
  return BANK_SHORT.get(label.trim().toLowerCase()) || "";
}

function bankList(labels) {
  const out = [];
  const seen = new Set();
  for (const label of labels ?? []) {
    const short = bankShort(label);
    if (!short || seen.has(short)) continue;
    seen.add(short);
    out.push(short);
  }
  return out;
}

function sectorAsOf(row) {
  const dates = (row?.contributing_inputs ?? [])
    .map((item) => (typeof item?.as_of === "string" ? item.as_of.slice(0, 10) : ""))
    .filter(Boolean)
    .sort();
  return dates.at(-1) ?? null;
}

function sectorRow(ticker, raw) {
  const meta = SECTOR_META[ticker] ?? { name: ticker, short: ticker };
  const unprinted = Boolean(raw?.unprinted) || raw?.score == null || raw?.bucket == null;
  if (unprinted) {
    return {
      ticker,
      name: meta.name,
      short: meta.short,
      score: null,
      bucket: null,
      as_of: null,
      low_confidence: false,
      single_bank: false,
      banks: [],
      no_verified_read: true,
    };
  }
  return {
    ticker,
    name: meta.name,
    short: meta.short,
    score: typeof raw.score === "number" ? raw.score : null,
    bucket: typeof raw.bucket === "string" ? raw.bucket : null,
    as_of: sectorAsOf(raw),
    low_confidence: String(raw.confidence ?? "").toLowerCase() === "low",
    single_bank: Boolean(raw.single_bank),
    banks: bankList(raw.banks),
    no_verified_read: false,
  };
}

/** Build the public document from a raw Research Lead object. */
export function sanitizeDeskComposite(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    throw new Error("raw composite must be a JSON object");
  }
  const sectors = {};
  const rawSectors = raw.sectors && typeof raw.sectors === "object" ? raw.sectors : {};
  for (const ticker of SECTOR_ORDER) {
    sectors[ticker] = sectorRow(ticker, rawSectors[ticker]);
  }

  const overall = raw.overall && typeof raw.overall === "object" ? raw.overall : {};
  return {
    schema: typeof raw.schema === "string" ? raw.schema : "desk-composite-soft-crowded v1",
    date: typeof raw.date === "string" ? raw.date.slice(0, 10) : null,
    generated_at: typeof raw.generated_at === "string" ? raw.generated_at : null,
    status: typeof raw.status === "string" ? raw.status : null,
    no_new_input: Boolean(raw.no_new_input),
    held_from: typeof raw.held_from === "string" ? raw.held_from : null,
    bucket_labels:
      raw.bucket_labels && typeof raw.bucket_labels === "object" && !Array.isArray(raw.bucket_labels)
        ? {
            Soft: String(raw.bucket_labels.Soft ?? ""),
            Neutral: String(raw.bucket_labels.Neutral ?? ""),
            Crowded: String(raw.bucket_labels.Crowded ?? ""),
          }
        : { Soft: "", Neutral: "", Crowded: "" },
    overall: {
      score: typeof overall.score === "number" ? overall.score : null,
      bucket: typeof overall.bucket === "string" ? overall.bucket : null,
    },
    sectors,
  };
}

/** Walk every key; return the first key outside the whitelist, or "". */
export function foreignKey(doc, path = "") {
  if (!doc || typeof doc !== "object" || Array.isArray(doc)) return "";
  let allowed;
  if (path === "") allowed = COMPOSITE_ROOT_KEYS;
  else if (path === "overall") allowed = COMPOSITE_OVERALL_KEYS;
  else if (path === "bucket_labels") allowed = ["Soft", "Neutral", "Crowded"];
  else if (path === "sectors") allowed = SECTOR_ORDER;
  else if (path.startsWith("sectors.")) allowed = COMPOSITE_SECTOR_KEYS;
  else return path;
  for (const key of Object.keys(doc)) {
    if (!allowed.includes(key)) return path ? `${path}.${key}` : key;
    const child = doc[key];
    if (child && typeof child === "object" && !Array.isArray(child)) {
      const next = path === "" ? key : path === "sectors" ? `sectors.${key}` : path.startsWith("sectors.") ? path : key;
      const hit = foreignKey(child, next);
      if (hit) return hit;
    }
  }
  return "";
}

/** Banned-name hit in the public document text, or "". */
export function compositeBannedHit(doc) {
  return publicBannedName(JSON.stringify(doc));
}

function main(argv) {
  const input = argv[2];
  if (!input) {
    console.error("Usage: node scripts/sanitize-desk-composite.mjs <raw.json>");
    process.exit(2);
  }
  const raw = JSON.parse(readFileSync(resolve(input), "utf8"));
  const doc = sanitizeDeskComposite(raw);
  const foreign = foreignKey(doc);
  if (foreign) throw new Error(`sanitized doc has non-whitelist key: ${foreign}`);
  const banned = compositeBannedHit(doc);
  if (banned) throw new Error(`sanitized doc names "${banned}"`);
  mkdirSync(dirname(OUT), { recursive: true });
  writeFileSync(OUT, `${JSON.stringify(doc, null, 2)}\n`);
  console.log(`wrote ${OUT}`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main(process.argv);
}
