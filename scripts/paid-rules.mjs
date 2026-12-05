/**
 * What never ships on Live: options-flow, Spotlight, portfolio, Vault-only and
 * analyzer-marks data. The New Today builder, the site check, and the dist scan
 * all read this one rule so they agree row for row.
 *
 * A row is paid when any of these hold:
 *   - its section, kind or type is options-flow ("options flow", "optionsflow"),
 *     flow, featured, vault, spotlight(s) or portfolio
 *   - its href points into options-flow/ (or options-flow.html), spotlights/,
 *     portfolio/ or portfolio.html, including %2D-encoded dashes and
 *     #nt-options-flow jump links
 *   - its id or title carries "$$" or the word Spotlight(s), or its summary carries "$$"
 *   - it has a summary and no title, so its kind cannot be told from what it shows
 *
 * The word portfolio in a title is not enough: bank research such as a hedge
 * fund portfolio exposure chart is public.
 */

/** Paths under a built site (dist/) or public/ that must not exist. A trailing "/" bans the directory. */
export const PAID_PATHS = ["data/new-today/inbox/", "data/flow/", "data/vault/portfolio/", "data/hub-analyzer-marks.json"];

const PAID_KINDS = new Set(["optionsflow", "flow", "featured", "vault", "spotlight", "spotlights", "portfolio"]);
const PAID_HREF = /(?:^|\/)(?:options-flow(?:\.html)?|spotlights?|portfolio(?:\.html)?)(?:[/#?]|$)|#nt-options-flow\b/i;
const PAID_LABEL = /\$\$|\bspotlights?\b/i;

const norm = (value) => String(value ?? "").toLowerCase().replace(/[^a-z]/g, "");

/** Decode %XX in an href so options%2Dflow matches options-flow. */
function hrefText(value) {
  const raw = String(value ?? "");
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
}

/** True when path is a banned paid file, a file under a banned directory, or a renamed copy of an exact paid file. */
export function isPaidPath(relPath) {
  const path = String(relPath ?? "").replace(/\\/g, "/").replace(/^\/+/, "").replace(/^(?:public|dist)\//, "");
  return PAID_PATHS.some((banned) => {
    if (banned.endsWith("/")) return path.startsWith(banned);
    if (path === banned || path.startsWith(`${banned}.`) || path.startsWith(`${banned}-`) || path.startsWith(`${banned}_`)) return true;
    const stem = banned.replace(/\.json$/i, "");
    return path === stem || path.startsWith(`${stem}.`) || path.startsWith(`${stem}-`) || path.startsWith(`${stem}_`);
  });
}

export function isPaidRow(item) {
  if (!item || typeof item !== "object" || Array.isArray(item)) return false;
  for (const key of ["section", "kind", "type"]) {
    const value = norm(item[key]);
    if (value && (PAID_KINDS.has(value) || value.includes("optionsflow") || value.includes("spotlight"))) return true;
  }
  if (PAID_HREF.test(hrefText(item.href)) || PAID_HREF.test(String(item.href ?? ""))) return true;
  if (PAID_LABEL.test(`${item.id ?? ""} ${item.title ?? ""}`) || /\$\$/.test(String(item.summary ?? ""))) return true;
  const title = String(item.title ?? item.headline ?? "").trim();
  return !title && String(item.summary ?? "").trim() !== "";
}

/** A feed-style row: something a page lists, not a config or chart object. */
export function isFeedRow(value) {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value) && ("section" in value || "publishedAt" in value) && ("title" in value || "summary" in value);
}

/** Every feed-style row anywhere inside a parsed JSON document. */
export function feedRows(doc, out = []) {
  if (Array.isArray(doc)) for (const item of doc) feedRows(item, out);
  else if (doc && typeof doc === "object") {
    if (isFeedRow(doc)) out.push(doc);
    for (const value of Object.values(doc)) if (value && typeof value === "object") feedRows(value, out);
  }
  return out;
}

/** Self-test cases shared by the builder and the check. Each entry is [row, paid?]. */
export const PAID_ROW_CASES = [
  [{ id: "a", section: "options-flow", title: "A", href: "new-today/" }, true],
  [{ id: "b", section: "options flow", title: "B", href: "new-today/" }, true],
  [{ id: "c", section: "optionsflow", title: "C", href: "new-today/" }, true],
  [{ id: "d", section: "flow", title: "D", href: "new-today/" }, true],
  [{ id: "e", section: "featured", title: "E", href: "new-today/" }, true],
  [{ id: "f", section: "vault", title: "F", href: "new-today/" }, true],
  [{ id: "g", section: "spotlights", title: "G", href: "new-today/" }, true],
  [{ id: "h", section: "portfolio", title: "H", href: "new-today/" }, true],
  [{ id: "i", section: "research", kind: "flow", title: "I", href: "new-today/" }, true],
  [{ id: "j", section: "research", title: "J", href: "options-flow.html" }, true],
  [{ id: "k", section: "research", title: "K", href: "options-flow/spotlights/#K" }, true],
  [{ id: "l", section: "positioning", title: "L", href: "vault/portfolio/" }, true],
  [{ id: "m", section: "research", title: "M Spotlight: long calls", href: "new-today/" }, true],
  [{ id: "n-spotlights", section: "research", title: "N", href: "new-today/" }, true],
  [{ id: "o", section: "research", title: "O ($$): calls bought", href: "new-today/" }, true],
  [{ id: "p", section: "research", title: "P", summary: "Featured $$ name.", href: "new-today/" }, true],
  [{ id: "q", section: "research", summary: "Puts bought on the open.", href: "new-today/" }, true],
  [{ id: "r", summary: "A ticket with no title or section." }, true],
  [{ id: "s", section: "research", title: "S", href: "options%2Dflow/" }, true],
  [{ id: "t", section: "research", title: "T", href: "#nt-options-flow" }, true],
  [{ id: "u", section: "research", title: "U", href: "portfolio.html" }, true],
  [{ id: "2026-12-04-gs-hf-net", section: "research", title: "GS: hedge fund portfolio net exposure", summary: "Bank chart of hedge fund net exposure.", href: "positioning/charts/" }, false],
  [{ id: "2026-11-16-research-chart-pack", section: "research", title: "Nov 12 weekly bank chart pack", summary: "Three cropped bank charts.", href: "positioning/charts/#chart-pack" }, false],
  [{ id: "2026-12-04-vol-stress-close", section: "positioning", title: "Vol Stress close 1.2", summary: "Session close.", href: "vol/#spot-vol-beta" }, false],
];

export const PAID_PATH_CASES = [
  ["data/new-today/inbox/2026-11-03-featured.json", true],
  ["dist/data/flow/spotlights.json", true],
  ["public/data/flow/bars/MDB.json", true],
  ["data/vault/portfolio/journal.json", true],
  ["data/vault/portfolio/schema.json", true],
  ["data/hub-analyzer-marks.json", true],
  ["data/hub-analyzer-marks.json.bak", true],
  ["data/hub-analyzer-marks-copy.json", true],
  ["data/hub-analyzer-marks.txt", true],
  ["data/flow-show/index.json", false],
  ["data/new-today.json", false],
  ["data/study-marks.json", false],
  ["data/new-today/thumbs/2026-11-15-boa-bull-bear.jpg", false],
];

/** Throws on the first case the rule gets wrong. */
export function selfTestPaidRules() {
  for (const [row, want] of PAID_ROW_CASES) {
    if (isPaidRow(row) !== want) throw new Error(`paid-row rule ${want ? "missed" : "caught"} ${JSON.stringify(row)}`);
  }
  for (const [path, want] of PAID_PATH_CASES) {
    if (isPaidPath(path) !== want) throw new Error(`paid-path rule ${want ? "missed" : "caught"} ${path}`);
  }
  return PAID_ROW_CASES.length + PAID_PATH_CASES.length;
}
