/**
 * Build-time ticker index for /search/: reads the committed public Desk data
 * and exposes it to the page as the virtual module "virtual:ticker-index",
 * together with the dated company reference snapshot.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { HOUSES, INDICATORS } from "../src/desk.js";
import { publicDeskItems } from "../src/new-today-window.js";
import { buildTickerIndex } from "../src/ticker-index.js";

/* The public Desk files the index reads. Vault soft-crowded packs and the Vault basis file are not on this list. */
export const INDEX_FILES = {
  composite: "public/data/desk-composite.json",
  sectorPrints: "public/data/desk/sector-prints.json",
  history: "public/data/desk/positioning-history.json",
  oscillator: "public/data/vault/mag7/oscillator.json",
  feed: "public/data/new-today.json",
  studyMarks: "public/data/study-marks.json",
};
export const REFERENCE_FILE = "public/data/reference/tickers.json";

export async function loadTickerIndex(root) {
  /* Loaded at run time: the history script is a CLI with a shebang, which the config bundler cannot inline. */
  const { gapCollisions, vaultMatchers } = await import(pathToFileURL(join(root, "scripts/positioning-history.mjs")).href);
  const json = (path) => JSON.parse(readFileSync(join(root, path), "utf8"));
  const docs = Object.fromEntries(Object.entries(INDEX_FILES).map(([key, path]) => [key, json(path)]));
  const matchers = vaultMatchers();
  const guard = (text) => gapCollisions(text, matchers).dropped.length === 0;
  const index = buildTickerIndex({ ...docs, feedItems: publicDeskItems(docs.feed?.items ?? []), indicators: INDICATORS, houses: HOUSES }, guard);
  return { index, reference: json(REFERENCE_FILE) };
}

export function tickerIndexPlugin(root) {
  const id = "virtual:ticker-index";
  const resolved = "\0" + id;
  return {
    name: "ticker-index",
    resolveId: (source) => (source === id ? resolved : null),
    async load(source) {
      if (source !== resolved) return null;
      for (const path of [...Object.values(INDEX_FILES), REFERENCE_FILE]) this.addWatchFile(join(root, path));
      const { index, reference } = await loadTickerIndex(root);
      return `export const index = ${JSON.stringify(index)};\nexport const reference = ${JSON.stringify(reference)};\n`;
    },
  };
}
