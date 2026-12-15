/**
 * Abbreviations on the Live pages: each main page loads src/abbr.js, and the
 * dictionary marks the first use with a title without changing visible text.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

export const ABBR_PAGES = [
  "index.html",
  "desk/index.html",
  "positioning/index.html",
  "positioning/desk/index.html",
  "positioning/charts/index.html",
  "positioning/ideas/index.html",
  "new-today/index.html",
  "how-to-read/index.html",
  "vol/index.html",
  "spx-levels/index.html",
];

export async function run({ assert, root }) {
  for (const page of ABBR_PAGES) {
    const html = readFileSync(join(root, page), "utf8");
    assert(html.includes('src="/src/abbr.js"'), `${page} loads the abbreviation script`);
  }
  const { ABBREVIATIONS, expansionOf, findAbbreviations } = await import(pathToFileURL(join(root, "src/abbr.js")).href);
  for (const [key, title] of Object.entries(ABBREVIATIONS)) {
    assert(typeof title === "string" && title.trim().length > 1 && title !== key, `${key} has a real expansion`);
  }
  const hits = findAbbreviations("VIX at 18 · 79th %ile · W50 · HY−IG excess · SPX overlay · $NYSI");
  assert(hits.map((hit) => hit.token).join(" ") === "VIX %ile W50 HY IG SPX NYSI", `abbreviation scan finds tokens in order: ${hits.map((hit) => hit.token).join(" ")}`);
  assert(expansionOf("W7") === "ISO week 7" && expansionOf("W123") === "", "ISO week heads expand only for real week numbers");
  assert(findAbbreviations("GSX VIXY SPXL CTRL").length === 0, "longer words that only contain an abbreviation stay unmarked");
  assert(findAbbreviations("Desk read, not a forecast").length === 0, "plain copy stays unmarked");
}
