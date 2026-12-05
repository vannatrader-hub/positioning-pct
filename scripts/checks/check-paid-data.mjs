/**
 * Nothing paid ships under data/: no file on a banned path (PAID_PATHS) and no
 * options-flow, Spotlight, portfolio or Vault row in any JSON file, in public/
 * and in a built dist/. A page hiding a row is not enough, because every file
 * under data/ is world-readable on Live. The rule is scripts/paid-rules.mjs.
 *
 *   node scripts/checks/check-paid-data.mjs [dir...]   scan <dir>/data (default: public, dist)
 */
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { feedRows, isPaidPath, isPaidRow, selfTestPaidRules } from "../paid-rules.mjs";

function filesUnder(dir, out = []) {
  if (!existsSync(dir)) return out;
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) filesUnder(path, out);
    else out.push(path);
  }
  return out;
}

/** Problems in <base>/data: banned paths, unreadable JSON, and paid rows. */
export function scanData(base) {
  const problems = [];
  const files = filesUnder(join(base, "data"));
  for (const path of files) {
    const rel = relative(base, path).split("\\").join("/");
    if (isPaidPath(rel)) {
      problems.push(`${rel} is a paid file`);
      continue;
    }
    if (!rel.endsWith(".json")) continue;
    let doc;
    try {
      doc = JSON.parse(readFileSync(path, "utf8"));
    } catch {
      problems.push(`${rel} is not readable JSON`);
      continue;
    }
    const paid = feedRows(doc).filter(isPaidRow);
    if (paid.length) problems.push(`${rel} carries ${paid.length} paid row(s): ${paid.map((row) => row.id ?? row.title ?? "(no id)").join(", ")}`);
  }
  return { files: files.length, problems };
}

function plantedScan() {
  const base = mkdtempSync(join(tmpdir(), "pct-paid-"));
  try {
    const put = (rel, doc) => {
      mkdirSync(dirname(join(base, rel)), { recursive: true });
      writeFileSync(join(base, rel), JSON.stringify(doc));
    };
    put("data/new-today.json", { items: [{ id: "2026-12-04-gs-hf-net", section: "research", title: "GS: hedge fund portfolio net exposure", summary: "Bank chart.", href: "positioning/charts/", publishedAt: "2026-12-04T09:00:00-06:00" }] });
    const clean = scanData(base).problems.length;
    put("data/flow/spotlights.json", { sections: [] });
    put("data/new-today/inbox/2026-12-04-featured.json", []);
    put("data/vault/portfolio/journal.json", {});
    put("data/vault/portfolio/schema.json", {});
    put("data/hub-analyzer-marks.json", {});
    put("data/hub-analyzer-marks.json.bak", {});
    put("data/desk/notes.json", { days: [{ rows: [{ id: "2026-12-04-teva-spotlight", section: "options flow", title: "TEVA Spotlight", publishedAt: "2026-12-04T09:00:00-06:00" }] }] });
    put("data/desk/more.json", [{ id: "2026-12-04-x", section: "research", summary: "Puts bought.", publishedAt: "2026-12-04T09:00:00-06:00" }]);
    put("data/desk/encoded.json", [{ id: "2026-12-04-enc", section: "research", title: "Encoded", href: "options%2Dflow/", publishedAt: "2026-12-04T09:00:00-06:00" }]);
    return { clean, planted: scanData(base).problems };
  } finally {
    rmSync(base, { recursive: true, force: true });
  }
}

export function run({ assert, root }) {
  let cases = 0;
  try {
    cases = selfTestPaidRules();
  } catch (error) {
    assert(false, error.message);
  }
  assert(cases >= 30, `paid-rule self-test ran ${cases} cases`);
  const { clean, planted } = plantedScan();
  assert(clean === 0, "the data scan passes a clean tree with bank research on portfolio exposure");
  assert(planted.length === 9, `the data scan fails every planted paid file and row, got ${JSON.stringify(planted)}`);

  const pub = scanData(join(root, "public"));
  assert(pub.files > 10, `public/data scan saw ${pub.files} files`);
  for (const problem of pub.problems) assert(false, `public/${problem}`);
  if (existsSync(join(root, "dist", "data"))) {
    for (const problem of scanData(join(root, "dist")).problems) assert(false, `dist/${problem}`);
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const root = resolve(fileURLToPath(import.meta.url), "../../..");
  const dirs = process.argv.slice(2);
  let failed = 0;
  for (const dir of dirs.length ? dirs : ["public", "dist"]) {
    const base = resolve(root, dir);
    if (!existsSync(join(base, "data"))) {
      if (dirs.length) {
        console.error(`${dir}/data does not exist`);
        failed += 1;
      }
      continue;
    }
    const { files, problems } = scanData(base);
    for (const problem of problems) console.error(`${dir}/${problem}`);
    failed += problems.length;
    if (!problems.length) console.log(`${dir}/data: ${files} files, nothing paid`);
  }
  if (failed) process.exit(1);
}
