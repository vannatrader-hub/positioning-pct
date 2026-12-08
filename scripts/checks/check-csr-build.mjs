/** CSR alignment: never carry credit forward past the newest real HY/IG print; csr.json stays coherent. */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { buildCsrSeries } from "../csr-build.mjs";

const m = (rows) => new Map(rows);

export async function run({ assert, root }) {
  const data = {
    hy: m([["2026-01-02", 3.5], ["2026-01-05", 3.6], ["2026-01-06", 3.7]]),
    ig: m([["2026-01-02", 0.9], ["2026-01-05", 0.95], ["2026-01-06", 0.96]]),
    spx: m([["2026-01-02", 100], ["2026-01-05", 101], ["2026-01-06", 102], ["2026-01-07", 103]]),
    vix: m([["2026-01-02", 15], ["2026-01-06", 16]]),
  };
  const full = buildCsrSeries(data);
  assert(full.series.t.join() === "2026-01-02,2026-01-05,2026-01-06", "csr stops at the newest posted HY/IG date, not the newest S&P 500 close");
  assert(full.latest.spx === "2026-01-07" && full.latest.lastOas === "2026-01-06", "csr build reports the newest date per source");

  const lagIg = buildCsrSeries({ ...data, ig: m([["2026-01-02", 0.9], ["2026-01-05", 0.95]]) });
  assert(lagIg.series.t[lagIg.series.t.length - 1] === "2026-01-05", "csr waits for the lagging leg of HY/IG");

  const gap = buildCsrSeries({ ...data, hy: m([["2026-01-02", 3.5], ["2026-01-06", 3.7]]), ig: m([["2026-01-02", 0.9], ["2026-01-06", 0.96]]) });
  assert(gap.series.hy.join() === "350,350,370", "csr carries credit forward on a session inside the posted range");

  let threw = false;
  try {
    buildCsrSeries({ ...data, hy: m([]) });
  } catch {
    threw = true;
  }
  assert(threw, "csr build fails loudly on an empty FRED series");

  const doc = JSON.parse(readFileSync(join(root, "public/data/vault/credit-spread-regime/csr.json"), "utf8"));
  const n = doc.series.t.length;
  assert(["hy", "ig", "spx", "vix"].every((k) => doc.series[k].length === n), "csr.json columns share one length");
  assert(doc.asOf === doc.series.t[n - 1] && doc.snapshot.date === doc.asOf, "csr.json asOf and snapshot date match the last session");
  assert(doc.series.t.every((d, i) => i === 0 || d > doc.series.t[i - 1]), "csr.json sessions ascend with no duplicates");
}
