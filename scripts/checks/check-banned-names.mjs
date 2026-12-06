/**
 * Banned names (scripts/banned-names.mjs) across the repo and a fresh build.
 * Two tooling files are exempt: the New Today scrubber and the site check,
 * which hold their own scrub lists and upstream watcher paths. Built chunks
 * rooted in node_modules (scripts/vendor-chunks.mjs) are skipped.
 */

import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { extname, join, relative } from "node:path";
import { BANNED_NAMES, PUBLIC_ONLY_NAMES, bannedName, publicBannedName } from "../banned-names.mjs";
import { vendorChunks } from "../vendor-chunks.mjs";

export { vendorChunks };

const TEXT = new Set([".html", ".js", ".mjs", ".css", ".md", ".yml", ".yaml", ".svg", ".json", ".txt", ".example"]);
const SKIP = new Set(["node_modules", "dist", ".git", "fonts", "package-lock.json"]);
const EXEMPT = new Set(["scripts/new-today-pack.mjs", "scripts/check-site.mjs"]);

function textFiles(dir, out = []) {
  for (const name of readdirSync(dir)) {
    if (SKIP.has(name)) continue;
    const path = join(dir, name);
    if (statSync(path).isDirectory()) textFiles(path, out);
    else if (TEXT.has(extname(name)) || name.startsWith(".env")) out.push(path);
  }
  return out;
}

/** Built chunks whose every source is in node_modules, by the build manifest. */
export function run({ assert, root }) {
  assert(BANNED_NAMES.length === 21 && new Set(BANNED_NAMES).size === 21, `banned list has ${BANNED_NAMES.length} names`);
  assert(PUBLIC_ONLY_NAMES.length === 2, `public-only list has ${PUBLIC_ONLY_NAMES.length} names`);
  for (const name of BANNED_NAMES) {
    assert(bannedName(`a ${name.toUpperCase()} note`) === name && publicBannedName(`a ${name} note`) === name, `banned scan catches ${name}`);
    if (name.includes(" ")) {
      assert(bannedName(`a ${name.replace(/ /g, "\n  ")} note`) === name, `banned scan catches ${name} across a line break`);
      assert(bannedName(`a ${name.replace(/ /g, "")} note`) === name, `banned scan catches ${name} written as one word`);
    }
  }
  const split = BANNED_NAMES.filter((name) => bannedName(`a ${name.replace(/([0-9a-z])([A-Z])/, "$1 $2")} note`) === name && /[0-9a-z][A-Z]/.test(name));
  assert(split.length === 2 && split.every((name) => /^\d|^[A-Z][a-z]+[A-Z][a-z]+$/.test(name)), `two names also match with a space at their join, got ${split.length}`);
  for (const name of PUBLIC_ONLY_NAMES) {
    assert(publicBannedName(`a /${name.toUpperCase().replace(/ /g, "  ")}/ note`) === name, `public scan catches ${name}`);
  }
  for (const name of PUBLIC_ONLY_NAMES) assert(bannedName(`a ${name} note`) === "", `${name} is barred from public pages only, not the private Family entry`);
  assert(bannedName("Goldman Sachs, BofA Global Research, J.P. Morgan, Citadel Securities, Deutsche Bank, Desk") === "", "banned scan allows bank and Desk labels");
  {
    const three = ["Three", " ", "Peaks"].join("");
    const theta = ["Theta", " ", "Trades"].join("");
    const threeDigit = ["3", " ", "Peaks"].join("");
    const thetaOne = ["Theta", "Trades"].join("");
    const threeDigitOne = ["3", "Peaks"].join("");
    assert(bannedName(`a ${threeDigit} note`) === threeDigitOne && bannedName(three) === three && bannedName(theta) === thetaOne, "spaced peak and theta trade spellings are banned");
  }
  const bird = BANNED_NAMES.find((name) => /^[A-Z][a-z]{3}$/.test(name));
  assert(bird && bannedName("a hawkish Fed and hawkishness in rates") === "" && publicBannedName("hawkish") === "", "the four-letter vendor name matches whole words only, so hawkish passes");
  assert(bannedName(`a ${bird.toLowerCase()} note`) === bird && bannedName(`(${bird.toUpperCase()})`) === bird, `${bird.length}-letter vendor name still matches as a word`);
  assert(bannedName(`${bird}s`) === bird && bannedName(`${bird}Master`) === bird, `${bird} also catches the plural and Master compound`);
  assert(bannedName(`Options${bird}`) === `Options${bird}`, "the longer vendor name still matches");
  assert(publicBannedName("Joe and Drew on the desk; stock charts and a trading view; the flow-show data; a flowshowcase") === "", "bare first names and plain prose are not banned names");

  for (const path of textFiles(root)) {
    const rel = relative(root, path).split("\\").join("/");
    if (EXEMPT.has(rel)) continue;
    const hit = bannedName(readFileSync(path, "utf8"));
    assert(!hit, `${rel} names "${hit}"`);
  }

  const fixture = mkdtempSync(join(tmpdir(), "pct-vendor-"));
  try {
    mkdirSync(join(fixture, ".vite"));
    writeFileSync(
      join(fixture, ".vite", "manifest.json"),
      JSON.stringify({ "node_modules/@clerk/clerk-js/dist/clerk.mjs": { file: "assets/clerk-x.js" }, "src/vault-gate.js": { file: "assets/vault-gate-x.js" }, "positioning/desk/index.html": { file: "assets/desk-x.js" } }),
    );
    const skipped = vendorChunks(fixture);
    assert(skipped.has("assets/clerk-x.js") && skipped.size === 1, "the built-name scan skips only node_modules chunks such as Clerk");
  } finally {
    rmSync(fixture, { recursive: true, force: true });
  }

  const outDir = mkdtempSync(join(tmpdir(), "pct-banned-"));
  try {
    const built = spawnSync(process.execPath, [join(root, "node_modules/vite/bin/vite.js"), "build", "--outDir", outDir, "--emptyOutDir", "--manifest", "--logLevel", "error"], { cwd: root, encoding: "utf8" });
    assert(built.status === 0, `banned-name build failed: ${built.stderr}`);
    const vendor = vendorChunks(outDir);
    const files = textFiles(outDir).filter((path) => !vendor.has(relative(outDir, path).split("\\").join("/")));
    assert(files.some((path) => path.endsWith(join("positioning", "desk", "index.html"))), "banned-name scan covers the built desk page");
    for (const path of files) {
      const hit = bannedName(readFileSync(path, "utf8"));
      assert(!hit, `built ${relative(outDir, path)} names "${hit}"`);
    }
  } finally {
    rmSync(outDir, { recursive: true, force: true });
  }
}
