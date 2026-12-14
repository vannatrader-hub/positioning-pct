#!/usr/bin/env node
/**
 * Publishes the Desk Writer's Live copy as public/data/desk/brief.json.
 *
 *   node scripts/desk-brief-live.mjs <desk-writer latest.json>
 *
 * Only the `live` block ships: headline, lede, what changed, and the report,
 * with the original as-of dates. The admin copy, the metrics block, source
 * file paths, revision notes, and git refs are never copied. A sentence that
 * quotes a Vault-only sector print (a basis print that is not on the public
 * desk) is dropped, since the brief renders on public pages. Refuses to write
 * when the copy names a banned source or looks like a path.
 */

import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { bannedName, publicBannedName } from "./banned-names.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const out = join(root, "public/data/desk/brief.json");
const ISO = /^\d{4}-\d{2}-\d{2}$/;

/**
 * "2026-12-04 (origin/main …)" → "2026-12-04"; "generated 2026-12-08 02:41 CT (…)" → "2026-12-08".
 * The first ISO date in the text, or null when there is none. Never inferred from other words.
 */
function dateOnly(value) {
  const match = typeof value === "string" ? value.match(/(?<!\d)(\d{4}-\d{2}-\d{2})(?!\d)/) : null;
  return match ? match[1] : null;
}

const COMPOSITE_KEYS = ["deskCompositeLive", "deskCompositeFinal"];

/** The writer's own as-of for the live composite: deskCompositeLive (older editions) or deskCompositeFinal (current). */
export function compositeAsOf(dataAsOf = {}) {
  for (const key of COMPOSITE_KEYS) {
    const date = dateOnly(dataAsOf?.[key]);
    if (date) return { key, date };
  }
  return null;
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** Basis prints that are Vault-only: on the pack, not on the public desk sector file. */
export function vaultOnlyPrints(rootDir = root) {
  const basis = JSON.parse(readFileSync(join(rootDir, "public/data/vault/soft-crowded/prints.json"), "utf8")).prints;
  const publicDates = new Set(JSON.parse(readFileSync(join(rootDir, "public/data/desk/sector-prints.json"), "utf8")).prints.map((print) => print.asOf));
  return basis
    .filter((print) => !publicDates.has(print.asOf))
    .map((print) => {
      const [, month, day] = print.asOf.split("-").map(Number);
      return { label: `${MONTHS[month - 1]} ${day}`, values: Object.values(print.sectors).map((value) => value.toFixed(2)) };
    });
}

/** Drop sentences that name a Vault-only print date together with one of its values. */
export function publicSentences(paragraph, prints) {
  const sentences = paragraph.split(/(?<=[.!?])\s+/).filter(Boolean);
  const isDropped = (sentence) => prints.some((print) => new RegExp(`\\b${print.label}\\b`).test(sentence) && print.values.some((value) => new RegExp(`(?<![\\d.])0?${value.slice(1).replace(".", "\\.")}(?!\\d)`).test(sentence)));
  const kept = sentences.filter((sentence) => !isDropped(sentence));
  return { text: kept.join(" ").trim(), dropped: sentences.length - kept.length, droppedSentences: sentences.filter(isDropped) };
}

export function liveBrief(source, prints = []) {
  const live = source?.live;
  if (!live?.headline || !live?.lede) throw new Error("desk writer file has no live headline and lede");
  const composite = compositeAsOf(source.dataAsOf);
  if (!composite) throw new Error(`desk writer file has no dated live composite (looked for ${COMPOSITE_KEYS.join(", ")})`);
  const asOf = composite.date;
  const inputs = {};
  for (const [key, from] of [
    ["composite", composite.key],
    ["credit", "creditCSR"],
    ["softVol", "softVol"],
    ["breadth", "breadth"],
  ]) {
    const date = dateOnly(source.dataAsOf?.[from]);
    if (date) inputs[key] = date;
  }
  let dropped = 0;
  const droppedSentences = [];
  const text = (value, where) => {
    const out = publicSentences(String(value).trim(), prints);
    dropped += out.dropped;
    for (const sentence of out.droppedSentences) droppedSentences.push(`${where}: ${sentence}`);
    return out.text;
  };
  const brief = {
    sku: "desk-brief",
    house: "Desk",
    title: text(live.headline, "title"),
    asOf,
    publishedAt: source.generatedAt,
    inputsAsOf: inputs,
    lede: text(live.lede, "lede"),
    whatChanged: (live.whatChanged ?? []).map((value, index) => text(value, `whatChanged[${index}]`)).filter(Boolean),
    report: (live.report ?? []).map((value, index) => text(value, `report[${index}]`)).filter(Boolean),
  };
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}[+-]\d{2}:\d{2}$/.test(brief.publishedAt ?? "")) throw new Error("generatedAt must carry a UTC offset");
  const body = JSON.stringify(brief);
  const hit = bannedName(body) || publicBannedName(body);
  if (hit) throw new Error(`live copy names a banned source "${hit}"`);
  if (/\/workspace|\/home\/|origin\/main|\.json\b|https?:\/\//i.test(body)) throw new Error("live copy carries a path, a git ref, or a URL");
  if (!ISO.test(brief.asOf)) throw new Error("asOf must be YYYY-MM-DD");
  Object.defineProperty(brief, "dropped", { value: dropped, enumerable: false });
  Object.defineProperty(brief, "droppedSentences", { value: droppedSentences, enumerable: false });
  return brief;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const from = process.argv[2];
  if (!from) {
    console.error("usage: node scripts/desk-brief-live.mjs <desk-writer latest.json>");
    process.exit(1);
  }
  try {
    const brief = liveBrief(JSON.parse(readFileSync(from, "utf8")), vaultOnlyPrints());
    writeFileSync(out, `${JSON.stringify(brief, null, 2)}\n`);
    console.log(`desk brief · as of ${brief.asOf} · ${brief.whatChanged.length} changes · ${brief.report.length} report paragraphs · ${brief.dropped} Vault-only sentence(s) left out`);
    for (const sentence of brief.droppedSentences) console.log(`  dropped ${sentence}`);
  } catch (error) {
    console.error(`desk-brief ${error.message}`);
    process.exit(1);
  }
}
