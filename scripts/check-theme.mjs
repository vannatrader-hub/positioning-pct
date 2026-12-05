/**
 * Theme checks, run from check-site.mjs: one token layer (src/tokens.css), the two
 * self-hosted families (Figtree, DM Mono) with their license files, no serif in any
 * font stack, and zero hits for retired theme values in source, page heads and the
 * favicon.
 */
import { readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (file) => readFileSync(join(root, file), "utf8");

/* Retired crowded hue (hex and rgb triplets) and the old accent blue. */
const RETIRED_COLORS = [/#e91e63/i, /#e91e8c/i, /\b233,\s*30,\s*(99|140)\b/, /#4a6cf7/i];
/* Old display serif families. Page copy is never scanned for color words. */
const RETIRED_FAMILIES = /bodoni|didot|didone/i;
const SERIF_STACK = /font(-family)?\s*:[^;{}]*?(?<!sans-)\bserif\b|\b(georgia|times new roman|playfair|garamond)\b/i;

function files(dir, keep, out = []) {
  for (const name of readdirSync(join(root, dir))) {
    if (["node_modules", "dist", ".git", "data"].includes(name) || name.startsWith(".")) continue;
    const rel = dir ? `${dir}/${name}` : name;
    if (statSync(join(root, rel)).isDirectory()) files(rel, keep, out);
    else if (keep(rel)) out.push(rel);
  }
  return out;
}

export function checkTheme(assert) {
  const pages = files("", (f) => f.endsWith(".html") && !f.startsWith("public/"));
  const code = files("src", (f) => /\.(js|css)$/.test(f));
  const scanned = [...pages, ...code, "public/favicon.svg", "README.md"];

  for (const file of scanned) {
    const text = read(file);
    for (const color of RETIRED_COLORS) assert(!color.test(text), `${file} carries a retired theme color (${color.source})`);
    assert(!RETIRED_FAMILIES.test(text), `${file} names a retired serif family`);
  }
  for (const file of code.filter((f) => f.endsWith(".css") || f.endsWith(".js"))) {
    assert(!/magenta/i.test(read(file)), `${file} names the retired crowded hue`);
  }

  /* No serif in any stack, on any page or stylesheet. */
  for (const file of [...pages, ...code]) {
    assert(!SERIF_STACK.test(read(file)), `${file} references a serif font family`);
  }
  assert(!/<text\b/.test(read("public/favicon.svg")), "favicon is outlined, so it needs no font");

  /* Two self-hosted families, each with its license, and no font CDN. */
  const fonts = readdirSync(join(root, "src/fonts")).sort();
  assert(JSON.stringify(fonts) === JSON.stringify(["LICENSE-dm-mono.txt", "LICENSE-figtree.txt", "dm-mono-400.woff2", "dm-mono-500.woff2", "figtree-latin.woff2"]), `src/fonts ships Figtree and DM Mono only: ${fonts.join(", ")}`);
  for (const license of ["LICENSE-dm-mono.txt", "LICENSE-figtree.txt"]) assert(read(`src/fonts/${license}`).includes("SIL OPEN FONT LICENSE"), `${license} is the OFL text`);
  const tokens = read("src/tokens.css");
  assert((tokens.match(/font-display: swap;/g) ?? []).length === 3, "every @font-face swaps");
  assert(/--font-body: Figtree,/.test(tokens) && /--font-display: Figtree,/.test(tokens) && /--font-mono: "DM Mono",/.test(tokens), "body and display set in Figtree, numbers in DM Mono");
  for (const file of pages) assert(!/<link\b[^>]*href="(https?:)?\/\//i.test(read(file)), `${file} links no off-site stylesheet or font`);
  for (const file of code.filter((f) => f.endsWith(".css"))) assert(!/url\(\s*["']?(https?:)?\/\/|@import\s+url/i.test(read(file)), `${file} loads no off-site font or stylesheet`);
  for (const file of pages) {
    const html = read(file);
    if (!/href="\/src\/(styles|public)\.css"/.test(html)) continue;
    assert(html.includes('<link rel="preload" href="/src/fonts/figtree-latin.woff2" as="font" type="font/woff2" crossorigin />'), `${file} preloads Figtree`);
    assert(html.includes('<meta name="theme-color" content="#f6f7f7" />'), `${file} theme-color is the light page token`);
  }

  /* One token layer: both public stylesheets and the Desk stylesheet start from it. */
  for (const file of ["src/styles.css", "src/public.css"]) assert(read(file).startsWith('@import "./tokens.css";'), `${file} imports the token layer first`);
  assert(/@media screen \{\s*:root\[data-theme="dark"\]/.test(tokens), "dark tokens are screen-only, so print stays light");
  assert(tokens.includes("--chart-plot: #ffffff;") && tokens.includes("--chart-plot: #1b1f26;"), "chart plot is white in light and never white in dark");
  for (const ink of ["#181c1f", "#f2f3f4"]) {
    assert(tokens.includes(`--p-ink: ${ink};`) && tokens.includes(`--focus: ${ink};`) && tokens.includes(`--link: ${ink};`), `links and focus rings use the ink color ${ink}`);
  }

  /* Chart colors come from tokens: series slots, plot, and the Nasdaq % line. */
  const chartSvg = read("src/chart-svg.js");
  assert(!/"#[0-9a-f]{3,8}"/i.test(chartSvg.replace(/var\([^)]*\)/g, "")), "chart-svg.js colors all resolve through tokens");
  const breadth = read("src/vault-breadth.js");
  assert(!/fill: "#ffffff"/.test(breadth) && breadth.includes('plot: "var(--chart-plot, #ffffff)"'), "breadth plots fill with the chart plot token");
  assert(breadth.includes("getComputedStyle(document.documentElement)") && breadth.includes('addEventListener("p-theme"'), "the Nasdaq % line reads its stops from tokens and redraws on a theme change");
  assert(read("src/theme.js").includes('new CustomEvent("p-theme"'), "the theme toggle announces the change");
}
