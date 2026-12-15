/**
 * Market Health Snapshot — weekly Soft ↔ Crowded board.
 * Cells come from the vault engine. Put/Call stays Demo. Global fund,
 * hedger positioning, and NAAIM are as-of Desk proxies, not percentiles.
 * Nasdaq 5/20/50/200-day boxes use that series’ historical percentile.
 */

import { buildMarketHealth, MARKET_HEALTH_TIP } from "./market-health-engine.js";

export { MARKET_HEALTH_ROWS, MARKET_HEALTH_STATES, MARKET_HEALTH_TIP, MARKET_HEALTH_WEEKS } from "./market-health-engine.js";

const BASE = `${import.meta.env?.BASE_URL ?? "/"}data/vault/`;

const VAULT_FILES = {
  csr: "credit-spread-regime/csr.json",
  deskVol: "vol-stress/series.json",
  mag7: "mag7/oscillator.json",
  nysi: "breadth/nysi.json",
  nasi: "breadth/nasi.json",
  ncfd: "breadth/ncfd.json",
  ndtw: "breadth/ndtw.json",
  ncfi: "breadth/ncfi.json",
  ncth: "breadth/ncth.json",
  nyad: "breadth/nyad.json",
  nyhl: "breadth/nyhl.json",
  spx: "breadth/spx.json",
};

/* The Desk board uses ids; the home copy uses data-mh hooks so its ids stay home-only. */
function part(doc, name) {
  return doc.getElementById(`mh-${name}`) ?? doc.querySelector(`[data-mh="${name}"]`);
}

function el(doc, tag, className, text) {
  const node = doc.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = text;
  return node;
}

async function loadVault() {
  const entries = await Promise.all(
    Object.entries(VAULT_FILES).map(async ([key, path]) => {
      try {
        const response = await fetch(`${BASE}${path}`, { cache: "no-cache" });
        if (!response.ok) return [key, null];
        return [key, await response.json()];
      } catch {
        return [key, null];
      }
    }),
  );
  return Object.fromEntries(entries);
}

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "Mon Dec 7, 2026" for a YYYY-MM-DD session date. */
export function sessionLabel(iso) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso ?? "")) return null;
  const [year, month, day] = iso.split("-").map(Number);
  const weekday = new Date(Date.UTC(year, month - 1, day)).getUTCDay();
  return `${DAYS[weekday]} ${MONTHS[month - 1]} ${day}, ${year}`;
}

export const MARKET_HEALTH_CAPTION_TAIL =
  "Green means buy index funds or a possible bottom, grey means mid, red means crowded, don’t add. Put/Call is Demo. Global fund, hedger positioning, and NAAIM are as-of Desk proxies, not percentiles.";

/** Eyebrow and caption copy from the newest committed print on the board. */
export function marketHealthStamp(asOf) {
  const label = sessionLabel(asOf);
  if (!label) return { eye: "MARKET HEALTH SNAPSHOT · no committed print yet", caption: `Weekly Soft, Mid, and Crowded by ISO week. ${MARKET_HEALTH_CAPTION_TAIL}` };
  return {
    eye: `MARKET HEALTH SNAPSHOT · as of ${label} close CT`,
    caption: `Weekly Soft, Mid, and Crowded through the ${label} close. ${MARKET_HEALTH_CAPTION_TAIL}`,
  };
}

export function renderMarketHealth(board, doc = document) {
  const table = part(doc, "board");
  if (!table) return;
  const tip = part(doc, "tip");

  const cols = el(doc, "colgroup");
  const labelCol = el(doc, "col");
  labelCol.style.width = "var(--mh-label-w)";
  cols.append(labelCol);
  for (const _week of board.weeks) {
    const col = el(doc, "col");
    col.style.width = "var(--mh-cell)";
    cols.append(col);
  }

  const head = el(doc, "thead");
  const headRow = el(doc, "tr");
  headRow.append(el(doc, "th", "mh-label", "ISO wk"));
  for (const week of board.weeks) {
    const cell = el(doc, "th", "", `W${week}`);
    cell.scope = "col";
    headRow.append(cell);
  }
  head.append(headRow);

  const body = el(doc, "tbody");
  for (const row of board.rows) {
    const tr = el(doc, "tr");
    tr.dataset.row = row.id;
    if (row.kind) tr.dataset.kind = row.kind;
    const label = el(doc, "th", "mh-label");
    label.scope = "row";
    label.append(doc.createTextNode(row.label));
    if (row.mark) label.append(el(doc, "span", "mh-tag", row.mark));
    tr.append(label);
    for (const cell of row.cells) {
      const td = el(doc, "td");
      const box = el(doc, "span", "mh-cell");
      box.dataset.state = cell.state || "empty";
      if (cell.tip) {
        box.dataset.tip = cell.tip;
        box.setAttribute("aria-hidden", "true");
      }
      td.append(box);
      if (cell.sr) td.append(el(doc, "span", "visually-hidden", cell.sr));
      tr.append(td);
    }
    body.append(tr);
  }

  const stamp = marketHealthStamp(board.asOf);
  const caption = el(doc, "caption", "visually-hidden", stamp.caption);
  table.querySelector("caption")?.remove();
  table.append(caption, cols, head, body);
  const eye = part(doc, "eye");
  if (eye) eye.textContent = stamp.eye;

  const show = (node) => {
    if (!tip) return;
    const box = node?.closest?.("[data-tip]");
    tip.textContent = box?.dataset.tip || MARKET_HEALTH_TIP;
  };
  table.addEventListener("mouseover", (event) => show(event.target));
  table.addEventListener("mouseleave", () => show(null));
  table.addEventListener("focusin", (event) => show(event.target));
  table.addEventListener("focusout", (event) => {
    if (!table.contains(event.relatedTarget)) show(null);
  });
}

export async function mountMarketHealth(doc = document) {
  const table = part(doc, "board");
  if (!table || table.dataset.ready) return;
  table.dataset.ready = "1";
  const tip = part(doc, "tip");
  if (tip) tip.textContent = "Reading the vault…";
  let docs = {};
  try {
    docs = await loadVault();
  } catch {
    docs = {};
  }
  renderMarketHealth(buildMarketHealth(docs), doc);
  if (tip && tip.textContent === "Reading the vault…") tip.textContent = MARKET_HEALTH_TIP;
}

if (typeof document !== "undefined") {
  const boot = () => mountMarketHealth();
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
}
