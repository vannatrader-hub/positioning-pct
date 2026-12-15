/**
 * Name search: the index is built from committed data only, finds real
 * tickers and names, and returns nothing for a ticker the data does not carry.
 */
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const json = (root, path) => JSON.parse(readFileSync(join(root, path), "utf8"));

export async function run({ assert, root }) {
  const { buildSearchIndex, searchIndex } = await import(pathToFileURL(join(root, "src/name-search.js")).href);
  const history = json(root, "public/data/desk/positioning-history.json");
  const oscillator = json(root, "public/data/vault/mag7/oscillator.json");
  const feed = json(root, "public/data/new-today.json");
  const index = buildSearchIndex({ history, oscillator, feedItems: feed.items ?? [] });
  assert(index.length > 20, `search index carries the Desk's names (${index.length})`);

  const latest = history.weeks.at(-1);
  for (const sector of latest.sectors.filter((s) => s.ticker)) {
    const top = searchIndex(index, sector.ticker)[0];
    assert(top?.kind === "Sector" && top.tickers.includes(sector.ticker), `searching ${sector.ticker} lands on its sector row`);
  }
  for (const name of oscillator.names ?? []) assert(searchIndex(index, name.toLowerCase()).some((hit) => hit.tickers.includes(name)), `searching ${name} finds the MAG7 name`);
  assert(searchIndex(index, "Goldman").some((hit) => hit.kind === "Desk card"), "a full bank name finds that bank's Desk cards");
  assert(searchIndex(index, "").length === 0, "an empty query lists nothing");

  /* NTSK is not in any committed data, so the search must say so rather than invent a row. */
  assert(searchIndex(index, "NTSK").length === 0, "NTSK returns no match: it is not in the committed data");
  const committed = ["public/data/desk/positioning-history.json", "public/data/vault/mag7/oscillator.json", "public/data/new-today.json"].map((path) => readFileSync(join(root, path), "utf8")).join("\n");
  assert(!/\bNTSK\b/.test(committed), "if NTSK lands in the data, update this check to expect a match");

  assert(existsSync(join(root, "search/index.html")) && readFileSync(join(root, "vite.config.js"), "utf8").includes('search/index.html'), "the search page is a build entry");
  for (const page of ["index.html", "desk/index.html", "how-to-read/index.html"]) {
    assert(/<nav class="pub-nav"[^>]*>[\s\S]*?search\/">Search<\/a>/.test(readFileSync(join(root, page), "utf8")), `${page} links to Search in the main nav`);
  }
}
