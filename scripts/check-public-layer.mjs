/**
 * Public layer checks, run from check-site.mjs: the landing at /, the Dashboard at
 * /desk/, old Dashboard links forwarding to /desk/, exact hero copy, no Vault /
 * pricing / sign-in copy on public pages, no banned source names or private entry in
 * public HTML or JS, and the weekly-headline fallback.
 */
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, readdirSync, rmSync, existsSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import { PCT_RAILS } from "../src/breadth.js";
import { FILED_LINE, LANDING_ROWS, NO_READ_DECK, PACK_PRINTS, THESIS, bandOf, filedLine, landingRows, mastParts, ordinal, signalParts, todayOf, weekView, weeklyHeadline } from "../src/landing-week.js";
import { levelOf } from "../src/readings.js";
import { BANNED_PATTERNS, PUBLIC_BANNED_PATTERNS } from "./banned-names.mjs";
import { isVendorFile, vendorChunks } from "./vendor-chunks.mjs";
import { GLOW_CROWDED_MIN, GLOW_SOFT_MAX } from "../src/desk.js";
import { EXAMPLE_GUIDE, EXAMPLE_LANDING, railsPaneSvg } from "../src/rails-pane.js";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (file) => readFileSync(join(root, file), "utf8");

export const LANDING = "index.html";
export const PUBLIC_DESK = "desk/index.html";
export const HOW_TO_READ = "how-to-read/index.html";
export const PUBLIC_LAYER = [LANDING, HOW_TO_READ, PUBLIC_DESK];
export const HERO = "See what's soft. Know what's crowded.";

/* Visible copy only. Asset paths such as data/vault/... are not copy. */
const BLOCKED_COPY = /\b(vault|pricing|price plans?|checkout|subscri\w*|sign[\s-]?(in|up)|log[\s-]?in|members?(hip)?s?|paywall\w*|premium|upgrad\w*|unlock\w*|seats?|join (now|us|today))\b/i;
const MONETIZATION = /\b(free|paid|premium|subscri\w*|paywall\w*|upgrad\w*|trials?|pric(e|es|ed|ing)|members?hips?|unlock\w*)\b/i;
const BANNED = PUBLIC_BANNED_PATTERNS;
/* Report brands and outside services, scanned across every built file, data included. */
/* Every built file, private pages included: the 18 names plus the show name (the Family path is allowed off the public pages). */
const REPORT_BRANDS = [/\bflow\s+show\b/i, ...BANNED_PATTERNS];
const PRIVATE_LINK = /href="[^"]*(m4c8q|family|\bhub\b)[^"]*"/i;

/** Times the hero line reads on the page body, inline markup removed. */
function heroCount(html) {
  const body = (html.match(/<body[\s\S]*<\/body>/)?.[0] ?? html)
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<\/?(span|b|i|em|strong|a)\b[^>]*>/gi, "")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ");
  return body.split(HERO).length - 1;
}

/** The landing as it reads once This week is painted from a weekView. */
function paintedLanding(html, view) {
  const heading = view.fresh ? view.headline : view.deck;
  return html
    .replace(/(<p class="asof week-meta" id="week-meta">)[\s\S]*?(<\/p>)/, `$1${view.meta}$2`)
    .replace(/(<h2 id="week-h"[^>]*>)[\s\S]*?(<\/h2>)/, `$1${heading}$2`)
    .replace(/(<p class="lede" id="week-note">)[\s\S]*?(<\/p>)/, `$1${view.note}$2`);
}

function htmlPages(dir, prefix = "", out = []) {
  for (const name of readdirSync(dir)) {
    if (["node_modules", "dist", ".git", "public"].includes(name) || name.startsWith(".")) continue;
    const path = join(dir, name);
    if (statSync(path).isDirectory()) htmlPages(path, `${prefix}${name}/`, out);
    else if (name.endsWith(".html")) out.push(`${prefix}${name}`);
  }
  return out;
}

function textFiles(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) textFiles(path, out);
    else if (/\.(html|js|css|json|svg|txt|xml|webmanifest)$/.test(name)) out.push(path);
  }
  return out;
}

function stripTags(html) {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim();
}

/** Text a reader can see or hear: body text plus aria-label, title, alt, and meta content. */
function visibleCopy(html) {
  const attrs = [...html.matchAll(/\s(?:aria-label|title|alt|content)="([^"]*)"/g)].map((m) => m[1]);
  const title = html.match(/<title>([\s\S]*?)<\/title>/)?.[1] ?? "";
  return `${stripTags(html)} ${attrs.join(" ")} ${title}`;
}

function ids(html) {
  return [...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
}

/** Run the landing's inline hash redirect against a fake location. */
function redirectFor(script, hash) {
  let target = null;
  const location = { hash, replace: (url) => (target = url) };
  vm.runInNewContext(script, { location });
  return target;
}

export function checkPublicLayer(assert) {
  const vite = read("vite.config.js");
  const landing = read(LANDING);
  const desk = read(PUBLIC_DESK);
  const guide = read(HOW_TO_READ);

  /* Routes: / is the landing, /desk/ is the Dashboard, /how-to-read/ is new. */
  for (const file of PUBLIC_LAYER) assert(vite.includes(`"${file}"`), `vite builds ${file}`);
  assert(landing.includes('src="/src/landing.js"') && landing.includes('<header class="pub-top">'), "/ is the landing");
  assert(!landing.includes('data-pulse="pack"') && !landing.includes('id="market-health"') && !landing.includes('id="wall"'), "/ no longer carries the Dashboard");
  for (const piece of ['data-pulse="pack"', 'id="market-health"', 'id="wall"', 'class="tile-grid"', 'src="/src/vault-breadth.js"', 'class="site-footer"']) {
    assert(desk.includes(piece), `/desk/ is the Dashboard (${piece})`);
  }
  assert(/<header class="pub-top">[\s\S]*<a href="\.\/" aria-current="page">The Desk<\/a>/.test(desk), "/desk/ carries the public topbar with The Desk current");
  assert(desk.includes('href="/src/public-top.css"') && desk.includes('href="/src/styles.css"'), "/desk/ keeps the Dashboard stylesheet and adds only the scoped topbar");
  assert(!/href="(?!\.\.\/|\.\/|#|%BASE_URL%|\/src\/)[a-z]/.test(desk), "/desk/ links resolve from one level down");
  assert(!guide.includes("styles.css") && !landing.includes("styles.css"), "public pages do not load the Dashboard stylesheet");
  const topCss = read("src/public-top.css").replace(/\/\*[\s\S]*?\*\//g, "");
  const topSelectors = [...topCss.matchAll(/(^|})\s*([^{}@]+)\{/g)].flatMap((m) => m[2].split(",").map((s) => s.trim())).filter(Boolean);
  assert(topSelectors.length > 10 && topSelectors.every((sel) => /\.pub-top\b/.test(sel)), "public-top.css stays scoped under .pub-top");

  /* Old Dashboard hashes forward to /desk/. */
  const redirect = landing.match(/<script>(\(function\(\)\{var h=location\.hash[\s\S]*?)<\/script>/)?.[1] ?? "";
  assert(redirect, "landing head carries the old-hash redirect");
  const own = (redirect.match(/var own=" ([^"]*) "/)?.[1] ?? "").split(" ").filter(Boolean);
  const landingIds = ids(landing);
  assert(JSON.stringify([...own].sort()) === JSON.stringify([...landingIds].sort()), `redirect keeps exactly the landing's own anchors, got ${own}`);
  const deskIds = ids(desk);
  for (const id of deskIds) assert(!own.includes(id), `/#${id} is a Dashboard anchor and must forward to /desk/`);
  for (const id of ["wall", "pulse-pack", "market-health", "spot-vol-beta", "credit-spread-regime", "mag7", "nysi", "nasi", "ncfd", "ndtw", "ncfi", "ncth", "nyhl", "nyad", "content", "themes", "pulse-cases"]) {
    assert(redirectFor(redirect, `#${id}`) === `%BASE_URL%desk/#${id}`, `/#${id} forwards to /desk/#${id}`);
  }
  for (const id of own) assert(redirectFor(redirect, `#${id}`) === null, `/#${id} stays on the landing`);
  assert(redirectFor(redirect, "") === null, "/ with no hash stays on the landing");
  const insight = read("insight/index.html");
  assert(insight.includes("url=%BASE_URL%desk/") && insight.includes('location.replace("%BASE_URL%desk/")'), "/insight/ forwards to /desk/");
  assert(read("404.html").includes('href="%BASE_URL%desk/">← Back to Dashboard'), "404 sends Back to Dashboard to /desk/");

  /* Hero copy is exact, with the signal words in their colors. */
  const hero = landing.match(/<h1 id="hero-h">([\s\S]*?)<\/h1>/)?.[1] ?? "";
  assert(hero.replace(/<[^>]+>/g, "") === HERO, `hero reads "${hero.replace(/<[^>]+>/g, "")}"`);
  assert(hero.includes('<span class="sig-soft">soft</span>') && hero.includes('<span class="sig-crowded">crowded</span>'), "hero colors soft and crowded");
  assert(THESIS === HERO, "the standing thesis is the hero line");
  const weekStatic = landing.match(/<h2 id="week-h" class="week-deck">([\s\S]*?)<\/h2>/)?.[1] ?? "";
  assert(weekStatic === NO_READ_DECK, `before any data loads, This week shows the no-read deck, got "${weekStatic}"`);
  assert(heroCount(landing) === 1, `the hero line appears once on the static landing, got ${heroCount(landing)}`);

  /* No Vault, pricing, checkout, or sign-in copy; no private entry; no banned names; no dead in-page links. */
  for (const file of PUBLIC_LAYER) {
    const html = read(file);
    const pageIds = new Set(ids(html));
    const dead = [...html.matchAll(/href="#([^"]+)"/g)].map((m) => m[1]).filter((id) => !pageIds.has(id));
    assert(!dead.length, `${file} links to missing anchors: ${dead.map((id) => `#${id}`).join(", ")}`);
    assert(!/follow on x|follow-x|x\.com\/|twitter\.com\//i.test(html), `${file} has no X link without a confirmed handle`);
    const hit = visibleCopy(html).match(BLOCKED_COPY);
    assert(!hit, `${file} says "${hit?.[0]}"`);
    assert(!PRIVATE_LINK.test(html) && !html.includes("m4c8q"), `${file} links no private entry`);
    for (const pattern of BANNED) assert(!pattern.test(html), `${file} names ${pattern}`);
    assert(!/Mock state|data-mock|mock-switch/i.test(html), `${file} has no mock-state switch`);
    assert(!/noindex/.test(html), `${file} is indexable`);
  }
  for (const file of [LANDING, HOW_TO_READ]) {
    const html = read(file);
    const chrome = (html.match(/<header class="pub-top">[\s\S]*?<\/header>/)?.[0] ?? "") + (html.match(/<footer class="pub-foot">[\s\S]*?<\/footer>/)?.[0] ?? "");
    assert(chrome.length > 500, `${file} has the public topbar and footer`);
    const hit = stripTags(chrome).replace("does not predict prices", "").match(MONETIZATION);
    assert(!hit, `${file} chrome says "${hit?.[0]}"`);
    assert(!stripTags(chrome).includes("$"), `${file} chrome shows no $`);
    assert(html.includes('if(t!=="light"&&t!=="dark"){t="light";localStorage.setItem("p-theme",t)}'), `${file} opens light and keeps a stored dark choice`);
    const didone = [...html.matchAll(/<h[12][^>]*>([\s\S]*?)<\/h[12]>/g)].map((m) => stripTags(m[1]));
    assert(didone.every((text) => !text.includes("—")), `${file} Didone headings carry no em dash`);
  }
  for (const file of ["src/landing.js", "src/landing-week.js", "src/rails-pane.js", "src/how-to-read.js", "src/public.css", "src/public-top.css"]) {
    const text = read(file);
    const strings = (text.match(/(["'`])(?:(?!\1)[^\\]|\\.)*\1/g) ?? []).map((s) => s.replace(/data\/vault\/soft-crowded\//g, ""));
    const hit = strings.find((s) => BLOCKED_COPY.test(s));
    assert(!hit, `${file} UI copy says ${hit}`);
    for (const pattern of BANNED) assert(!pattern.test(text), `${file} names ${pattern}`);
  }
  assert(read("src/landing.js").includes('import "./theme.js"') && read("src/how-to-read.js").includes('import "./theme.js"'), "public pages wire the shared theme toggle");

  /* On the Desk: one filed print plus two Example cards. Example values never pose as prints. */
  const cards = landing.match(/<article class="scard[^"]*"[^>]*>/g) ?? [];
  assert(cards.length === 3 && (landing.match(/<span class="stamp stamp-abs">Example<\/span>/g) ?? []).length === 3, "landing keeps the filed card, two Example cards, and the Example scale specimen");
  for (const href of ["positioning/desk/#broad", "desk/#market-health", "desk/#ncfi"]) assert(landing.includes(`class="scard-link" href="${href}"`), `landing card opens ${href}`);
  for (const file of PUBLIC_LAYER) {
    const copy = visibleCopy(read(file));
    assert(!/illustrative|\bsamples?\b|\btheme [ab]\b|\bdesk [ab]\b|sample series/i.test(copy), `${file} copy says Example, not sample or a lettered placeholder`);
  }
  for (const file of [LANDING, HOW_TO_READ]) assert(read(file).includes("Example cards and How to read figures use made-up data and are not live readings."), `${file} footer names Example cards`);
  assert(landing.includes("<span>Example cards</span></div>") && guide.includes("<span>Example cards</span>"), "the as-of strips say Example cards");
  const exampleCards = landing.split(/<article class="scard/).slice(1).map((chunk) => chunk.split("</article>")[0]);
  for (const card of exampleCards.filter((chunk) => chunk.includes(">Example</span>"))) {
    assert(!/class="blur"|>Last\b|as of/i.test(card), "an Example card shows no print-like latest value or as-of");
  }
  const filedCard = exampleCards.find((chunk) => chunk.includes("data-filed-card")) ?? "";
  assert(filedCard && !filedCard.includes(">Example</span>") && PACK_PRINTS === "data/desk/cross-asset-prints.json", "the filed card is real and reads the public desk prints file");
  const deskPrints = JSON.parse(read(`public/${PACK_PRINTS}`));
  const staticValue = filedCard.match(/data-filed="value">([\d.]+)</)?.[1];
  const staticAsOf = filedCard.match(/data-filed="asof">[^<]*as of ([A-Z][a-z]{2} \d{1,2}, \d{4})</)?.[1];
  const filedMatch = deskPrints.prints.find((print) => filedLine({ ...deskPrints, prints: [print] }, print.asOf)?.asOfLabel === staticAsOf);
  assert(filedMatch && (filedMatch.crossAsset[FILED_LINE]).toFixed(2) === staticValue, `static filed card (${staticValue}, ${staticAsOf}) is a filed ${FILED_LINE} print`);
  const nov = filedLine(deskPrints, "2026-12-05");
  assert(nov.asOf === "2026-11-03" && nov.display === "0.66" && nov.level === "mid" && nov.delta === 0 && nov.priorLabel === "Oct 6, 2026", `filed line reads the Nov 3 print, got ${JSON.stringify(nov)}`);
  assert(filedLine(deskPrints, "2026-10-20").asOf === "2026-10-06" && filedLine(deskPrints, "2026-10-20").delta === null, "a print is not shown before its own date");
  assert(filedLine(deskPrints, "2026-09-01") === null && filedLine(null, "2026-12-05") === null, "no filed print, no card update");
  for (let points = 0; points <= 100; points += 1) {
    const band = bandOf(points);
    assert(band.level === levelOf(points), `landing band ${band.level} matches levelOf at ${points}`);
    assert(band.glow === (points <= GLOW_SOFT_MAX ? "soft" : points >= GLOW_CROWDED_MIN ? "crowded" : null), `landing glow matches the Desk at ${points}`);
  }
  assert([1, 2, 3, 11, 12, 13, 21, 66, 100].map(ordinal).join(" ") === "1st 2nd 3rd 11th 12th 13th 21st 66th 100th", "percentile ordinals");

  /* New Today strip: exactly one row, with the day it landed, plus See all. */
  assert(landing.includes('id="nt-rows"') && !landing.includes('class="nt-row"') && landing.includes('href="new-today/">See all of New Today'), "New Today rows come from the feed, with See all");
  assert(LANDING_ROWS === 1, "landing shows exactly one New Today row");
  const feed = JSON.parse(read("public/data/new-today.json"));
  const extra = [
    { section: "positioning", title: "A", summary: "a", href: "", publishedAt: "2026-12-04T09:00:00-06:00" },
    { section: "spx", title: "B", summary: "b", href: "spx-levels/", publishedAt: "2026-12-03T09:00:00-06:00" },
  ];
  const rows = landingRows([...feed.items, ...extra]);
  assert(rows.length === 1 && rows[0].title === "A" && rows[0].label === "Fri Dec 4, 2026" && rows[0].day === "2026-12-04" && rows[0].href === "new-today/", `landing row is the newest public row with its own date, got ${JSON.stringify(rows)}`);
  const repoRow = landingRows(feed.items)[0];
  assert(repoRow?.title === "Nov 12 weekly bank chart pack" && repoRow.label === "Mon Nov 16, 2026", `repo feed row keeps its original date, got ${JSON.stringify(repoRow)}`);
  assert(landingRows(feed.items, 50).every((row) => !/\$\$|options-flow/.test(row.href + row.title)), "the landing strip never lists Options Flow rows");

  /* Every public page has exactly one h1. Gated walls, Vault and private pages are not public pages. */
  const publicPages = htmlPages(root).filter((file) => !/^(vault|m4c8q)\//.test(file) && !read(file).includes('id="vault-wall-title"'));
  assert(publicPages.length >= 12 && PUBLIC_LAYER.every((file) => publicPages.includes(file)), `public page list ${publicPages}`);
  for (const file of publicPages) {
    const html = read(file);
    const count = (html.match(/<h1\b/g) ?? []).length;
    const rendered = count === 0 && html.includes('<div id="pack" data-public="1">') && html.includes('src="/src/vault-pack.js"');
    assert(count === 1 || rendered, `${file} has ${count} h1, needs exactly one`);
  }

  /* /desk/ does not link to itself as a button; the 390 topbar keeps its nav. */
  assert(!/class="pub-btn" href="\.\/"/.test(desk) && !desk.includes("pub-btn-full"), "/desk/ hides the Open the Desk self-link");
  const narrow = topCss.match(/@media \(max-width: 720px\) \{([\s\S]*?)\n\}/)?.[1] ?? "";
  assert(narrow && !/\.pub-nav[^{]*\{[^}]*display:\s*none/.test(narrow) && /\.pub-nav \{[^}]*flex-basis: 100%/.test(narrow), "at 390 the topbar nav wraps to its own row instead of hiding");
  for (const file of PUBLIC_LAYER) assert((read(file).match(/<nav class="pub-nav" aria-label="Main">/g) ?? []).length === 1, `${file} has one labeled main nav`);

  /* How to read: the Market Health text matches its four-row picture. */
  const mhCard = guide.split('id="softboxes"')[1]?.split("</article>")[0] ?? "";
  const mhRows = (mhCard.match(/<span>[^<]+<\/span><div class="cells">/g) ?? []).length;
  assert(mhRows === 4 && mhCard.includes("four rows: volatility, credit, breadth and big tech") && !/sentiment/i.test(mhCard), `Market Health guide text matches its ${mhRows}-row picture`);

  /* Weekly headline: the Desk's read for the current ISO week, else the thesis. */
  const freshIndex = {
    latest: "2026-12-04",
    weeks: [
      { week: "2026-12-04", isoWeek: "2026-W49", weekLabel: "Dec 4, 2026", headline: "Breadth went soft while big tech stayed crowded." },
      { week: "2026-11-27", isoWeek: "2026-W48", weekLabel: "Nov 27, 2026", headline: "An older read." },
    ],
  };
  const prints = { house: "jpm", prints: [{ asOf: "2026-11-03" }, { asOf: "2026-12-14" }] };
  const fresh = weeklyHeadline({ index: freshIndex, prints, today: "2026-12-05" });
  assert(fresh.fresh && fresh.headline === "Breadth went soft while big tech stayed crowded." && fresh.week === "2026-W49", "fresh week: the Desk's own line is the headline");
  assert(fresh.basis?.asOf === "2026-11-03", "fresh week: the basis is the latest print filed by today, with its original date");
  const freshMast = mastParts(fresh).join(" · ");
  assert(freshMast.includes("Week of Mon Nov 30, 2026") && freshMast.includes("Desk read 2026-W49") && freshMast.includes("Basis: bank print as of Tue Nov 3, 2026") && !/JPM|Morgan/.test(freshMast), `fresh mast ${freshMast}`);
  const stale = weeklyHeadline({ index: freshIndex, prints, today: "2026-12-08" });
  assert(!stale.fresh && stale.headline === THESIS && stale.week === "2026-W50" && stale.latest.weekLabel === "Dec 4, 2026", "stale week: falls back to the thesis and names the latest read's own week");
  const staleMast = mastParts(stale).join(" · ");
  assert(staleMast.includes("Latest Desk read: week of Dec 4, 2026") && !staleMast.includes("Desk read 2026-W50") && !staleMast.includes("Basis"), `stale mast ${staleMast}`);
  assert(weeklyHeadline({ index: null, today: "2026-12-05" }).headline === THESIS, "no pack index: thesis");
  assert(weeklyHeadline({ index: { latest: "2026-12-04", weeks: [{ ...freshIndex.weeks[0], headline: "  " }] }, today: "2026-12-05" }).headline === THESIS, "a blank line in the current week is not a read");
  const repoIndex = JSON.parse(read("public/data/vault/soft-crowded/index.json"));
  const repoLatest = repoIndex.weeks.find((row) => row.week === repoIndex.latest);
  const repoFresh = weeklyHeadline({ index: repoIndex, today: repoLatest.week });
  assert(repoFresh.fresh && repoFresh.headline === repoLatest.headline && repoFresh.latest.carryForward === (repoLatest.carryForward ?? null), "repo pack: its own week shows its own headline");
  const repoNow = weeklyHeadline({ index: repoIndex, today: "2026-12-05" });
  assert(!repoNow.fresh && repoNow.headline === THESIS, "repo pack on Dec 5, 2026 (no W49 read): thesis");

  /* This week never repeats the hero: no fresh read means a mono deck line, not a second headline. */
  const staleView = weekView(repoNow);
  assert(!staleView.fresh && staleView.deck === NO_READ_DECK && !("headline" in staleView), "fallback paints the no-read deck, not the thesis");
  assert(staleView.note.includes(`week of ${repoLatest.weekLabel}`) && staleView.cta.trim() === "Open the latest read", `fallback names the latest read's week and keeps its button, got "${staleView.note}"`);
  assert(heroCount(paintedLanding(landing, staleView)) === 1, "fallback: the hero line appears once on the painted landing");
  assert(!weekView(stale).note.includes(THESIS) && weekView({ ...stale, latest: null }).deck === NO_READ_DECK, "fallback copy never restates the thesis");
  const freshView = weekView(fresh);
  assert(freshView.fresh && freshView.headline === fresh.headline && !freshView.deck, "a fresh read is the This week headline");
  assert(heroCount(paintedLanding(landing, freshView)) === 1, "fresh week: the hero line appears once");
  assert(todayOf(new Date("2026-12-07T03:00:00Z")) === "2026-12-06", "the week is read on the Chicago calendar");
  assert(
    JSON.stringify(signalParts("Breadth went soft while tech stayed crowded.")) ===
      JSON.stringify([{ text: "Breadth went ", tone: null }, { text: "soft", tone: "soft" }, { text: " while tech stayed ", tone: null }, { text: "crowded", tone: "crowded" }, { text: ".", tone: null }]),
    "signal words take soft and crowded tones",
  );

  /* Nasdaq sample panes draw the live rails. */
  assert(JSON.stringify(PCT_RAILS) === "[20,40,60,80]", "live PCT_RAILS are 20, 40, 60, 80");
  assert(read("src/rails-pane.js").includes('import { PCT_RAILS } from "./breadth.js"'), "sample panes import PCT_RAILS from breadth.js");
  for (const values of [EXAMPLE_LANDING, EXAMPLE_GUIDE]) {
    const svg = railsPaneSvg({ values, id: "t" });
    assert(JSON.stringify([...svg.matchAll(/data-rail="(\d+)"/g)].map((m) => Number(m[1]))) === JSON.stringify(PCT_RAILS), "sample pane rails match PCT_RAILS");
    assert(values.every((v) => v >= 0 && v <= 100), "sample pane stays on 0 to 100");
  }
  assert(landing.includes('data-rails-pane="landing"') && guide.includes('data-rails-pane="guide"'), "landing and How to read mount the rails pane");
  assert(guide.includes("Four rails: 20, 40, 60, 80.") && (guide.match(/class="rcard"/g) ?? []).length === 7, "How to read keeps seven cards and names the four rails");

  /* Built output: public HTML and every JS/CSS chunk it loads. */
  const outDir = mkdtempSync(join(tmpdir(), "pct-public-"));
  try {
    const built = spawnSync(process.execPath, [join(root, "node_modules/vite/bin/vite.js"), "build", "--outDir", outDir, "--emptyOutDir", "--manifest", "--logLevel", "error"], { cwd: root, encoding: "utf8" });
    assert(built.status === 0, `public layer build failed: ${built.stderr}`);
    const vendor = vendorChunks(outDir);
    for (const file of PUBLIC_LAYER) {
      const path = join(outDir, file);
      assert(existsSync(path), `build writes ${file}`);
      if (!existsSync(path)) continue;
      const html = readFileSync(path, "utf8");
      const seen = new Set();
      const queue = [...html.matchAll(/(?:src|href)="\/positioning-pct\/(assets\/[^"]+\.(?:js|css))"/g)].map((m) => m[1]);
      while (queue.length) {
        const asset = queue.pop();
        if (seen.has(asset)) continue;
        seen.add(asset);
        const text = readFileSync(join(outDir, asset), "utf8");
        for (const m of text.matchAll(/["'](?:\.\/|\/positioning-pct\/assets\/)([\w.-]+\.(?:js|css))["']/g)) queue.push(`assets/${m[1]}`);
      }
      assert(seen.size > 0, `${file} loads built assets`);
      for (const [where, text] of [[file, html], ...[...seen].filter((asset) => !vendor.has(asset)).map((asset) => [asset, readFileSync(join(outDir, asset), "utf8")])]) {
        for (const pattern of BANNED) assert(!pattern.test(text), `built ${file} → ${where} names ${pattern}`);
      }
      assert(!PRIVATE_LINK.test(html), `built ${file} links no private entry`);
    }
    for (const path of textFiles(outDir).filter((file) => !isVendorFile(outDir, file, vendor))) {
      const text = readFileSync(path, "utf8");
      const brand = REPORT_BRANDS.find((pattern) => pattern.test(text));
      assert(!brand, `built ${path.slice(outDir.length + 1)} names ${brand}`);
    }
    const builtLanding = existsSync(join(outDir, LANDING)) ? readFileSync(join(outDir, LANDING), "utf8") : "";
    assert(builtLanding.includes('location.replace("/positioning-pct/desk/"+location.hash)'), "built landing forwards old hashes under the Pages base");
    assert(builtLanding.match(/<h1 id="hero-h">([\s\S]*?)<\/h1>/)?.[1].replace(/<[^>]+>/g, "") === HERO, "built landing keeps the exact hero line");
  } finally {
    rmSync(outDir, { recursive: true, force: true });
  }
}
