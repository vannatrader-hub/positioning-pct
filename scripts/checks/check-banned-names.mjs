/**
 * Banned names (scripts/banned-names.mjs) across the repo and a fresh build.
 * Two tooling files are exempt: the New Today scrubber and the site check,
 * which hold their own scrub lists and upstream watcher paths.
 */

import { spawnSync } from "node:child_process";
import { mkdtempSync, readdirSync, readFileSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { extname, join, relative } from "node:path";
import { BANNED_NAMES, bannedName } from "../banned-names.mjs";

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

export function run({ assert, root }) {
  assert(BANNED_NAMES.length === 12, `banned list has ${BANNED_NAMES.length} names`);
  for (const name of BANNED_NAMES) assert(bannedName(`a ${name.toUpperCase()} note`) === name, `banned scan catches ${name}`);
  assert(bannedName("Goldman Sachs, BofA Global Research, J.P. Morgan, Desk") === "", "banned scan allows bank and Desk labels");

  for (const path of textFiles(root)) {
    const rel = relative(root, path).split("\\").join("/");
    if (EXEMPT.has(rel)) continue;
    const hit = bannedName(readFileSync(path, "utf8"));
    assert(!hit, `${rel} names "${hit}"`);
  }

  const outDir = mkdtempSync(join(tmpdir(), "pct-banned-"));
  try {
    const built = spawnSync(process.execPath, [join(root, "node_modules/vite/bin/vite.js"), "build", "--outDir", outDir, "--emptyOutDir", "--logLevel", "error"], { cwd: root, encoding: "utf8" });
    assert(built.status === 0, `banned-name build failed: ${built.stderr}`);
    const files = textFiles(outDir);
    assert(files.some((path) => path.endsWith(join("positioning", "desk", "index.html"))), "banned-name scan covers the built desk page");
    for (const path of files) {
      const hit = bannedName(readFileSync(path, "utf8"));
      assert(!hit, `built ${relative(outDir, path)} names "${hit}"`);
    }
  } finally {
    rmSync(outDir, { recursive: true, force: true });
  }
}
