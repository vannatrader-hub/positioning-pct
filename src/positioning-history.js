/**
 * Live positioning history: the Monday desk packs, Apr 6 – Dec 7, 2026
 * (public/data/desk/positioning-history.json). Desk and bank labels only.
 *
 * The page History slider picks a Monday. The panel under the controls shows
 * that week's Desk composite, the Desk sector bars, and every section's cards
 * with the bank label, the printed value, and the card's own as-of date.
 * A held card keeps its original date. Nothing is filled in for a missing read.
 */

const DATA = `${import.meta.env?.BASE_URL ?? "/"}data/desk/positioning-history.json`;

const BUCKET_LABEL = {
  xsoft: "Extreme soft",
  "extreme soft": "Extreme soft",
  soft: "Soft",
  mid: "Neutral",
  crowded: "Crowded",
};

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function dayLabel(iso) {
  const day = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso ?? "");
  if (day) return `${MONTHS[Number(day[2]) - 1]} ${Number(day[3])}, ${day[1]}`;
  const month = /^(\d{4})-(\d{2})$/.exec(iso ?? "");
  if (month) return `${MONTHS[Number(month[2]) - 1]} ${month[1]}`;
  return "";
}

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function twoDecimals(score) {
  return (Math.round(score * 100 + 1e-9) / 100).toFixed(2);
}

function bucketText(bucket) {
  if (!bucket) return "No print";
  return BUCKET_LABEL[bucket] ?? bucket.charAt(0).toUpperCase() + bucket.slice(1);
}

function toneClass(bucket) {
  if (!bucket) return "na";
  if (bucket === "xsoft" || bucket === "extreme soft" || bucket === "soft") return "soft";
  if (bucket === "crowded") return "crowded";
  return "mid";
}

export function weekSummary(week) {
  if (!week.composite) return `Week of ${week.weekLabel} · Desk composite not printed`;
  return `Week of ${week.weekLabel} · Desk composite ${twoDecimals(week.composite.score)} ${week.composite.bucket}`;
}

function sectorList(week) {
  const wrap = el("div", "ph-sectors");
  wrap.append(el("h3", "", "Desk sector board"));
  const list = el("ul", "ph-sector-list");
  for (const bar of week.sectors) {
    const item = el("li", `ph-sector is-${toneClass(bar.bucket)}`);
    item.dataset.ticker = bar.ticker;
    const banks = bar.banks.length ? bar.banks.join(" + ") : "no bank print";
    const dates = bar.asOf.length ? ` · ${bar.asOf.map(dayLabel).join(", ")}` : "";
    item.append(
      el("span", "ph-ticker", bar.ticker),
      el("span", "ph-name", bar.short),
      el("strong", "ph-score", bar.display ?? "—"),
      el("span", "ph-bucket", bucketText(bar.bucket)),
      el("span", "ph-banks", `${banks}${dates}`),
    );
    list.append(item);
  }
  wrap.append(list);
  return wrap;
}

function sections(week) {
  const grid = el("div", "ph-sections");
  for (const section of week.sections) {
    const block = el("article", "ph-section");
    block.dataset.section = section.id;
    block.append(el("h3", "", section.title));
    if (!section.cards.length) {
      block.append(el("p", "hint", "No card filed for this week."));
      grid.append(block);
      continue;
    }
    const list = el("ul", "ph-cards");
    for (const card of section.cards) {
      const item = el("li", `ph-card is-${card.state}`);
      const head = el("p", "ph-card-head");
      head.append(el("span", "ph-bank", card.bank), el("span", "ph-card-title", card.title));
      const meta = el("p", "ph-card-meta");
      meta.append(el("span", "ph-display", card.display || "—"));
      const label = dayLabel(card.asOf);
      const when = label ? `as of ${label}` : "no date filed";
      meta.append(el("span", "ph-asof", card.state === "held" ? `held · ${when}` : when));
      item.append(head, meta);
      list.append(item);
    }
    block.append(list);
    grid.append(block);
  }
  return grid;
}

function renderWeek(host, doc, index) {
  const week = doc.weeks[index];
  host.replaceChildren();
  const head = el("div", "ph-head");
  head.append(el("h2", "", `Positioning history · week of ${week.weekLabel}`));
  head.append(el("p", "ph-summary", weekSummary(week)));
  head.append(el("p", "hint", `${doc.count} Monday weeks, ${doc.weeks[0].weekLabel} to ${doc.weeks.at(-1).weekLabel}. Desk and bank labels only. Each card keeps its own as-of date.`));
  host.append(head, sectorList(week), sections(week));
  host.dataset.week = week.week;
  host.setAttribute("aria-busy", "false");
}

async function mount() {
  const range = document.getElementById("week");
  const date = document.getElementById("history-date");
  const hint = document.getElementById("history-hint");
  const host = document.getElementById("positioning-history");
  if (!range || !host) return;
  let doc;
  try {
    const res = await fetch(DATA);
    if (!res.ok) throw new Error(`history ${res.status}`);
    doc = await res.json();
    if (doc.sku !== "positioning-history" || !Array.isArray(doc.weeks) || !doc.weeks.length) throw new Error("not a history file");
  } catch (error) {
    console.error(error);
    host.replaceChildren(el("p", "hint", "The positioning history did not load. Refresh to try again."));
    host.setAttribute("aria-busy", "false");
    return;
  }
  const last = doc.weeks.length - 1;
  const params = new URLSearchParams(location.search);
  const wanted = doc.weeks.findIndex((week) => week.week === params.get("history"));
  let index = wanted >= 0 ? wanted : last;
  range.min = "0";
  range.max = String(last);
  range.step = "1";
  if (hint) hint.textContent = `${doc.count} weeks of history, ${doc.weeks[0].weekLabel} to ${doc.weeks.at(-1).weekLabel}. Move the slider to read a Monday.`;
  const asof = document.getElementById("asof-line");
  const chartsPage = Boolean(document.getElementById("charts"));
  const paint = () => {
    const week = doc.weeks[index];
    range.value = String(index);
    range.setAttribute("aria-valuetext", `Week of ${week.weekLabel}`);
    if (date) date.textContent = week.weekLabel;
    if (chartsPage && asof) asof.textContent = `${weekSummary(week)} · Desk and bank labels`;
    renderWeek(host, doc, index);
    const url = new URL(location.href);
    if (index === last) url.searchParams.delete("history");
    else url.searchParams.set("history", week.week);
    history.replaceState(null, "", url);
  };
  range.addEventListener("input", (event) => {
    index = Math.min(last, Math.max(0, Number(event.target.value)));
    paint();
  });
  paint();
}

if (typeof document !== "undefined") {
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", mount, { once: true });
  else mount();
}
