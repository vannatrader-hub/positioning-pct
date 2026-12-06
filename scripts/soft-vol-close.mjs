#!/usr/bin/env node
/**
 * Appends Soft Vol cash closes and rewrites latest.json.
 *
 * Manual (one session):
 *   npm run soft-vol:close -- --date 2026-11-03 --vix 19.00 --spx 6700.00,6701.00,... (21 closes)
 *
 * Fetch (append every missing session through the latest official close):
 *   npm run soft-vol:close -- --fetch
 *   npm run soft-vol:close -- --fetch --date 2026-11-03
 *   npm run soft-vol:close -- --fetch --date 2026-11-03 --replace-last
 *
 * Formula: Soft Vol = VIX close − HV20(SPX), rounded to 0.1.
 * HV20: 21 SPX closes, oldest first, last close is the session.
 *       20 log returns → sample standard deviation (n−1) → × √252 × 100,
 *       rounded to 0.01, then subtracted from the VIX close.
 * Bucket: Soft Vol ≤ −0.4 · Fair between · Stretched ≥ +0.4.
 *
 * Official cash close only. Equity cash close is 4:00 PM ET (3:00 PM CT).
 * The VIX close follows, about 4:15 PM ET (3:15 PM CT). A pass around 3:30 CT
 * can still be ahead of those official prints. If this script runs before the
 * official VIX close and SPX close are out, run it again after they print:
 *
 *   npm run soft-vol:close -- --date <same session> --vix <official> --spx <21 closes> --replace-last
 *
 * or with fetch:
 *
 *   npm run soft-vol:close -- --fetch --date <same session> --replace-last
 *
 * and re-commit. --replace-last rewrites only the last session, and only when
 * --date is that session. A date before the last session is refused.
 *
 * This series does not read underlying-vol change or the Vol Stress close.
 * Vol Stress stays on scripts/svb-close.mjs.
 *
 * --fetch pulls official VIX and SPX daily closes (public VIXCLS / SP500
 * first, then ^VIX / ^GSPC). Do not invent a session.
 *
 * --vix          VIX close for the session (manual mode)
 * --spx          21 SPX closes, comma-separated, oldest first (manual mode)
 * --fetch        load official VIX and SPX closes and append missing sessions
 * --recorded-at  ISO time with offset; defaults to now in Central time
 * --replace-last rewrite the last point when --date is that session
 * --dir          data folder; defaults to public/data/vault/soft-vol
 * --dry-run      print the point(s) and latest.json without writing
 */

import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { buildSoftVolClose, latestFrom } from "../src/soft-vol.js";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const UA = { "user-agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36" };

function parseArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i += 1) {
    const key = argv[i];
    if (!key.startsWith("--")) throw new Error(`unexpected argument ${key}`);
    const name = key.slice(2);
    if (name === "dry-run" || name === "help" || name === "replace-last" || name === "fetch") {
      args[name] = true;
      continue;
    }
    const value = argv[i + 1];
    if (value === undefined || value.startsWith("--")) throw new Error(`${key} needs a value`);
    args[name] = value;
    i += 1;
  }
  return args;
}

function centralNow(date = new Date()) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", {
      timeZone: "America/Chicago",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hourCycle: "h23",
      timeZoneName: "longOffset",
    })
      .formatToParts(date)
      .map((part) => [part.type, part.value]),
  );
  const offset = parts.timeZoneName.replace("GMT", "") || "+00:00";
  return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}:${parts.second}${offset}`;
}

function spxCloses(value) {
  if (value === undefined) throw new Error("--spx needs 21 closes, comma-separated, oldest first");
  const closes = value.split(",").map((part) => Number(part.trim()));
  if (closes.length !== 21 || closes.some((close) => !Number.isFinite(close))) {
    throw new Error("--spx needs 21 numeric SPX closes, oldest first");
  }
  return closes;
}

async function sleep(ms) {
  await new Promise((done) => setTimeout(done, ms));
}

async function fredCloses(id) {
  const url = `https://fred.stlouisfed.org/graph/fredgraph.csv?id=${id}`;
  let last;
  for (let attempt = 0; attempt < 4; attempt += 1) {
    try {
      /* No browser User-Agent: FRED stalls or returns empty for some UA strings. */
      const res = await fetch(url, { signal: AbortSignal.timeout(30000) });
      if (!res.ok) throw new Error(`${id} ${res.status}`);
      const rows = (await res.text()).trim().split("\n").slice(1);
      const map = new Map(
        rows
          .map((line) => line.split(","))
          .filter(([, value]) => value && value !== ".")
          .map(([date, value]) => [date, Number(value)]),
      );
      if (map.size < 30) throw new Error(`${id} returned only ${map.size} sessions`);
      return map;
    } catch (error) {
      last = error;
      if (attempt === 3) break;
      await sleep(4000 * 2 ** attempt);
    }
  }
  throw last;
}

async function yahooCloses(symbol) {
  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?range=2y&interval=1d`;
  let last;
  for (let attempt = 0; attempt < 4; attempt += 1) {
    try {
      const res = await fetch(url, { headers: UA, signal: AbortSignal.timeout(30000) });
      if (res.status === 429 || res.status >= 500) {
        last = new Error(`${symbol} ${res.status}`);
        await sleep(400 * 2 ** attempt);
        continue;
      }
      if (!res.ok) throw new Error(`${symbol} ${res.status}`);
      const result = (await res.json()).chart?.result?.[0];
      if (!result) throw new Error(`${symbol} returned no chart`);
      const closes = result.indicators?.quote?.[0]?.close ?? [];
      const out = new Map();
      for (let i = 0; i < result.timestamp.length; i += 1) {
        const close = closes[i];
        if (!Number.isFinite(close)) continue;
        const day = new Date((result.timestamp[i] + result.meta.gmtoffset) * 1000).toISOString().slice(0, 10);
        out.set(day, Number(close));
      }
      if (out.size < 30) throw new Error(`${symbol} returned only ${out.size} sessions`);
      return out;
    } catch (error) {
      last = error;
      if (attempt === 3) break;
      await sleep(400 * 2 ** attempt);
    }
  }
  throw last;
}

async function loadOfficialCloses() {
  try {
    const [vix, spx] = await Promise.all([fredCloses("VIXCLS"), fredCloses("SP500")]);
    if (vix.size < 30 || spx.size < 30) throw new Error("public closes too short");
    return { vix, spx, source: "fred" };
  } catch (fredError) {
    try {
      const [vix, spx] = await Promise.all([yahooCloses("^VIX"), yahooCloses("^GSPC")]);
      return { vix, spx, source: "yahoo" };
    } catch (yahooError) {
      throw new Error(`official closes unavailable (${fredError.message}; fallback ${yahooError.message})`);
    }
  }
}

function windowCloses(spxByDate, date) {
  const dates = [...spxByDate.keys()].filter((day) => day <= date).sort();
  if (dates.at(-1) !== date) throw new Error(`no SPX close on ${date}`);
  if (dates.length < 21) throw new Error(`need 21 SPX closes through ${date}, have ${dates.length}`);
  return dates.slice(-21).map((day) => spxByDate.get(day));
}

function sessionsToWrite(spxByDate, vixByDate, lastDate, { date, replaceLast }) {
  const spxDates = [...spxByDate.keys()].sort();
  if (replaceLast) {
    if (!date) throw new Error("--replace-last needs --date");
    if (date !== lastDate) throw new Error(`--replace-last only rewrites the last session ${lastDate}`);
    if (!spxByDate.has(date) || !vixByDate.has(date)) throw new Error(`official closes missing for ${date}`);
    return [date];
  }
  if (date) {
    if (date < lastDate) throw new Error(`${date} is before the last close ${lastDate}`);
    if (date === lastDate) throw new Error(`${date} is not after the last close ${lastDate}`);
    if (!spxByDate.has(date) || !vixByDate.has(date)) throw new Error(`official closes missing for ${date}`);
    return spxDates.filter((day) => day > lastDate && day <= date && vixByDate.has(day));
  }
  return spxDates.filter((day) => day > lastDate && vixByDate.has(day));
}

function applyPoint(series, point, recordedAt, { dryRun }) {
  const nextLatest = latestFrom(point, recordedAt);
  const replaced = series.points.at(-1)?.date === point.date;
  if (dryRun) return { point, latest: nextLatest, replaced };
  if (replaced) series.points[series.points.length - 1] = point;
  else series.points.push(point);
  return { point, latest: nextLatest, replaced };
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help) {
    console.log(readFileSync(fileURLToPath(import.meta.url), "utf8").split("*/")[0]);
    return;
  }

  const dir = args.dir ? resolve(args.dir) : join(root, "public/data/vault/soft-vol");
  const seriesPath = join(dir, "series.json");
  const latestPath = join(dir, "latest.json");
  const series = JSON.parse(readFileSync(seriesPath, "utf8"));
  const recordedAt = args["recorded-at"] ?? centralNow();
  const replaceLast = Boolean(args["replace-last"]);

  if (args.fetch) {
    if (args.vix !== undefined || args.spx !== undefined) {
      throw new Error("--fetch does not take --vix or --spx");
    }
    const { vix, spx, source } = await loadOfficialCloses();
    const lastDate = series.points.at(-1)?.date;
    if (!lastDate) throw new Error("series.json has no points to extend");
    const dates = sessionsToWrite(spx, vix, lastDate, { date: args.date, replaceLast });
    if (!dates.length) {
      console.log(`soft-vol:close fetch (${source}): already through ${lastDate}`);
      return;
    }
    const results = [];
    for (const date of dates) {
      const point = buildSoftVolClose(series.points.at(-1), {
        date,
        vix: vix.get(date),
        spxCloses: windowCloses(spx, date),
        recordedAt,
        replaceLast: replaceLast && date === lastDate,
      });
      const result = applyPoint(series, point, recordedAt, { dryRun: Boolean(args["dry-run"]) });
      results.push(result);
    }
    if (args["dry-run"]) {
      console.log(JSON.stringify({ source, results }, null, 2));
      return;
    }
    const latest = results.at(-1).latest;
    writeFileSync(seriesPath, `${JSON.stringify(series, null, 2)}\n`);
    writeFileSync(latestPath, `${JSON.stringify(latest, null, 2)}\n`);
    for (const { point, replaced } of results) {
      console.log(`${replaced ? "replaced" : "appended"} ${point.date} close: Soft Vol ${point.softVol >= 0 ? "+" : ""}${point.softVol.toFixed(1)} ${point.bucket}`);
    }
    console.log(`soft-vol:close fetch (${source}): ${results[0].point.date} → ${results.at(-1).point.date} (${results.length} session${results.length === 1 ? "" : "s"})`);
    return;
  }

  if (args.vix === undefined) throw new Error("--vix is required: the VIX close for the session (or pass --fetch)");
  const vix = Number(args.vix);
  if (!Number.isFinite(vix)) throw new Error(`--vix ${args.vix} is not a number`);
  if (!args.date) throw new Error("--date is required in manual mode");
  const point = buildSoftVolClose(series.points.at(-1), {
    date: args.date,
    vix,
    spxCloses: spxCloses(args.spx),
    recordedAt,
    replaceLast,
  });
  const result = applyPoint(series, point, recordedAt, { dryRun: Boolean(args["dry-run"]) });
  if (args["dry-run"]) {
    console.log(JSON.stringify(result, null, 2));
    return;
  }
  writeFileSync(seriesPath, `${JSON.stringify(series, null, 2)}\n`);
  writeFileSync(latestPath, `${JSON.stringify(result.latest, null, 2)}\n`);
  console.log(`${result.replaced ? "replaced" : "appended"} ${point.date} close: Soft Vol ${point.softVol >= 0 ? "+" : ""}${point.softVol.toFixed(1)} ${point.bucket}`);
}

try {
  await main();
} catch (error) {
  console.error(`soft-vol:close ${error.message}`);
  process.exit(1);
}
