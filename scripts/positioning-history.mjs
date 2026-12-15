#!/usr/bin/env node
/**
 * Builds the Live positioning history from the Monday desk packs
 * (Apr 6 – Dec 7, 2026). Desk and bank labels only.
 *
 *   node scripts/positioning-history.mjs <desk-packs-dir>
 *
 * Keeps, per Monday: the Desk composite overall, the Desk sector bars, and each
 * section's cards as bank label, title, printed value, own as-of, and live/held.
 * Drops print ids, series ids, input ids, provenance, notes, and the pack's
 * labels line (which points at a private sources file). Never reads
 * admin/*.sources.json. Refuses to write if a banned name or a path remains.
 *
 * Vault-only prints stay out. A sector print is Vault-only when the Vault basis file
 * (public/data/vault/soft-crowded/prints.json) carries it and the public Desk sector
 * file (public/data/desk/sector-prints.json) does not. The history drops the card that
 * is that print, and when a printed value in any card text sits within the leak scan's
 * 48-character window of the matching sector name and equals that print's value, that
 * one value becomes a gap ("—"). No number is changed and none is added.
 */

import { readdirSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { bannedName, publicBannedName } from "./banned-names.mjs";
import { SECTORS } from "../src/readings.js";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(root, "public/data/desk/positioning-history.json");
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function dayLabel(iso) {
  if (/^\d{4}-\d{2}-\d{2}$/.test(iso)) {
    const [y, m, d] = iso.split("-").map(Number);
    return `${MONTHS[m - 1]} ${d}, ${y}`;
  }
  if (/^\d{4}-\d{2}$/.test(iso)) {
    const [y, m] = iso.split("-").map(Number);
    return `${MONTHS[m - 1]} ${y}`;
  }
  return iso ?? "";
}

const GAP = "—";
const CARD_BANKS = new Set(["JPM", "MS", "GS", "GS Prime", "BofA", "DB", "UBS", "UBS Prime", "Barclays", "Citi", "Nomura", "BTIG", "Citadel", "Desk"]);

function readJson(file) {
  return JSON.parse(readFileSync(join(root, file), "utf8"));
}

/** Sector prints the Vault carries that the public Desk sector file does not. */
export function vaultOnlyPrints() {
  const basis = readJson("public/data/vault/soft-crowded/prints.json");
  const published = new Set(readJson("public/data/desk/sector-prints.json").prints.map((print) => print.asOf));
  return basis.prints.filter((print) => !published.has(print.asOf));
}

const escape = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** One matcher per Vault-only sector value: same shape as the leak scan, with the value captured. */
export function vaultMatchers(prints = vaultOnlyPrints()) {
  const metaOf = Object.fromEntries(SECTORS.map((meta) => [meta.ticker, meta]));
  const matchers = [];
  for (const print of prints) {
    for (const [ticker, value] of Object.entries(print.sectors)) {
      const meta = metaOf[ticker];
      const names = [ticker, meta.short, meta.short.split(" ").at(-1)].map(escape).join("|");
      const decimal = `0?${escape(value.toFixed(2).slice(1))}(?!\\d)`;
      matchers.push({
        asOf: print.asOf,
        ticker,
        value,
        after: new RegExp(`\\b(?:${names})\\b[^\\n]{0,48}?(?<![\\d.])(${decimal})`, "d"),
        before: new RegExp(`(?<![\\d.])(${decimal})[^\\n]{0,48}?\\b(?:${names})\\b`, "d"),
      });
    }
  }
  return matchers;
}

/** Replaces each colliding printed value in one text with a gap. Returns the text and what it dropped. */
export function gapCollisions(input, matchers) {
  let value = input;
  const dropped = [];
  for (let guard = 0; guard < 200; guard += 1) {
    let hit = null;
    for (const matcher of matchers) {
      for (const key of ["after", "before"]) {
        const found = value.match(matcher[key]);
        if (found) {
          hit = { matcher, start: found.indices[1][0], end: found.indices[1][1] };
          break;
        }
      }
      if (hit) break;
    }
    if (!hit) return { text: value, dropped };
    dropped.push({ ticker: hit.matcher.ticker, vaultPrint: hit.matcher.asOf, value: value.slice(hit.start, hit.end) });
    /* A gap is a plain em dash: a minus sign directly before the dropped value goes with it. */
    const start = hit.start > 0 && /[-−]/.test(value[hit.start - 1]) ? hit.start - 1 : hit.start;
    value = `${value.slice(0, start)}${GAP}${value.slice(hit.end)}`;
  }
  throw new Error("too many collisions in one text");
}

const text = (value) => (value === null || value === undefined ? "" : String(value).trim());

/** The pack card that is a Vault-only sector print (the bank's sector monitor on a Vault-only date). */
function isVaultOnlyPrintCard(card, prints) {
  return /US Equity Sectors/i.test(card.title ?? "") && prints.some((print) => print.asOf === card.asOf);
}

export function historyWeek(pack, context = { matchers: [], prints: [], log: [] }) {
  const week = pack.weekMonday ?? pack.week;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(week ?? "")) throw new Error(`bad week ${week}`);
  const overall = pack.composite?.overall;
  const sectors = pack.sections?.find((section) => section.id === "sectors");
  return {
    week,
    weekLabel: dayLabel(week),
    composite: overall && Number.isFinite(overall.score) ? { score: overall.score, bucket: overall.bucket ?? "" } : null,
    sectors: (sectors?.bars ?? []).map((bar) => ({
      ticker: bar.ticker,
      short: bar.short,
      score: Number.isFinite(bar.points) ? bar.points / 100 : null,
      display: Number.isFinite(bar.points) ? (bar.points / 100).toFixed(2) : null,
      bucket: bar.bucket ?? null,
      banks: Array.isArray(bar.banks) ? bar.banks.filter((bank) => typeof bank === "string") : [],
      asOf: Array.isArray(bar.asOf) ? bar.asOf : [],
    })),
    sections: (pack.sections ?? []).map((section) => ({
      id: section.id,
      title: section.title,
      cards: (section.cards ?? [])
        .filter((card) => {
          if (isVaultOnlyPrintCard(card, context.prints)) {
            context.log.push({ week, kind: "card", bank: text(card.bank), title: text(card.title), asOf: text(card.asOf) });
            return false;
          }
          if (!CARD_BANKS.has(text(card.bank))) {
            context.log.push({ week, kind: "card-no-bank-label", bank: text(card.bank), title: text(card.title), asOf: text(card.asOf) });
            return false;
          }
          return true;
        })
        .map((card) => {
          const gapped = (field) => {
            const result = gapCollisions(text(card[field]), context.matchers);
            for (const drop of result.dropped) context.log.push({ week, kind: "value", bank: text(card.bank), title: text(card.title), ...drop });
            return result.text;
          };
          return {
            bank: text(card.bank),
            title: gapped("title"),
            display: gapped("display"),
            asOf: text(card.asOf),
            state: card.state === "held" ? "held" : "live",
          };
        }),
    })),
  };
}

export function buildHistory(packs, log = []) {
  const prints = vaultOnlyPrints();
  const context = { prints, matchers: vaultMatchers(prints), log };
  const weeks = packs.map((pack) => historyWeek(pack, context)).sort((a, b) => a.week.localeCompare(b.week));
  for (let i = 1; i < weeks.length; i += 1) if (weeks[i].week <= weeks[i - 1].week) throw new Error(`duplicate week ${weeks[i].week}`);
  return {
    sku: "positioning-history",
    title: "Positioning history",
    labels: "Desk and bank labels only.",
    first: weeks[0].week,
    last: weeks.at(-1).week,
    count: weeks.length,
    weeks,
  };
}

export function historyProblem(doc) {
  const body = JSON.stringify(doc);
  const banned = bannedName(body) || publicBannedName(body);
  if (banned) return `banned name ${banned}`;
  if (/flow[-_ ]?show/i.test(body)) return "names the private show";
  if (/admin\/|\.sources\.json|provenance|\/workspace|\/home\/|printId|backlog-|\.pdf|\.json\b/i.test(body)) return "carries provenance, an id, or a path";
  return "";
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const dir = process.argv[2];
  if (!dir) {
    console.error("usage: node scripts/positioning-history.mjs <desk-packs-dir>");
    process.exit(1);
  }
  try {
    const files = readdirSync(resolve(dir)).filter((name) => /^\d{4}-\d{2}-\d{2}\.json$/.test(name)).sort();
    const packs = files.map((name) => JSON.parse(readFileSync(join(resolve(dir), name), "utf8")));
    const log = [];
    const doc = buildHistory(packs, log);
    const problem = historyProblem(doc);
    if (problem) throw new Error(problem);
    mkdirSync(dirname(OUT), { recursive: true });
    writeFileSync(OUT, `${JSON.stringify(doc, null, 1)}\n`);
    console.log(`positioning history · ${doc.count} weeks ${doc.first} → ${doc.last}`);
    for (const entry of log) console.log(`stripped ${JSON.stringify(entry)}`);
  } catch (error) {
    console.error(`positioning-history ${error.message}`);
    process.exit(1);
  }
}
