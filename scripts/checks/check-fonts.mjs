/**
 * Built CSS and HTML must stay on Figtree (plus system fallbacks). A second
 * face, a mono stack, or a Google Fonts link fails the site check.
 */
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { extname, join, relative } from "node:path";
import { vendorChunks } from "../vendor-chunks.mjs";

const TEXT = new Set([".html", ".css", ".js", ".svg"]);
const FORBIDDEN = /\bDM\s*Mono\b|\bdm-mono\b|fonts\.googleapis\.com|fonts\.gstatic\.com|\bui-monospace\b|\bSFMono-Regular\b|\bSF Mono\b|\bMenlo\b|\bConsolas\b|\bmonospace\b|\bRoboto\b|\bInter\b|\bArial\b|\bHelvetica\b|\bGeist\b|\bPlex\b/i;
const FAMILY = /font-family\s*[:=]\s*["']?([^;"'}{]+)/gi;
const ALLOWED_TOKEN = /^(figtree|system-ui|-apple-system|blinkmacsystemfont|"segoe ui"|segoe ui|sans-serif|inherit|var\(--[a-z0-9-]+\))$/i;

function textFiles(dir, out = []) {
  for (const name of readdirSync(dir)) {
    if (name === "node_modules" || name === ".git") continue;
    const path = join(dir, name);
    if (statSync(path).isDirectory()) textFiles(path, out);
    else if (TEXT.has(extname(name))) out.push(path);
  }
  return out;
}

function foreignFamily(value) {
  const raw = String(value).trim();
  /* Minified template leftovers such as `${e}` are not a shipped face. */
  if (!raw || raw.startsWith("$")) return "";
  const parts = raw
    .split(",")
    .map((part) => part.trim().replace(/^["']|["']$/g, ""))
    .filter(Boolean);
  if (!parts.length) return "empty";
  for (const part of parts) {
    if (ALLOWED_TOKEN.test(part)) continue;
    if (/^var\(--/.test(part)) continue;
    if (part.startsWith("$")) continue;
    return part;
  }
  if (!parts.some((part) => /^figtree$/i.test(part) || /^var\(--/.test(part))) return parts.join(", ");
  return "";
}

export function run({ assert, root }) {
  const outDir = mkdtempSync(join(tmpdir(), "pct-fonts-"));
  try {
    const built = spawnSync(
      process.execPath,
      [join(root, "node_modules/vite/bin/vite.js"), "build", "--outDir", outDir, "--emptyOutDir", "--manifest", "--logLevel", "error"],
      { cwd: root, encoding: "utf8" },
    );
    assert(built.status === 0, `font build failed: ${built.stderr || built.stdout}`);
    const vendor = vendorChunks(outDir);
    const files = textFiles(outDir).filter((path) => !vendor.has(relative(outDir, path).split("\\").join("/")));
    assert(files.some((path) => path.endsWith(".css")), "font scan covers built CSS");
    assert(files.some((path) => path.endsWith(".html")), "font scan covers built HTML");
    for (const path of files) {
      const rel = relative(outDir, path).split("\\").join("/");
      /* Private entry pages may still name a removed preload path; Live must not. */
      if (rel.startsWith("m4c8q/")) continue;
      const text = readFileSync(path, "utf8");
      assert(!FORBIDDEN.test(text), `built ${rel} carries a forbidden font token`);
      if (rel.endsWith(".css") && /@font-face/.test(text)) assert(/button,\s*input,\s*select,\s*textarea,\s*optgroup\b[^{}]*\{[^}]*font-family:\s*(?:var\(--font-body\)|Figtree)/.test(text), `built ${rel} lets form controls fall back to the browser face`);
      FAMILY.lastIndex = 0;
      let match;
      while ((match = FAMILY.exec(text))) {
        const hit = foreignFamily(match[1]);
        assert(!hit, `built ${rel} font-family is not Figtree (+ system): ${hit}`);
      }
    }
  } finally {
    rmSync(outDir, { recursive: true, force: true });
  }

  /* Source Live CSS/HTML also stay clean (m4c8q heads are left alone). */
  for (const path of textFiles(root).filter((file) => {
    const rel = relative(root, file).split("\\").join("/");
    return !rel.startsWith("node_modules/") && !rel.startsWith("dist/") && !rel.startsWith("m4c8q/") && !rel.startsWith("scripts/");
  })) {
    const rel = relative(root, path).split("\\").join("/");
    const text = readFileSync(path, "utf8");
    assert(!/\bDM\s*Mono\b|\bdm-mono\b|fonts\.googleapis\.com/i.test(text), `${rel} still names a second face or font CDN`);
  }
  assert(existsSync(join(root, "src/fonts/figtree-latin.woff2")), "Figtree woff2 is present");
  assert(!existsSync(join(root, "src/fonts/dm-mono-400.woff2")), "the second face file is gone");
}
