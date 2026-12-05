/**
 * The public New Today feed carries no options-flow, Spotlight or portfolio
 * row: not in public/data/new-today.json, and not in a built dist copy.
 * The page hiding a row is not enough, because the JSON is world-readable.
 *
 *   node scripts/checks/check-new-today-paid.mjs [dir...]   scan <dir>/data/new-today.json (default: public, dist)
 */
import { existsSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const SECTION = /options-flow|spotlight|portfolio/i;
const HREF = /(?:^|\/)(?:options-flow|spotlights?|portfolio)(?:[/#?]|$)/i;
const TEXT = /\bspotlights?\b|\bportfolio\b|\$\$/i;

/** Ids of rows that are options-flow, Spotlight or portfolio content. */
export function paidRows(feed) {
  const items = Array.isArray(feed?.items) ? feed.items : [];
  return items
    .filter((item) => SECTION.test(String(item?.section ?? "")) || HREF.test(String(item?.href ?? "")) || TEXT.test(`${item?.id ?? ""} ${item?.title ?? ""}`))
    .map((item) => String(item?.id ?? "(no id)"));
}

function feedPaths(root, dirs) {
  return dirs.map((dir) => join(resolve(root, dir), "data/new-today.json")).filter((path) => existsSync(path));
}

export function run({ assert, root }) {
  const clean = { id: "2026-11-16-research-chart-pack", section: "research", title: "Nov 12 weekly bank chart pack", href: "positioning/charts/" };
  const planted = [
    { id: "2026-12-02-teva-spotlight", section: "options-flow", title: "TEVA Spotlight: long calls", href: "options-flow/" },
    { id: "2026-12-04-desk-recap", section: "options-flow", title: "Desk market wrap 12/4", href: "options-flow/" },
    { id: "2026-12-04-a", section: "spotlights", title: "A", href: "new-today/" },
    { id: "2026-12-04-b", section: "portfolio", title: "B", href: "new-today/" },
    { id: "2026-12-04-c", section: "research", title: "C", href: "options-flow/spotlights/#C" },
    { id: "2026-12-04-d", section: "positioning", title: "D", href: "vault/portfolio/" },
    { id: "2026-12-04-e", section: "research", title: "DPZ ($$): calls bought", href: "new-today/" },
  ];
  assert(paidRows({ items: [clean] }).length === 0, "the paid-row scan passes a research row");
  assert(JSON.stringify(paidRows({ items: [clean, ...planted] })) === JSON.stringify(planted.map((item) => item.id)), "the paid-row scan fails every planted options-flow, Spotlight and portfolio row");

  const paths = feedPaths(root, ["public", "dist"]);
  assert(paths.some((path) => path.endsWith(join("public", "data", "new-today.json"))), "public/data/new-today.json is scanned for paid rows");
  for (const path of paths) {
    const hits = paidRows(JSON.parse(readFileSync(path, "utf8")));
    assert(!hits.length, `${path} carries ${hits.length} options-flow, Spotlight or portfolio row(s): ${hits.join(", ")}`);
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const root = resolve(fileURLToPath(import.meta.url), "../../..");
  const dirs = process.argv.slice(2);
  const paths = feedPaths(root, dirs.length ? dirs : ["public", "dist"]);
  let failed = 0;
  if (!paths.length) {
    console.error(`no data/new-today.json under ${dirs.join(", ") || "public, dist"}`);
    failed += 1;
  }
  for (const path of paths) {
    const hits = paidRows(JSON.parse(readFileSync(path, "utf8")));
    if (hits.length) {
      console.error(`${path} carries ${hits.length} options-flow, Spotlight or portfolio row(s): ${hits.join(", ")}`);
      failed += 1;
    } else console.log(`${path}: no options-flow, Spotlight or portfolio rows`);
  }
  if (failed) process.exit(1);
}
