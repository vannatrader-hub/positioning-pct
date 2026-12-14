/**
 * Desk brief: the Desk Writer's Live copy (public/data/desk/brief.json) as a
 * short narrative card. Mounts into any [data-desk-narrative] section on the
 * Dashboard desk, the Positioning charts and desk, and the Vault home. The
 * file carries copy and its original as-of dates only, never metrics or paths.
 */

const DATA = `${import.meta.env?.BASE_URL ?? "/"}data/desk/brief.json`;

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "Sat Dec 5, 2026" for a YYYY-MM-DD date; null when the date is missing. */
export function briefDate(iso, { weekday = true } = {}) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso ?? "")) return null;
  const [year, month, day] = iso.split("-").map(Number);
  const dow = new Date(Date.UTC(year, month - 1, day)).getUTCDay();
  return `${weekday ? `${DAYS[dow]} ` : ""}${MONTHS[month - 1]} ${day}, ${year}`;
}

/** "Positioning. The Desk Composite…" → { kw: "Positioning.", text: "The Desk Composite…" }. */
export function splitLead(paragraph) {
  const match = String(paragraph).match(/^([A-Z][A-Za-z0-9 ()]{1,40}\.)\s+(.+)$/s);
  if (!match || match[1].split(" ").length > 6) return { kw: "", text: String(paragraph) };
  return { kw: match[1], text: match[2] };
}

const INPUT_LABELS = [
  ["composite", "Composite"],
  ["credit", "Credit"],
  ["softVol", "Soft Vol"],
  ["breadth", "Breadth"],
];

export function inputsLine(inputs = {}) {
  return INPUT_LABELS.filter(([key]) => briefDate(inputs[key]))
    .map(([key, label]) => `${label} ${briefDate(inputs[key], { weekday: false }).replace(/, \d{4}$/, "")}`)
    .join(" · ");
}

/** The view a card renders. Throws on a file that is not the Live desk brief. */
export function briefView(doc) {
  if (doc?.sku !== "desk-brief" || !doc.title || !doc.lede) throw new Error("not a desk brief");
  const asOf = briefDate(doc.asOf);
  return {
    eyebrow: asOf ? `Desk brief · as of ${asOf}` : "Desk brief",
    title: doc.title,
    lede: doc.lede,
    changes: Array.isArray(doc.whatChanged) ? doc.whatChanged : [],
    report: (Array.isArray(doc.report) ? doc.report : []).map(splitLead),
    inputs: inputsLine(doc.inputsAsOf),
  };
}

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = text;
  return node;
}

function fold(label, body, id) {
  const details = el("details", "dnar-fold");
  details.id = id;
  const summary = el("summary", "dnar-sum");
  summary.append(el("span", "", label), el("span", "dnar-chev"));
  summary.lastChild.setAttribute("aria-hidden", "true");
  details.append(summary, body);
  return details;
}

export function renderBrief(root, view) {
  const head = el("div", "dnar-head");
  head.append(el("span", "pill dnar-pill", "Desk"), el("p", "dnar-eye", view.eyebrow));
  const title = el("h2", "dnar-title", view.title);
  title.id = `${root.id || "dnar"}-title`;
  root.setAttribute("aria-labelledby", title.id);
  const parts = [head, title, el("p", "dnar-lede", view.lede)];

  const folds = el("div", "dnar-folds");
  if (view.changes.length) {
    const list = el("ul", "dnar-list");
    for (const line of view.changes) list.append(el("li", "", line));
    folds.append(fold("What changed", list, `${title.id}-changes`));
  }
  if (view.report.length) {
    const body = el("div", "dnar-report");
    for (const { kw, text } of view.report) {
      const p = el("p");
      if (kw) p.append(el("strong", "dnar-kw", kw), document.createTextNode(" "));
      p.append(document.createTextNode(text));
      body.append(p);
    }
    folds.append(fold("Full desk read", body, `${title.id}-report`));
  }
  if (folds.childElementCount) parts.push(folds);
  if (view.inputs) parts.push(el("p", "dnar-inputs", `Inputs as of · ${view.inputs} · Desk read, not a forecast`));
  root.replaceChildren(...parts);
  root.removeAttribute("aria-busy");
}

async function mount(root) {
  if (root.dataset.ready) return;
  root.dataset.ready = "1";
  try {
    const response = await fetch(DATA, { cache: "no-cache" });
    if (!response.ok) throw new Error(`brief ${response.status}`);
    renderBrief(root, briefView(await response.json()));
  } catch (error) {
    console.error(error);
    root.replaceChildren(el("p", "hint", "The desk brief did not load. Refresh to try again."));
    root.removeAttribute("aria-busy");
  }
}

if (typeof document !== "undefined") {
  const boot = () => {
    for (const root of document.querySelectorAll("[data-desk-narrative]")) mount(root);
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
}
