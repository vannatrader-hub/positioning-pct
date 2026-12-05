/**
 * Whole-card guards for bank print cards, shared by the desk checks.
 *
 *   untracedFigures   every figure a card displays (headline, text rows, table
 *                     cells, scale pins and marks, pairs, monitor rows) is one
 *                     of its signed cells, or a change column cell backed by a
 *                     filed change
 *   freeText          every other string on the card: titles, subs, labels,
 *                     notes, captions, columns, units
 *   heldHits          held prints (signed, but no as-of printed) by name or value
 *   inventedChange    week-window change wording
 *
 * Not a check module itself (no `check-` prefix); check-desk-jpm runs it on
 * every card in src/bank-reads-*.js and on the New Today data.
 */

/* Signed but held: the chart prints no as-of date, so none of these ship. */
export const HELD = [
  { id: "db-consolidated-equity", names: [/consolidated equity/i], values: ["13%"] },
  { id: "ubs-composite-beta", names: [/\bUBS\b/, /composite beta/i], values: [] },
  { id: "gs-risk-sentiment", names: [/\b(?:GS|Goldman Sachs)\s+bull\s*\/\s*bear/i, /bull\s*\/\s*bear market indicator/i, /\bGSBLBR\b/], values: ["68%"] },
  { id: "boa-bull-bear", names: [/bull\s*(&|and)\s*bear/i], values: ["7.2", "7.1", "6.5"] },
];

const escape = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const valuePattern = (value) => new RegExp(`(?<![\\w.])${escape(value).replace("%", "\\s*%")}(?![\\d])`);
const HELD_VALUES = HELD.flatMap((held) => held.values.map((value) => ({ id: held.id, value, pattern: valuePattern(value) })));

const INVENTED_CHANGE = [
  /week[\s-]*over[\s-]*week/i,
  /\bWoW\b/,
  /\bw\/w\b/i,
  /\b\d+\s*wks?\s+ago\b|\bweeks?\s+ago\b/i,
  /\b(?:last|prior|previous)\s+week\b/i,
  /[+−-]\s?\d+(?:\.\d+)?\s*(?:pts?|points?|bps?)\b/i,
];

/** Free text with no sign-off behind it never names a held print or carries a held value. */
export function heldHits(text) {
  const hits = [];
  for (const held of HELD) for (const name of held.names) if (name.test(text)) hits.push(`${held.id} (${name})`);
  for (const { id, value, pattern } of HELD_VALUES) if (pattern.test(text)) hits.push(`${id} value ${value}`);
  return hits;
}

/** A sentence that names a held print and carries its held value (New Today copy is not a card). */
export function heldInSentence(text) {
  const hits = [];
  for (const sentence of String(text).split(/(?<=[.!?;])\s+|\n+/)) {
    for (const held of HELD) {
      if (!held.names.some((name) => name.test(sentence))) continue;
      for (const value of held.values) if (valuePattern(value).test(sentence)) hits.push(`${held.id} ${value}: "${sentence.trim()}"`);
    }
  }
  return hits;
}

export function inventedChange(text) {
  return INVENTED_CHANGE.filter((pattern) => pattern.test(text)).map(String);
}

const same = (a, b) => a.printId === b.printId && a.key === b.key && (a.row ?? null) === (b.row ?? null) && a.text === b.text && Boolean(a.approx) === Boolean(b.approx);
const isCell = (value) => value && typeof value === "object" && typeof value.printId === "string" && typeof value.key === "string";

/** A displayed figure that is not one of the card's signed cells. Blank figures pass. */
function traced(read, figure) {
  if (figure.blank && figure.text === "") return true;
  if (isCell(figure)) return read.cells.some((shown) => same(shown, figure));
  if (figure.derived === "change") return (read.changes ?? []).some((change) => change.kind === "between" && (change.row ?? null) === (figure.row ?? null)) && figure.text !== "";
  return false;
}

function figures(read) {
  const out = [];
  const add = (where, figure) => out.push({ where, figure });
  for (const [index, rows] of [read.rows, ...(read.moreRows ?? [])].filter(Boolean).entries()) {
    const at = `rows[${index}] ${rows.kind}`;
    if (rows.kind === "scale") {
      if (rows.pin) add(`${at} pin`, rows.pin);
      for (const mark of rows.marks ?? []) add(`${at} mark ${mark.label}`, mark);
    } else if (rows.kind === "table") {
      for (const item of rows.items) for (const [column, figure] of item.cells.entries()) add(`${at} ${item.label} / ${rows.columns[column + 1]}`, figure);
    } else if (rows.kind === "pairs") {
      for (const item of rows.items) for (const bar of item.bars) add(`${at} ${item.label}`, bar);
    } else {
      for (const item of rows.items) add(`${at} ${item.label}`, item);
    }
  }
  return out;
}

/** The headline is a signed cell, or a signed cell split into its number and the start of the card's unit ("3.6" + "% of AUM"). */
const headlineCell = (read) =>
  read.cells.find((shown) => !shown.blank && shown.text !== "" && Boolean(shown.approx) === Boolean(read.approx) && (shown.text === read.value || (shown.text.startsWith(read.value) && String(read.unit ?? "").startsWith(shown.text.slice(read.value.length)))));

/** Every displayed figure that does not trace back to a signed value. */
export function untracedFigures(read) {
  const bad = figures(read).filter(({ figure }) => !traced(read, figure)).map(({ where, figure }) => `${where} "${figure.text}"`);
  if (read.value && !headlineCell(read)) bad.push(`headline "${read.value}"`);
  for (const asset of read.assets ?? []) {
    if (!read.cells.some((shown) => shown.row === asset.id && shown.text === asset.display)) bad.push(`monitor ${asset.label} "${asset.display}"`);
  }
  return bad;
}

const CODE_KEYS = new Set(["id", "after", "section", "house", "printId", "printIds", "key", "row", "status", "tone", "kind", "derived", "from", "to", "extreme"]);

/**
 * Every string on the card that is not a traced figure: what a planted label,
 * note, or caption would be. A filed change's label stays out: the bank-prints
 * check holds it to both dates or bank-stated.
 */
export function freeText(read) {
  const out = [];
  const tracedFigures = new Set(figures(read).filter(({ figure }) => traced(read, figure)).map(({ figure }) => figure));
  const walk = (value, key) => {
    if (typeof value === "string") {
      if (!CODE_KEYS.has(key)) out.push(value);
      return;
    }
    if (!value || typeof value !== "object") return;
    if (Array.isArray(value)) return value.forEach((item) => walk(item, key));
    for (const [name, inner] of Object.entries(value)) {
      if (name === "text" && (tracedFigures.has(value) || (isCell(value) && read.cells.includes(value)))) continue;
      if (name === "display" && read.assets?.includes(value)) continue;
      if (name === "cells" && value === read) continue;
      if (name === "changes" && value === read) continue;
      if (name === "change" && value === read && (read.changes ?? []).length > 0) continue;
      if (name === "value" && value === read && headlineCell(read)) continue;
      walk(inner, name);
    }
  };
  walk(read, "");
  return out;
}

/** All problems on one card, as messages. */
export function cardProblems(read) {
  const problems = untracedFigures(read).map((where) => `${read.id} shows ${where}, which traces to no signed value`);
  const text = freeText(read).join("\n");
  for (const hit of heldHits(text)) problems.push(`${read.id} free text carries held ${hit}`);
  for (const hit of inventedChange(text)) problems.push(`${read.id} free text reads as a week-window change (${hit})`);
  return problems;
}
