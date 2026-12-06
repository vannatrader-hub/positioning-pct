/**
 * Copy and data guard for visual-only changes: `npm run check:copy [base]` (default
 * origin/main). Compares every page's visible text and user-facing attributes, the
 * user-facing strings in src/*.js, and public/data against the base ref. Exits 1 on any
 * difference other than the edits listed in INTENDED. Not part of `npm run check`, so a
 * deliberate copy change can still land.
 */
import { spawnSync } from "node:child_process";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const base = process.argv[2] ?? "origin/main";
const git = (...args) => spawnSync("git", args, { cwd: root, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
/* Intended copy edits for this theme branch. Applied to the base HTML before compare. */
const INTENDED = [
  ["*", '<span class="mark">%.</span>', '<span class="mark">%</span>'],
  ["*", "Positioning %.", "Positioning %"],
  ["index.html", "Very crowded cards glow magenta and", "Very crowded cards glow red and"],
  ["index.html", '            <p class="kicker hero-kicker">The weekly positioning tip-sheet</p>\n', ""],
  ["index.html", "What’s landed on the Desk.", "What's landed on the Desk."],
  ["how-to-read/index.html", "very crowded glows magenta.", "very crowded glows red."],
  ["how-to-read/index.html", "Magenta glow = <b>very crowded</b>", "Red glow = <b>very crowded</b>"],
  ["how-to-read/index.html", "A glowing magenta card is", "A glowing red card is"],
  ["how-to-read/index.html", "<b>Magenta, right</b>", "<b>Red, right</b>"],
  ["how-to-read/index.html", 'font-family="ui-monospace,monospace"', 'font-family="Figtree,system-ui,sans-serif"'],
  ["how-to-read/index.html", 'font-family="DM Mono,ui-monospace,monospace"', 'font-family="Figtree,system-ui,sans-serif"'],
  ["how-to-read/index.html", "Here’s the rest.", "Here's the rest."],
];
const atBase = (file) => {
  const out = git("show", `${base}:${file}`);
  return out.status === 0 ? out.stdout : null;
};

function files(dir, keep, out = []) {
  for (const name of readdirSync(join(root, dir))) {
    if (["node_modules", "dist", ".git", "public"].includes(name) || name.startsWith(".")) continue;
    const rel = dir ? `${dir}/${name}` : name;
    if (statSync(join(root, rel)).isDirectory()) files(rel, keep, out);
    else if (keep(rel)) out.push(rel);
  }
  return out;
}

function visible(html) {
  const body = html
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, " ");
  const attrs = [...body.matchAll(/\s(aria-label|title|alt|placeholder|content|aria-valuetext)="([^"]*)"/g)]
    .filter(([, name, value]) => !(name === "content" && /^#[0-9a-f]{3,8}$/i.test(value)))
    .map(([, name, value]) => `${name}=${value}`);
  const title = html.match(/<title>([\s\S]*?)<\/title>/)?.[1] ?? "";
  const text = body.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
  return { title, text, attrs: attrs.join("\n") };
}

/* String literals a reader can see: words with spaces, not colors, tokens or markup. */
function copyStrings(js) {
  const found = [];
  for (const m of js.matchAll(/"((?:[^"\\\n]|\\.)*)"|'((?:[^'\\\n]|\\.)*)'|`((?:[^`\\]|\\.)*)`/g)) {
    const value = m[1] ?? m[2] ?? m[3];
    if (!/[A-Za-z]{2,}\s+[A-Za-z]/.test(value)) continue;
    if (/var\(--|#[0-9a-f]{3,8}\b|rgba?\(|<svg\b|monospace|sans-serif|font-family|DM Mono|Figtree|ui-monospace|Trebuchet|BlinkMacSystemFont/i.test(value)) continue;
    found.push(value);
  }
  return found.sort();
}

let failed = 0;
const fail = (message) => {
  failed += 1;
  console.error(`DIFF ${message}`);
};

const pages = files("", (f) => f.endsWith(".html"));
for (const file of pages) {
  let before = atBase(file);
  if (before === null) {
    fail(`${file} is new against ${base}`);
    continue;
  }
  for (const [path, from, to] of INTENDED) {
    if (path !== "*" && path !== file) continue;
    if (from && before.includes(from)) before = before.split(from).join(to);
  }
  const a = visible(before);
  const b = visible(readFileSync(join(root, file), "utf8"));
  for (const key of ["title", "text", "attrs"]) {
    if (a[key] === b[key]) continue;
    let i = 0;
    while (a[key][i] === b[key][i]) i += 1;
    fail(`${file} ${key}: "${a[key].slice(Math.max(0, i - 40), i + 60)}" → "${b[key].slice(Math.max(0, i - 40), i + 60)}"`);
  }
}

for (const file of files("src", (f) => f.endsWith(".js"))) {
  const before = atBase(file);
  if (before === null) continue;
  const a = copyStrings(before);
  const b = copyStrings(readFileSync(join(root, file), "utf8"));
  const gone = a.filter((s) => !b.includes(s));
  const added = b.filter((s) => !a.includes(s));
  if (gone.length || added.length) fail(`${file} strings: -${JSON.stringify(gone.slice(0, 3))} +${JSON.stringify(added.slice(0, 3))}`);
}

const data = git("diff", "--name-only", base, "--", "public/data");
if (data.status !== 0) fail(`git diff against ${base} failed: ${data.stderr.trim()}`);
else if (data.stdout.trim()) fail(`public/data differs from ${base}: ${data.stdout.trim().split("\n").slice(0, 5).join(", ")}`);

if (failed) {
  console.error(`${failed} copy or data difference(s) against ${base}`);
  process.exit(1);
}
console.log(`copy and data unchanged against ${base} apart from ${INTENDED.length} listed copy edits: ${pages.length} pages, src strings, public/data`);
