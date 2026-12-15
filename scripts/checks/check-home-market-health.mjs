/**
 * Home page: the live Market Health board is the last section in main, reads
 * through market-health.js, and keeps its ids home-only (data-mh hooks).
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";

export function run({ assert, root }) {
  const html = readFileSync(join(root, "index.html"), "utf8");
  const main = html.slice(html.indexOf('<main id="main">'), html.indexOf("</main>"));
  const sections = [...main.matchAll(/<section\b[^>]*>/g)].map((m) => m[0]);
  assert(/id="home-market-health"/.test(sections.at(-1) ?? ""), "the Market Health board is the last section on the home page");
  for (const hook of ["board", "tip", "eye"]) assert(main.includes('data-mh="' + hook + '"'), "home board carries data-mh=" + hook);
  assert(!/id="mh-(board|tip|eye)"/.test(html), "home board does not reuse the Desk board ids");
  assert(html.includes('src="/src/market-health.js"') && html.includes('href="/src/market-health-home.css"'), "home loads the board script and its styles");
}
