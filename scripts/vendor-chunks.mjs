/**
 * Built chunks rooted in node_modules, read from a build's `--manifest`
 * (.vite/manifest.json), as paths relative to the build directory. With a
 * Clerk key set the build carries the Clerk bundle, whose password word list
 * and sign-in provider names are not our copy, so text scans skip these
 * chunks. Without a manifest nothing is skipped.
 */
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

export function vendorChunks(outDir) {
  const path = join(outDir, ".vite", "manifest.json");
  if (!existsSync(path)) return new Set();
  const manifest = JSON.parse(readFileSync(path, "utf8"));
  return new Set(Object.entries(manifest).filter(([source]) => /(^|\/)node_modules\//.test(source)).map(([, chunk]) => chunk.file));
}

/** True for a file under `outDir` that is a vendor chunk or the manifest itself. */
export function isVendorFile(outDir, path, vendor = vendorChunks(outDir)) {
  const rel = path.slice(outDir.length + 1).split(/[\\/]/).join("/");
  return rel === ".vite/manifest.json" || vendor.has(rel);
}
