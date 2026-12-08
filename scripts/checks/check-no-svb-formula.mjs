/**
 * CEO order (Dec 8, 2026): the Vol Stress / Spot Vol Beta desk estimate ships
 * as a stored value only. Its formula and its coefficient never appear in the
 * source, in public/data/vault/spot-vol-beta/, in the close writer, or in the
 * built site.
 *
 *   npm run check            runs this over the repo (and dist/ when present)
 *   node scripts/checks/check-no-svb-formula.mjs --dist   runs it over dist/ after the build
 */

import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, extname, join, relative } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

/** Words that only the formula or its inputs would use. */
const FORMULA_TOKENS = [
  /UV\s*_?\s*(Δ|\\u0394|delta)/i,
  /\buvDelta\b/,
  /\bdeskBeta\b/,
  /\bDESK_BETA\b/,
  /\bdeskEstimate\s*\(/,
  /\bformulaLabel\b/,
  /[×*]\s*SPX\s*%/,
];

/** A "formula" field is fine on other cards (Soft Vol); never on a Spot Vol Beta document. */
const SVB_ONLY_TOKENS = [/"formula"\s*:/, /"formula"\s*,/];

/** The coefficient itself: a negative 0.7 / .70 in any spelling. */
const BETA_VALUE = /(?:^|[^\d.])[-−]\s*0?\.70?(?![\d])/;

const TEXT = new Set([".js", ".mjs", ".json", ".html", ".css", ".md", ".txt", ".svg", ".map"]);

function walk(dir, out = []) {
  if (!existsSync(dir)) return out;
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) walk(path, out);
    else if (TEXT.has(extname(name))) out.push(path);
  }
  return out;
}

function scan(root, files, { beta }) {
  const hits = [];
  for (const file of files) {
    const text = readFileSync(file, "utf8");
    for (const pattern of FORMULA_TOKENS) if (pattern.test(text)) hits.push(`${relative(root, file)}: ${pattern}`);
    if (beta(file, text)) {
      if (BETA_VALUE.test(text)) hits.push(`${relative(root, file)}: coefficient value`);
      for (const pattern of SVB_ONLY_TOKENS) if (pattern.test(text)) hits.push(`${relative(root, file)}: ${pattern}`);
    }
  }
  return hits;
}

const isSvbFile = (file, text) => /spot-vol-beta|vault-svb|svb-close/.test(file) || text.includes("spot-vol-beta/");

export function scanSource(root) {
  const files = [
    ...walk(join(root, "src")),
    ...walk(join(root, "public/data/vault/spot-vol-beta")),
    join(root, "scripts/svb-close.mjs"),
    join(root, "README.md"),
    join(root, "DATA_GAPS.md"),
  ].filter((file) => existsSync(file));
  return { files: files.length, hits: scan(root, files, { beta: (file) => /spot-vol-beta|vault-svb|svb-close/.test(file) }) };
}

export function scanDist(root, outDir = join(root, "dist")) {
  const files = walk(outDir);
  return { files: files.length, hits: scan(outDir, files, { beta: isSvbFile }) };
}

export async function run({ assert, root }) {
  const source = scanSource(root);
  assert(source.files > 0, "svb formula check found source files to scan");
  assert(source.hits.length === 0, `the vol gauge formula or its coefficient is in the source: ${source.hits.join("; ")}`);
  const planted = scan(root, [join(root, "public/data/vault/spot-vol-beta/series.json")], { beta: () => true });
  assert(planted.length === 0, "the series file is clean before the planted-value self-test");
  assert(BETA_VALUE.test('"k": -0.70') && BETA_VALUE.test("−.7)") && !BETA_VALUE.test('"svb": 0.7') && !BETA_VALUE.test("-0.71"), "the coefficient pattern catches -0.70 / −.7 and spares 0.7 and -0.71");

  const outDir = mkdtempSync(join(tmpdir(), "pct-svb-"));
  try {
    const built = spawnSync(process.execPath, [join(root, "node_modules/vite/bin/vite.js"), "build", "--outDir", outDir, "--emptyOutDir", "--logLevel", "error"], { cwd: root, encoding: "utf8" });
    assert(built.status === 0, `svb formula build failed: ${built.stderr}`);
    const dist = scanDist(root, outDir);
    assert(dist.files > 0 && existsSync(join(outDir, "data/vault/spot-vol-beta/series.json")), "svb formula scan covers the built Spot Vol Beta data");
    assert(dist.hits.length === 0, `the vol gauge formula or its coefficient shipped in the build: ${dist.hits.join("; ")}`);
  } finally {
    rmSync(outDir, { recursive: true, force: true });
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const root = join(dirname(fileURLToPath(import.meta.url)), "../..");
  const { files, hits } = process.argv.includes("--dist") ? scanDist(root) : scanSource(root);
  if (!files) {
    console.error("check-no-svb-formula: nothing to scan (run the build first for --dist)");
    process.exit(1);
  }
  if (hits.length) {
    console.error(`check-no-svb-formula: formula or coefficient found:\n  ${hits.join("\n  ")}`);
    process.exit(1);
  }
  console.log(`check-no-svb-formula: clean (${files} files)`);
}
