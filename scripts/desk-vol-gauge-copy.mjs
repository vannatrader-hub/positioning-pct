#!/usr/bin/env node
/**
 * Copies the Desk Vol Gauge series (dates and values only) into
 * public/data/vault/vol-stress/series.json for the Live Market Health row.
 *
 *   node scripts/desk-vol-gauge-copy.mjs <series.json>
 *
 * Keeps the original dates and the marked gaps ({"value": null, "gap": true}).
 * Never fills a gap and never writes a formula, coefficient, or source link.
 * The older spot-vol-beta gauge closes are not touched.
 */

import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(root, "public/data/vault/vol-stress/series.json");

export function deskVolGauge(source) {
  if (!Array.isArray(source?.points) || !source.points.length) throw new Error("series has no points");
  const points = source.points.map((point) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(point.date ?? "")) throw new Error(`bad date ${point.date}`);
    const extra = Object.keys(point).filter((key) => !["date", "value", "gap"].includes(key));
    if (extra.length) throw new Error(`${point.date} has extra fields: ${extra.join(", ")}`);
    if (point.gap === true || point.value === null) {
      if (point.value !== null) throw new Error(`${point.date} is a gap with a value`);
      return { date: point.date, value: null, gap: true };
    }
    if (!Number.isFinite(point.value)) throw new Error(`${point.date} has no value`);
    return { date: point.date, value: point.value };
  });
  for (let i = 1; i < points.length; i += 1) if (points[i].date <= points[i - 1].date) throw new Error(`dates not ascending at ${points[i].date}`);
  const valued = points.filter((point) => point.value !== null);
  const doc = {
    sku: "desk-vol-gauge",
    title: "Desk Vol Gauge",
    label: "Desk estimate",
    cadence: "1d-close",
    signal: 2,
    first: points[0].date,
    last: valued.at(-1).date,
    points,
  };
  const body = JSON.stringify(doc);
  if (/beta|formula|coefficient|uv[_ ]?delta|https?:\/\/|family/i.test(body)) throw new Error("series carries a formula, coefficient, link, or family reference");
  return doc;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const from = process.argv[2];
  if (!from) {
    console.error("usage: node scripts/desk-vol-gauge-copy.mjs <series.json>");
    process.exit(1);
  }
  try {
    const doc = deskVolGauge(JSON.parse(readFileSync(from, "utf8")));
    writeFileSync(OUT, `${JSON.stringify(doc, null, 2)}\n`);
    console.log(`desk vol gauge · ${doc.points.length} sessions ${doc.first} → ${doc.last} · ${doc.points.filter((p) => p.gap).length} gap(s)`);
  } catch (error) {
    console.error(`desk-vol-gauge ${error.message}`);
    process.exit(1);
  }
}
