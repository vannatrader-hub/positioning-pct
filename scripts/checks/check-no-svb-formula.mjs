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

/**
 * The coefficient itself. A stored reading can be −0.7 too (the Desk Vol Gauge
 * series reads −0.7 on 2026-12-07), so a bare number is not enough: the
 * coefficient counts only when it is named as one (a beta / coefficient key,
 * "beta =" or "beta of"), or multiplied by an SPX move inside a formula.
 */
const COEFFICIENT_PATTERNS = [
  /"?[\w-]*(?:beta|coefficient)[\w-]*"?\s*[:=]\s*[-−]\s*0?\.70?(?![\d])/i,
  /\b(?:beta|coefficient)\b(?:\s+(?:of|is|was|=|:))?\s*\(?\s*[-−]\s*0?\.70?(?![\d])/i,
  /[-−]\s*0?\.70?\s*[×*]\s*(?:\(?\s*)?(?:SPX|spx)/,
  /(?:SPX|spx)\s*%?\s*[×*]\s*\(?\s*[-−]\s*0?\.70?(?![\d])/,
];

export function hasCoefficient(text) {
  return COEFFICIENT_PATTERNS.some((pattern) => pattern.test(text));
}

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
      if (hasCoefficient(text)) hits.push(`${relative(root, file)}: coefficient value`);
      for (const pattern of SVB_ONLY_TOKENS) if (pattern.test(text)) hits.push(`${relative(root, file)}: ${pattern}`);
    }
  }
  return hits;
}

const isSvbFile = (file, text) => /spot-vol-beta|vol-stress|vault-svb|svb-close/.test(file) || text.includes("spot-vol-beta/") || text.includes("vol-stress/");

export function scanSource(root) {
  const files = [
    ...walk(join(root, "src")),
    ...walk(join(root, "public/data/vault/spot-vol-beta")),
    ...walk(join(root, "public/data/vault/vol-stress")),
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
  assert(hasCoefficient('{"deskBeta": -0.7}') && hasCoefficient("beta = −0.70") && hasCoefficient("UV change − (−0.70 × SPX%)") && hasCoefficient("SPX% * -0.7"), "a planted coefficient is caught by key or by its SPX multiplication");
  assert(!hasCoefficient('{"date": "2026-12-07", "value": -0.7}') && !hasCoefficient('{"svb": 0.7}') && !hasCoefficient('{"deskBeta": -0.71}'), "a stored reading of -0.7, a positive 0.7, and -0.71 are not the coefficient");
  const gauge = join(root, "public/data/vault/vol-stress/series.json");
  if (existsSync(gauge)) {
    const doc = JSON.parse(readFileSync(gauge, "utf8"));
    const keys = new Set([...Object.keys(doc), ...doc.points.flatMap((point) => Object.keys(point))]);
    assert(![...keys].some((key) => /beta|formula|coefficient|uv/i.test(key)), `the Desk Vol Gauge series carries no beta or formula field: ${[...keys]}`);
    assert(doc.points.every((point) => /^\d{4}-\d{2}-\d{2}$/.test(point.date) && (Number.isFinite(point.value) || (point.value === null && point.gap === true))), "every Desk Vol Gauge point is a dated value or a marked gap");
  }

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
