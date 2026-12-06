/**
 * Theme checks, run from check-site.mjs: one token layer (src/tokens.css), the
 * self-hosted Figtree face with its license file, no serif in any font stack,
 * and zero hits for retired theme values in source, page heads and the favicon.
 * Also pins Soft/Crowded/mid contrast for the CSR table and legend.
 */
import { readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (file) => readFileSync(join(root, file), "utf8");

/* Retired crowded hue and the old accent blue — hex plus rgb/rgba in space or comma form. */
const RETIRED_COLORS = [
  /#e91e63/i,
  /#e91e8c/i,
  /#4a6cf7/i,
  /\brgba?\(\s*233(?:\s*,\s*|\s+)30(?:\s*,\s*|\s+)(99|140)\b/i,
  /\brgba?\(\s*74(?:\s*,\s*|\s+)108(?:\s*,\s*|\s+)247\b/i,
  /\b233(?:\s*,\s*|\s+)30(?:\s*,\s*|\s+)(99|140)\b/,
  /\b74(?:\s*,\s*|\s+)108(?:\s*,\s*|\s+)247\b/,
];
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

function parseHex(value) {
  const hex = String(value).trim().replace(/^#/, "");
  if (!/^[0-9a-fA-F]{6}$/.test(hex)) return null;
  return [parseInt(hex.slice(0, 2), 16), parseInt(hex.slice(2, 4), 16), parseInt(hex.slice(4, 6), 16)];
}

function relativeLuminance([r, g, b]) {
  const channel = (c) => {
    const s = c / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  const R = channel(r);
  const G = channel(g);
  const B = channel(b);
  return 0.2126 * R + 0.7152 * G + 0.0722 * B;
}

function contrastRatio(fg, bg) {
  const L1 = relativeLuminance(fg);
  const L2 = relativeLuminance(bg);
  const [lo, hi] = L1 < L2 ? [L1, L2] : [L2, L1];
  return (hi + 0.05) / (lo + 0.05);
}

/** Pull a token hex from a theme block (light :root or dark data-theme). */
function tokenHex(block, name) {
  const match = block.match(new RegExp(`${name}:\\s*(#[0-9a-fA-F]{6})\\s*;`));
  return match ? parseHex(match[1]) : null;
}

function themeBlock(tokens, dark) {
  if (!dark) {
    const start = tokens.indexOf(":root,");
    const end = tokens.indexOf("/* ── Dark");
    return tokens.slice(start, end);
  }
  const start = tokens.indexOf(':root[data-theme="dark"]');
  const end = tokens.indexOf("/* ── Shared");
  return tokens.slice(start, end);
}

function checkCsrContrast(assert, tokens) {
  const pairs = [
    { theme: "light", dark: false, fg: "--sc-soft", bg: "--p-card", label: "Soft on card" },
    { theme: "light", dark: false, fg: "--sc-crowded", bg: "--p-card", label: "Crowded on card" },
    { theme: "light", dark: false, fg: "--sc-mid-ink", bg: "--p-card", label: "mid-ink on card" },
    { theme: "light", dark: false, fg: "--sc-soft", bg: "--chart-plot", label: "Soft on plot" },
    { theme: "light", dark: false, fg: "--sc-crowded", bg: "--chart-plot", label: "Crowded on plot" },
    { theme: "light", dark: false, fg: "--sc-mid-ink", bg: "--chart-plot", label: "mid-ink on plot" },
    { theme: "dark", dark: true, fg: "--sc-soft", bg: "--p-card", label: "Soft on card" },
    { theme: "dark", dark: true, fg: "--sc-crowded", bg: "--p-card", label: "Crowded on card" },
    { theme: "dark", dark: true, fg: "--sc-mid-ink", bg: "--p-card", label: "mid-ink on card" },
    { theme: "dark", dark: true, fg: "--sc-soft", bg: "--chart-plot", label: "Soft on plot" },
    { theme: "dark", dark: true, fg: "--sc-crowded", bg: "--chart-plot", label: "Crowded on plot" },
    { theme: "dark", dark: true, fg: "--sc-mid-ink", bg: "--chart-plot", label: "mid-ink on plot" },
    { theme: "dark", dark: true, fg: "--sc-crowd-on", bg: "--sc-crowded", label: "crowd-on on Crowded fill" },
    { theme: "light", dark: false, fg: "--sc-crowd-on", bg: "--sc-crowded", label: "crowd-on on Crowded fill" },
  ];
  for (const { theme, dark, fg, bg, label } of pairs) {
    const block = themeBlock(tokens, dark);
    const fore = tokenHex(block, fg);
    const back = tokenHex(block, bg);
    assert(fore && back, `CSR contrast tokens resolve in ${theme}: ${fg} / ${bg}`);
    const ratio = contrastRatio(fore, back);
    assert(ratio >= 4.5, `CSR ${theme} ${label} is ${ratio.toFixed(2)}:1 (need ≥4.5:1)`);
  }

  const csr = read("src/csr.js");
  assert(csr.includes("export function themeColors") && csr.includes('read("--sc-soft"') && csr.includes('read("--sc-crowded"') && csr.includes('read("--sc-mid-ink"'), "zColor / themeColors read Soft, Crowded, and mid-ink from the live theme");
  assert(csr.includes("colors = themeColors()"), "zColor accepts theme-aware Soft/Crowded/mid ink");
  const vault = read("src/vault-csr.js");
  assert(vault.includes("themeColors") && vault.includes('addEventListener("p-theme"'), "CSR panel and legend redraw on a theme change");
  assert(!/CSR_COLORS\.bear,\s*0\.6/.test(vault) && !/rgb\(CSR_COLORS\.bear,\s*0\.6\)/.test(vault), "CSR elevated text never fades Crowded with alpha");
  const chart = read("src/csr-chart.js");
  assert(chart.includes("themeColors()") && chart.includes('addEventListener("p-theme"'), "CSR canvas zones and markers follow the theme");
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

  /* One self-hosted family with its license, and no font CDN. */
  const fonts = readdirSync(join(root, "src/fonts")).sort();
  assert(JSON.stringify(fonts) === JSON.stringify(["LICENSE-figtree.txt", "figtree-latin.woff2"]), `src/fonts ships Figtree only: ${fonts.join(", ")}`);
  assert(read("src/fonts/LICENSE-figtree.txt").includes("SIL OPEN FONT LICENSE"), "LICENSE-figtree.txt is the OFL text");
  const tokens = read("src/tokens.css");
  assert((tokens.match(/font-display: swap;/g) ?? []).length === 1, "every @font-face swaps");
  assert(/--font-body: Figtree,/.test(tokens) && /--font-display: Figtree,/.test(tokens) && /--font-mono: Figtree,/.test(tokens), "body, display, and mono stacks are Figtree");
  assert(!/DM Mono|dm-mono/i.test(tokens), "token layer does not load a second face");
  for (const file of pages) assert(!/<link\b[^>]*href="(https?:)?\/\//i.test(read(file)), `${file} links no off-site stylesheet or font`);
  for (const file of code.filter((f) => f.endsWith(".css"))) assert(!/url\(\s*["']?(https?:)?\/\/|@import\s+url/i.test(read(file)), `${file} loads no off-site font or stylesheet`);
  for (const file of pages) {
    const html = read(file);
    if (!/href="\/src\/(styles|public)\.css"/.test(html)) continue;
    assert(html.includes('<link rel="preload" href="/src/fonts/figtree-latin.woff2" as="font" type="font/woff2" crossorigin />'), `${file} preloads Figtree`);
    /* Private entry pages keep their own head; Live pages drop the second face. */
    if (!file.startsWith("m4c8q/")) assert(!/dm-mono/i.test(html), `${file} does not preload a second face`);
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

  /* Landing extreme glow stays on Crowded-red tokens — never a raw retired rgb. */
  const publicCss = read("src/public.css");
  assert(
    /\.scard\.glow-crowded\{[^}]*rgba\(var\(--sc-glow-crowded-rgb\)/.test(publicCss.replace(/\s+/g, "")),
    "landing glow-crowded uses --sc-glow-crowded-rgb",
  );
  assert(!/rgba?\(\s*233[\s,]+30[\s,]+99/.test(publicCss) && !/rgba?\(\s*74[\s,]+108[\s,]+247/.test(publicCss), "landing glow carries no retired rgb forms");

  checkCsrContrast(assert, tokens);
}
