/**
 * CEO name (Dec 8, 2026): the vol card on Live is "Desk Vol Gauge".
 * "Spot Vol Beta" is not shown, and "Vol Stress" is no longer the Live card
 * name. The Family wall (insight/vol) keeps its own heading and is not checked.
 */

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { CARD_NAME, spotVolTip } from "../../src/vault-svb.js";

const LIVE_PAGES = ["desk/index.html", "vol/index.html", "vault/vol-credit-momentum/index.html", "vault/index.html"];

export async function run({ assert, root }) {
  assert(CARD_NAME === "Desk Vol Gauge", `card name ${CARD_NAME}`);
  for (const page of LIVE_PAGES) {
    const html = readFileSync(join(root, page), "utf8");
    assert(!html.includes("Spot Vol Beta"), `${page} does not show "Spot Vol Beta"`);
    assert(!html.includes("Vol Stress"), `${page} no longer names the card "Vol Stress"`);
    assert(html.includes("Desk Vol Gauge"), `${page} names the card "Desk Vol Gauge"`);
  }
  for (const page of ["desk/index.html", "vol/index.html", "vault/vol-credit-momentum/index.html"]) {
    const html = readFileSync(join(root, page), "utf8");
    assert(html.includes('<h2 id="svb-title">Desk Vol Gauge</h2>'), `${page} card heading is "Desk Vol Gauge"`);
  }
  const index = JSON.parse(readFileSync(join(root, "public/data/vault/spot-vol-beta/index.json"), "utf8"));
  assert(index.title === "Desk Vol Gauge", `series index title ${index.title}`);
  const tip = spotVolTip({ date: "2026-10-29", svb: 1.84, spx: 6874.4 });
  assert(tip[1] === "Desk Vol Gauge 1.84", `hover names the card: ${tip[1]}`);
  const svbJs = readFileSync(join(root, "src/vault-svb.js"), "utf8");
  assert(svbJs.includes("isFamilySurface(doc) ? FAMILY_CARD_NAME : CARD_NAME"), "the Family wall keeps its own card name");
}
