/**
 * New Today stays current: the newest public New Today row (feed rows merged with
 * the rows built from the committed desk data files) carries the newest as-of date
 * across those wired files. Also checks the page and Home strip load the wired rows,
 * and that the New Today pill follows each row's own date.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

export async function run({ assert, root }) {
  const desk = await import(pathToFileURL(join(root, "src/new-today-desk.js")).href);
  const win = await import(pathToFileURL(join(root, "src/new-today-window.js")).href);
  const { landingRows } = await import(pathToFileURL(join(root, "src/landing-week.js")).href);
  const read = (path) => JSON.parse(readFileSync(join(root, path), "utf8"));
  const docs = {};
  for (const [key, path] of Object.entries(desk.DESK_FEEDS)) {
    try {
      docs[key] = read("public/data/" + path);
    } catch {
      docs[key] = null;
    }
  }
  const deskRows = desk.deskDataRows(docs);
  const feed = read("public/data/new-today.json");
  const merged = desk.mergeDeskRows(feed.items ?? [], deskRows);

  /* Max as-of across the wired files, read straight from each file. */
  const day = (value) => (typeof value === "string" && /^\d{4}-\d{2}-\d{2}/.test(value) ? value.slice(0, 10) : null);
  const softSession = day(docs.softVol?.session);
  const bankDays = [docs.bankExtra, docs.bankGsBoa, docs.bankJpm]
    .flatMap((doc) => doc?.prints ?? [])
    .filter((print) => (print.asOfPrecision === "day" || print.asOfPrecision === "published") && print.status !== "UNREADABLE")
    .map((print) => day(print.asOf));
  const candidates = [
    day(docs.composite?.date),
    day(docs.brief?.asOf),
    softSession,
    day(docs.breadth?.asOf),
    ...(docs.breadth?.charts ?? []).map((chart) => day(chart.asOf)),
    day(docs.nysi?.bars?.at(-1)?.t),
    day(docs.nasi?.bars?.at(-1)?.t),
    day(docs.credit?.asOf),
    day(docs.credit?.series?.t?.at(-1)),
    day((docs.deskVol?.points ?? []).filter((point) => point.value !== null && point.gap !== true).at(-1)?.date),
    day(docs.mag7?.dates?.at(-1)),
    day(docs.history?.last),
    ...Object.values(docs.composite?.sectors ?? {}).map((sector) => day(sector?.as_of)),
    ...(docs.sectorPrints?.prints ?? []).map((print) => day(print.asOf)),
    ...(docs.crossAsset?.prints ?? []).map((print) => day(print.asOf)),
    ...bankDays,
    ...(feed.items ?? []).map((item) => win.deskDay(item.publishedAt)),
  ].filter(Boolean);
  const maxAsOf = candidates.sort().at(-1);
  const newest = desk.newestRowDay(merged);
  assert(maxAsOf && newest === maxAsOf, "New Today's newest row " + newest + " equals the max as-of across the wired files " + maxAsOf);

  for (const item of deskRows) {
    assert(item.asOf === win.deskDay(item.publishedAt), item.id + " is dated by its own as-of " + item.asOf);
    assert(["Desk", "GS", "BoA", "JPM", "Deutsche Bank", "Citadel", "MS", "Citi", "UBS", "Barclays", "BNP", "Nomura"].includes(item.sourceLabel), item.id + " label " + item.sourceLabel + " is Desk or a bank");
    assert(item.section !== "options-flow", item.id + " stays off Options Flow");
  }
  const sorted = merged.map((item) => Date.parse(item.publishedAt));
  assert(sorted.every((value, i) => i === 0 || sorted[i - 1] >= value), "merged New Today rows sort newest first");
  for (const item of feed.items ?? []) assert(merged.some((row) => row.id === item.id), "feed row " + item.id + " stays in the merged list");

  const strip = landingRows(merged);
  assert(strip.length === 1 && strip[0].day === maxAsOf, "the Home strip shows the newest row, dated " + maxAsOf + ", got " + JSON.stringify(strip));
  const today = win.deskDay();
  assert(strip[0].isNew === (strip[0].day === today), "the Home strip pill follows the row's own date");
  assert(merged.every((item) => win.isNewToday(item.publishedAt, today) === (win.deskDay(item.publishedAt) === today)), "the pill marks only rows dated today CT");

  for (const [file, needle] of [["src/new-today.js", "mergeDeskRows(items, deskRows)"], ["src/landing.js", "mergeDeskRows(feed?.items ?? [], deskRows)"], ["src/new-today-chip.js", "mergeDeskRows(feedItems, deskRows)"]]) {
    assert(readFileSync(join(root, file), "utf8").includes(needle), file + " lists the wired desk rows");
  }

  const soft = deskRows.find((item) => item.id === "desk-data-soft-vol");
  assert(soft && docs.softVol && soft.asOf === docs.softVol.session, "Soft Vol is dated by its session close " + docs.softVol?.session + ", got " + soft?.asOf);
  assert(soft.title.includes(String(Math.abs(docs.softVol.softVol))), "Soft Vol row keeps the value in the committed file");
  const deutsche = deskRows.find((item) => item.id === "desk-data-bank-deutsche-bank");
  assert(deutsche && deutsche.sourceLabel === "Deutsche Bank" && win.shownSource(deutsche.sourceLabel) === "Deutsche Bank", "the Deutsche Bank print shows Deutsche Bank");
}
