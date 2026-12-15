/**
 * New Today pill: only rows whose own publishedAt falls on today's desk day
 * carry it. The pill reads the stored date; nothing is backfilled or guessed.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

export async function run({ assert, root }) {
  const win = await import(pathToFileURL(join(root, "src/new-today-window.js")).href);
  const { landingRows } = await import(pathToFileURL(join(root, "src/landing-week.js")).href);
  const { isNewToday, NEW_TODAY_PILL } = win;
  assert(NEW_TODAY_PILL === "New Today", "pill copy is New Today");
  assert(isNewToday("2026-12-14T09:30:00-06:00", "2026-12-14"), "a row published this desk day is new");
  assert(!isNewToday("2026-12-11T16:00:00-06:00", "2026-12-14"), "a Friday row is not new on Monday");
  assert(!isNewToday("", "2026-12-14") && !isNewToday(undefined, "2026-12-14") && !isNewToday("not a date", "2026-12-14"), "a missing or unreadable date is never new");

  const feed = JSON.parse(readFileSync(join(root, "public/data/new-today.json"), "utf8"));
  const items = feed.items ?? [];
  const newest = items.filter((item) => item.publishedAt).map((item) => win.deskDay(item.publishedAt)).filter(Boolean).sort().at(-1);
  if (newest) {
    const onDay = landingRows(items, 50, newest);
    assert(onDay.some((row) => row.isNew) && onDay.every((row) => row.isNew === (row.day === newest)), "landing rows flag only the rows dated that desk day");
    const later = landingRows(items, 50, win.nextDeskDay(newest));
    assert(later.every((row) => !row.isNew), "the next desk day drops the pill");
  }
  for (const [file, needle] of [["src/new-today.js", "isNewToday(item.publishedAt"], ["src/landing.js", "row.isNew"]]) {
    assert(readFileSync(join(root, file), "utf8").includes(needle), `${file} draws the pill from the row's own date`);
  }
}
