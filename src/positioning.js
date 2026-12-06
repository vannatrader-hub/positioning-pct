import { CANON, SECTORS, SOURCES, WEEKS, buildReading, ordinal } from "./readings.js";
import softVolSeries from "../public/data/vault/soft-vol/series.json" with { type: "json" };
import softVolLatest from "../public/data/vault/soft-vol/latest.json" with { type: "json" };
import { formatSigned, liveRead } from "./soft-vol.js";
import { renderStudy } from "./study.js";
import { latestSectorPrint, sectorLists } from "./desk-sector-print.js";
import { compositeOverall, compositeSectors } from "./desk-composite.js";
import { HOUSES, INDICATORS, SECTIONS, leanOf, median, readFiled, readMonitorLine, readMonitorPrint } from "./desk.js";
import crossAssetPrints from "../public/data/desk/cross-asset-prints.json" with { type: "json" };
import { crossAssetPrint } from "./basis-prints.js";
import { APPROX } from "./bank-prints.js";

const CROSS_ASSET_PRINT = crossAssetPrint(crossAssetPrints);

/** Bank print cards (`src/bank-reads-*.js`): dated prints, never a desk week. */
const BANK_READS = Object.values(import.meta.glob("./bank-reads-*.js", { eager: true })).flatMap((mod) => mod.BANK_READS ?? []);

/** Bank cards sit after the indicator they name in `after`, or at the end of their section. */
function withBankReads(reads) {
  const out = [...reads];
  for (const read of BANK_READS) {
    const at = read.after ? out.findIndex((item) => item.id === read.after) : -1;
    if (at >= 0) out.splice(at + 1, 0, read);
    else out.push(read);
  }
  return out;
}

const STORAGE_KEY = "positioning-pct-source";

const state = {
  source: "all",
  weekIndex: WEEKS.length - 1,
  windowWeeks: 4,
  sector: "XLF",
};

const shells = new Map();

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function readStoredSource() {
  try {
    return localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

function storeSource(sourceId) {
  try {
    localStorage.setItem(STORAGE_KEY, sourceId);
  } catch {
    /* The page still works when storage is blocked. */
  }
}

function readState() {
  const params = new URLSearchParams(location.search);
  const requested = params.get("source") || readStoredSource();
  state.source = SOURCES.some((source) => source.id === requested) ? requested : "all";

  const weekIndex = WEEKS.indexOf(params.get("week") || "");
  state.weekIndex = weekIndex >= 0 ? weekIndex : WEEKS.length - 1;

  state.windowWeeks = params.get("window") === "8" ? 8 : 4;

  const sector = (params.get("sector") || "XLF").toUpperCase();
  state.sector = CANON.includes(sector) ? sector : "XLF";

  const range = document.getElementById("week");
  range.min = "0";
  range.max = String(WEEKS.length - 1);
  range.value = String(state.weekIndex);
}

function remember() {
  storeSource(state.source);
  const url = new URL(location.href);
  url.searchParams.set("source", state.source);
  url.searchParams.set("week", WEEKS[state.weekIndex]);
  url.searchParams.set("window", String(state.windowWeeks));
  url.searchParams.set("sector", state.sector);
  history.replaceState(null, "", url);
}

function feature(ticker) {
  state.sector = ticker;
  remember();
  paint();
}

function pinLeft(points) {
  return Math.min(98, Math.max(2, points));
}

function chartIcon() {
  const wrap = el("span", "chart-icon");
  wrap.innerHTML =
    '<svg viewBox="0 0 32 32" aria-hidden="true"><rect x="5" y="17" width="5.5" height="10" rx="1.4" fill="var(--chart-cat-3, #8a97a3)"/><rect x="13.2" y="11" width="5.5" height="16" rx="1.4" fill="var(--chart-cat-2, #5a6f80)"/><rect x="21.4" y="5" width="5.5" height="22" rx="1.4" fill="var(--chart-cat-1, #2c3a47)"/></svg>';
  return wrap;
}

function zones() {
  const track = el("div", "sc-track");
  for (const zone of ["z-soft", "z-mid", "z-crowd"]) track.append(el("i", `z ${zone}`));
  return track;
}

/** The Soft ↔ Crowded bar: zoned track, a marker at the percentile, labelled ends, caption below. */
function bar({ pct, caption, ends = ["Soft", "Crowded"], crowded = false, label }) {
  const root = el("div", "sc");
  if (crowded) root.classList.add("is-crowded");
  root.setAttribute("role", "img");
  root.setAttribute("aria-label", label ?? `${caption}. ${ends[0]} on the left, ${ends[1]} on the right.`);

  const line = el("div", "sc-line");
  const wrap = el("div", "sc-track-wrap");
  const left = `${pinLeft(pct)}%`;

  const pin = el("i", "sc-pin");
  pin.style.left = left;
  pin.setAttribute("aria-hidden", "true");
  wrap.append(pin, zones(), el("div", "sc-caption", caption));

  line.append(el("span", "sc-end", ends[0]), wrap, el("span", "sc-end", ends[1]));
  root.append(line);
  return root;
}

function isCrowdedSector(sector) {
  return String(sector.level ?? "").toLowerCase() === "crowded";
}

const SECTOR_PRINT = latestSectorPrint();
const COMPOSITE = compositeOverall();
const COMPOSITE_SECTORS = compositeSectors();

/** Sector cards from the sanitized desk composite. Blank stays blank. */
function sectorReading() {
  const byTicker = new Map(COMPOSITE_SECTORS.map((sector) => [sector.ticker, sector]));
  const sectors = {};
  for (const meta of SECTORS) {
    const row = byTicker.get(meta.ticker);
    if (!row || row.noVerifiedRead || !row.available) {
      sectors[meta.ticker] = {
        ...meta,
        available: false,
        points: null,
        display: "—",
        unavailable: "No verified read",
        noVerifiedRead: true,
        lowConfidence: false,
        singleBank: false,
        banks: [],
        asOfLabel: "",
      };
      continue;
    }
    const ile = Number.isFinite(row.points) ? `${ordinal(row.points)} %ile` : "";
    sectors[meta.ticker] = {
      ...meta,
      available: true,
      points: row.points,
      display: row.display || "—",
      level: row.bucket,
      tone: row.tone,
      ile,
      caption: [ile, row.bucket].filter(Boolean).join(" · "),
      lowConfidence: row.lowConfidence,
      singleBank: row.singleBank,
      banks: row.banks,
      asOfLabel: row.asOfLabel,
      noVerifiedRead: false,
    };
  }
  return {
    filed: true,
    asOf: COMPOSITE?.asOf ?? null,
    asOfLabel: COMPOSITE?.asOfLabel ?? "",
    sourceLabel: "Desk",
    noNewInput: Boolean(COMPOSITE?.noNewInput),
    heldFromLabel: COMPOSITE?.heldFromLabel ?? "",
    sectors,
  };
}

function statusPill(text, tone) {
  const status = el("p", `status lv-${tone}`);
  const dot = el("i");
  dot.setAttribute("aria-hidden", "true");
  status.append(dot, document.createTextNode(text));
  return status;
}

/** Three columns on the Soft ↔ Crowded composite scale. */
export const BUCKETS = [
  { level: "Soft", title: "Soft", range: "score < 0.40", tone: "soft" },
  { level: "Neutral", title: "Neutral", range: "0.40 – 0.66", tone: "mid" },
  { level: "Crowded", title: "Crowded", range: "0.67 and up", tone: "crowded" },
];

function missingRow(sector) {
  const row = el("div", "bucket-miss");
  row.dataset.ticker = sector.ticker;
  row.setAttribute("aria-label", `${sector.ticker} has no reading: ${sector.unavailable}.`);
  const id = el("span", "map-id");
  id.append(el("strong", "", sector.ticker), el("span", "", sector.short));
  row.append(id, statusPill(sector.unavailable || "No verified read", "none"));
  return row;
}

function flagChips(sector) {
  const wrap = el("p", "sector-flags");
  if (sector.lowConfidence) wrap.append(el("span", "flag-chip", "Low confidence"));
  if (sector.singleBank) wrap.append(el("span", "flag-chip", "Single bank"));
  if (sector.banks?.length) wrap.append(el("span", "flag-chip is-banks", sector.banks.join(" · ")));
  return wrap.childNodes.length ? wrap : null;
}

function sectorCard(sector, selected) {
  const card = el("article", "card is-compact");
  card.dataset.ticker = sector.ticker;
  const crowded = isCrowdedSector(sector);
  if (crowded) card.classList.add("is-crowded");
  if (selected) card.classList.add("is-on");

  const top = el("div", "card-top");
  const ident = el("button", "feature ident");
  ident.type = "button";
  ident.title = sector.name;
  ident.setAttribute("aria-pressed", selected ? "true" : "false");
  const asOf = sector.asOfLabel || COMPOSITE?.asOfLabel || "";
  ident.setAttribute(
    "aria-label",
    `${sector.ticker}, ${sector.name}, score ${sector.display}, ${sector.level}${asOf ? `, as of ${asOf}` : ""}.`,
  );
  const names = el("span");
  names.append(el("span", "ticker", sector.ticker), el("span", "fund", sector.short));
  ident.append(chartIcon(), names);
  ident.addEventListener("click", () => feature(sector.ticker));
  top.append(ident);

  const body = el("div", "card-body");
  const figure = el("div", "figure");
  figure.append(
    el("p", "pct", sector.display),
    el("p", "pct-kicker", "composite score"),
    statusPill(sector.level, sector.tone),
  );
  const flags = flagChips(sector);
  body.append(
    figure,
    bar({
      pct: sector.points,
      caption: sector.caption,
      crowded,
      label: `${sector.ticker}, ${sector.caption}. Soft on the left, crowded on the right.`,
    }),
  );
  if (flags) body.append(flags);
  if (sector.asOfLabel) body.append(el("p", "mon-asof sector-card-asof", `As of ${sector.asOfLabel}`));
  body.addEventListener("click", () => feature(sector.ticker));

  card.append(top, body);
  return card;
}

function bucketColumn(bucket, sectors, lead) {
  const col = el("section", `bucket is-${bucket.tone}`);
  col.setAttribute("aria-label", `${bucket.title}, ${bucket.range}`);
  const head = el("header", "bucket-head");
  const title = el("div", "bucket-title");
  title.append(el("h3", "", bucket.title), el("span", "bucket-range", bucket.range));
  head.append(title, el("span", "bucket-count", String(sectors.length)));
  col.append(head);
  if (!sectors.length) col.append(el("p", "bucket-empty", "None"));
  for (const sector of sectors) col.append(sectorCard(sector, sector.ticker === lead));
  return col;
}

function mapRow(sector) {
  const on = sector.ticker === state.sector;
  const button = el("button", on ? "map-row is-on" : "map-row");
  if (isCrowdedSector(sector)) button.classList.add("is-crowded");
  button.type = "button";
  button.setAttribute("aria-pressed", on ? "true" : "false");
  button.addEventListener("click", () => feature(sector.ticker));

  const id = el("span", "map-id");
  id.append(el("strong", "", sector.ticker), el("span", "", sector.short));

  const track = el("span", "map-track");
  const lane = el("span", "map-zones");
  for (const zone of ["z-soft", "z-mid", "z-crowd"]) lane.append(el("i", `z ${zone}`));
  const pin = el("i", "sc-pin");
  pin.style.left = `${pinLeft(sector.points)}%`;
  pin.setAttribute("aria-hidden", "true");
  track.append(lane, pin);
  const barCell = el("span", "map-bar");
  barCell.append(track);

  const stat = el("span", "map-stat");
  stat.append(el("strong", "", sector.ile));
  stat.append(el("span", "regime", sector.level));

  button.append(id, barCell, stat);
  button.setAttribute(
    "aria-label",
    `${sector.ticker} ${sector.short}, ${sector.ile}, ${sector.level}${sector.asOfLabel ? `, as of ${sector.asOfLabel}` : ""}`,
  );
  return button;
}

function approxTag() {
  return el("span", "approx", APPROX);
}

/** Row value text; an axis estimate carries its approx. tag, a blank stays blank. */
function rowValue(item, className = "row-value") {
  const value = el("span", className, item.text ?? "");
  if (item.approx) value.append(approxTag());
  if (item.blank) value.classList.add("is-blank");
  return value;
}

function divergeTrack(value, max, className = "row-track is-diverge") {
  const track = el("span", className);
  track.append(el("i", "row-zero"));
  if (Number.isFinite(value)) {
    const fill = el("i", value < 0 ? "row-fill is-neg" : "row-fill");
    const width = Math.min(50, (Math.abs(value) / max) * 50);
    fill.style.width = `${width}%`;
    fill.style.left = value < 0 ? `${50 - width}%` : "50%";
    track.append(fill);
  }
  return track;
}

/** One track with labelled marks and a pin, e.g. a buy / sell threshold band or a 0–10 length scale. */
function scaleBlock(rows) {
  const block = el("div", "rows rows-scale");
  const span = rows.max - rows.min;
  const at = (value) => `${Math.min(100, Math.max(0, ((value - rows.min) / span) * 100))}%`;
  const track = el("div", "scale-track");
  track.setAttribute("role", "img");
  track.setAttribute("aria-label", rows.label);
  for (const zone of rows.zones ?? []) {
    const band = el("i", `scale-zone is-${zone.tone}`);
    band.style.left = at(zone.from);
    band.style.width = `calc(${at(zone.to)} - ${at(zone.from)})`;
    track.append(band);
  }
  for (const mark of rows.marks) {
    const tick = el("i", "scale-mark");
    tick.style.left = at(mark.value);
    track.append(tick);
  }
  if (rows.pin) {
    const pin = el("i", "sc-pin");
    pin.style.left = at(rows.pin.value);
    track.append(pin);
  }
  const ends = el("div", "scale-ends");
  ends.setAttribute("aria-hidden", "true");
  ends.append(el("span", "", rows.ends[0]), el("span", "", rows.ends[1]));
  block.append(track, ends);
  const legend = el("div", "rows rows-text scale-legend");
  for (const item of [rows.pin, ...rows.marks].filter(Boolean)) {
    const row = el("div", "row");
    row.append(el("span", "row-label", item.label), rowValue(item));
    legend.append(row);
  }
  block.append(legend);
  return block;
}

/** Plain table: a header row, then one row per item. Blank cells stay blank. */
function tableBlock(rows) {
  const wrap = el("div", "rows rows-table");
  const table = el("table", "btable");
  if (rows.caption) {
    const caption = el("caption", "visually-hidden", rows.caption);
    table.append(caption);
  }
  const head = el("tr");
  for (const [index, column] of rows.columns.entries()) {
    const th = el("th", index ? "is-num" : "", column);
    th.scope = "col";
    head.append(th);
  }
  const thead = el("thead");
  thead.append(head);
  const tbody = el("tbody");
  let section = null;
  for (const item of rows.items) {
    if (item.section && item.section !== section) {
      section = item.section;
      const tr = el("tr", "btable-section");
      const td = el("th", "", section);
      td.colSpan = rows.columns.length;
      td.scope = "rowgroup";
      tr.append(td);
      tbody.append(tr);
    }
    const tr = el("tr");
    const label = el("th", "", item.label);
    label.scope = "row";
    tr.append(label);
    for (const value of item.cells) {
      const td = el("td", value.tone ? `is-num t-${value.tone}` : "is-num");
      td.append(rowValue(value, "btable-value"));
      tr.append(td);
    }
    tbody.append(tr);
  }
  table.append(thead, tbody);
  wrap.append(table);
  return wrap;
}

function rowsBlock(rows) {
  if (rows.kind === "scale") return scaleBlock(rows);
  if (rows.kind === "table") return tableBlock(rows);
  const list = el("div", `rows rows-${rows.kind}`);
  if (rows.legend) {
    const legend = el("div", "row rows-legend");
    legend.setAttribute("aria-hidden", "true");
    legend.append(el("span", "row-label", ""), ...rows.legend.map((name, index) => el("span", `rows-key k-${index}`, name)));
    list.append(legend);
  }
  for (const item of rows.items) {
    const row = el("div", "row");
    row.append(el("span", "row-label", item.label));
    if (rows.kind === "fill") {
      const track = el("span", "row-track");
      const fill = el("i", "row-fill");
      fill.style.width = `${Math.min(100, (item.value / rows.max) * 100)}%`;
      track.append(fill);
      row.append(track);
    } else if (rows.kind === "diverge") {
      row.append(divergeTrack(item.value, rows.max));
    } else if (rows.kind === "pairs") {
      const tracks = el("span", "row-pairs");
      const values = el("span", "row-pair-values");
      for (const [index, bar] of item.bars.entries()) {
        tracks.append(divergeTrack(bar.value, rows.max, `row-track is-diverge k-${index}`));
        values.append(rowValue(bar));
      }
      row.append(tracks, values);
      if (item.aria) row.setAttribute("aria-label", item.aria);
      list.append(row);
      continue;
    }
    row.append(rowValue(item));
    list.append(row);
  }
  return list;
}

function themeCard(read, className) {
  const card = el("article", `${className} sc-card`);
  card.dataset.id = read.id;
  card.dataset.house = read.house;
  if (read.extreme) card.dataset.extreme = read.extreme;
  return card;
}

function printStamp(print) {
  const stamp = el("p", "mon-asof");
  stamp.append(el("strong", "", print.stamp ?? `As of ${print.asOfLabel}`));
  return stamp;
}

function monitorCard(read, top) {
  const card = themeCard(read, read.print ? "icard is-monitor is-print" : "icard is-monitor");
  if (read.hideChange) card.classList.add("is-nochange");

  const head = el("div", "icard-head");
  head.append(el("h3", "icard-title", read.title), el("p", "icard-sub", read.sub));
  if (read.print) head.append(printStamp(read.print));

  const scale = el("div", "mon-row mon-scale");
  scale.setAttribute("aria-hidden", "true");
  const ends = el("span", "mon-ends");
  const [low, high] = read.bounds ?? [" · min 0", " · max 1"];
  for (const [word, bound] of [["Soft", low], ["Crowded", high]]) {
    const end = el("span", "", word);
    end.append(el("span", "mon-end-bound", bound));
    ends.append(end);
  }
  const changeHead = read.print ? read.print.changeLabel ?? "" : `vs ${state.windowWeeks === 8 ? 8 : 4} wks`;
  scale.append(el("span", "", read.assetHead ?? "Asset"), ends, el("span", "", read.print ? read.print.asOfShort : "Current"));
  if (!read.hideChange) scale.append(el("span", "", changeHead));

  const list = el("div", "mon-list");
  list.append(scale);
  for (const asset of read.assets) {
    const row = el("div", asset.tone === "crowded" ? "mon-row is-crowded" : "mon-row");
    row.dataset.asset = asset.label;
    row.setAttribute("role", "img");
    const changeAria = read.print
      ? asset.delta === null || !read.print.changeLabel
        ? "no change shown"
        : `${read.print.changeLabel} ${asset.delta > 0 ? "+" : asset.delta < 0 ? "−" : ""}${Math.abs(asset.delta)} pts`
      : "";
    row.setAttribute(
      "aria-label",
      read.print
        ? `${asset.label}: percentile ${asset.display}, ${asset.level}, as of ${read.print.asOfLabel}${read.hideChange ? "" : `, ${changeAria}`}`
        : `${asset.label}: current percentile ${asset.display}`,
    );
    const track = el("span", "map-track");
    const lane = el("span", "map-zones");
    for (const zone of ["z-soft", "z-mid", "z-crowd"]) lane.append(el("i", `z ${zone}`));
    const pin = el("i", "sc-pin");
    pin.style.left = `${pinLeft(asset.pct)}%`;
    track.append(lane, pin);
    const delta =
      asset.delta === null || (read.print && !read.print.changeLabel)
        ? "—"
        : asset.delta > 0
          ? `▲ ${asset.delta}`
          : asset.delta < 0
            ? `▼ ${Math.abs(asset.delta)}`
            : read.print
              ? "0"
              : "·";
    row.append(el("span", "mon-label", asset.label), track, el("strong", `mon-value t-${asset.tone}`, asset.display));
    if (!read.hideChange) row.append(el("span", "mon-delta", delta));
    list.append(row);
  }

  const foot = el("div", "icard-foot");
  if (read.latestNote) foot.append(el("p", "icard-latest", read.latestNote));
  for (const note of read.notes ?? []) foot.append(el("p", "icard-note", note));
  card.append(top, head, list, foot);
  return card;
}

function indicatorCard(read) {
  const top = el("div", "icard-top");
  const house = HOUSES[read.house] ?? read.houseLabel;
  top.append(el("span", `house h-${read.house}`, house));
  if (read.basis !== house) top.append(el("span", "basis", read.basis));
  if (read.assets) return monitorCard(read, top);

  const card = themeCard(read, read.print ? "icard is-print" : "icard");

  const head = el("div", "icard-head");
  head.append(el("h3", "icard-title", read.title), el("p", "icard-sub", read.sub));
  if (read.print) head.append(printStamp(read.print));

  const figure = el("div", "icard-figure");
  const value = el("p", "ivalue", read.value);
  if (read.unit) value.append(el("span", "iunit", read.unit));
  if (read.approx) value.append(approxTag());
  figure.append(value);
  if (read.pill) figure.append(statusPill(read.pill, read.tone));

  card.append(top, head, figure);
  if (Number.isFinite(read.pct)) {
    card.append(
      bar({
        pct: read.pct,
        caption: read.caption,
        ends: read.ends,
        crowded: read.tone === "crowded",
        label: `${read.title}: ${read.value} ${read.unit}, ${read.caption}. ${read.ends[0]} on the left, ${read.ends[1]} on the right.`,
      }),
    );
  }
  for (const rows of [read.rows, ...(read.moreRows ?? [])].filter(Boolean)) {
    if (rows.title) card.append(el("p", "rows-title", rows.title));
    card.append(rowsBlock(rows));
  }

  const foot = el("div", "icard-foot");
  if (read.change) foot.append(el("p", "icard-change", read.change));
  if (read.latestNote) foot.append(el("p", "icard-latest", read.latestNote));
  for (const note of read.notes ?? []) foot.append(el("p", "icard-note", note));
  card.append(foot);
  return card;
}

function chartLink(id, text) {
  const link = el("a", "panel-link", `${text} →`);
  link.href = `../charts/#${id}`;
  return link;
}

function gaugePanel(reading) {
  const live = liveRead(softVolSeries, softVolLatest);
  const panel = el("div", "panel gauge");
  panel.dataset.house = "desk";

  const top = el("div", "icard-top");
  top.append(el("span", "house h-desk", HOUSES.desk), el("span", "method-pill", "VIX − HV20"));

  const main = el("div", "gauge-main");
  const left = el("div");
  left.append(el("h3", "icard-title", "Soft Vol ↔ Stretched"));
  const num = el("p", "vol-num", live.display);
  num.id = "vol-value";
  num.append(el("span", "pts", "pts"));
  left.append(num);
  const name = el("p", `vol-name is-${live.tone}`, live.bucket);
  name.id = "vol-name";
  left.append(name);
  left.append(el("p", "series-break", `${live.sessionLabel} cash close`));

  const right = el("div");
  const labels = el("div", "g-labels");
  labels.append(el("span", "", "Soft vol"), el("span", "", "Fair"), el("span", "", "Stretched"));
  const track = el("div", "g-track");
  track.id = "g-track";
  track.setAttribute("role", "img");
  track.setAttribute(
    "aria-label",
    `${live.bucket}, ${live.display} points. Scale −5 to +15. Soft vol on the left, stretched on the right.`,
  );
  const lane = el("div", "g-zones");
  const zones = [
    ["z-soft", live.zone.soft],
    ["z-mid", live.zone.fair],
    ["z-crowd", live.zone.stretched],
  ];
  for (const [zone, weight] of zones) {
    const mark = el("i", `z ${zone}`);
    mark.style.flex = `${weight} 1 0`;
    lane.append(mark);
  }
  const pin = el("i", "sc-pin");
  pin.id = "vol-pin";
  pin.style.left = `${Math.min(98, Math.max(2, live.position * 100))}%`;
  track.append(lane, pin);
  const scale = el("div", "g-scale");
  scale.append(el("span", "", "−5"), el("span", "", "0"), el("span", "", "+15"));
  right.append(labels, track, scale);

  main.append(left, right);

  const prior = reading.volTenths / 10;
  const copy = el("div", "gauge-copy");
  copy.append(
    el("p", "", "Soft Vol means the VIX close is below 20-day realized vol. Stretched means the VIX close is above it. Fair is within 0.4 points of zero."),
    el("p", "", `${live.seriesBreakLabel}. VIX ${Number(live.vix).toFixed(2)} minus HV20 ${Number(live.hv20).toFixed(2)}. Scale −5 to +15.`),
    el("p", "", `Week of ${reading.weekLabel} Desk blend ${formatSigned(prior)} · ${reading.volName}. That weekly blend stays filed.`),
  );

  panel.append(top, main, copy, chartLink("soft-vol", "Open the Soft Vol ↔ Stretched chart"));
  return panel;
}

function emptyNote(sourceId) {
  const label = SOURCES.find((source) => source.id === sourceId)?.label ?? sourceId;
  return el("p", "empty", `No ${label} reads in this section yet. Switch the source to All to see the full desk.`);
}

function buildShells() {
  const root = document.getElementById("desk");
  const nav = document.getElementById("secnav-links");

  for (const [index, section] of SECTIONS.entries()) {
    const shell = el("section", "desk-section");
    shell.id = section.id;
    shell.setAttribute("aria-labelledby", `${section.id}-title`);

    const head = el("div", "section-head");
    const titleRow = el("div", "section-title-row");
    const num = el("span", "section-num", String(index + 1).padStart(2, "0"));
    const title = el("h2", "", section.title);
    title.id = `${section.id}-title`;
    const count = el("span", "section-count");
    titleRow.append(num, title, count);
    head.append(titleRow, el("p", "hint", section.blurb));

    const body = el("div", "section-body");
    shell.append(head, body);
    root.append(shell);
    shells.set(section.id, { shell, body, count });

    const link = el("a", "", section.nav);
    link.href = `#${section.id}`;
    link.dataset.target = section.id;
    nav.append(link);
  }

  const study = el("a", "", "Study");
  study.href = "#study";
  study.dataset.target = "study";
  nav.append(study);
}

function watchSections() {
  const links = [...document.querySelectorAll("#secnav-links a")];
  const targets = links.map((link) => document.getElementById(link.dataset.target)).filter(Boolean);
  const header = document.querySelector(".topbar");
  let currentId = "";
  let queued = false;

  const update = () => {
    queued = false;
    const line = header.getBoundingClientRect().bottom + 24;
    let current = targets[0];
    for (const target of targets) {
      if (target.getBoundingClientRect().top <= line) current = target;
    }
    if (current.id === currentId) return;
    currentId = current.id;
    for (const link of links) {
      const on = link.dataset.target === currentId;
      link.classList.toggle("is-current", on);
      if (on) link.setAttribute("aria-current", "true");
      else link.removeAttribute("aria-current");
    }
    const active = links.find((link) => link.dataset.target === currentId);
    const strip = active.parentElement;
    strip.scrollTo({ left: active.offsetLeft - strip.clientWidth / 2 + active.clientWidth / 2, behavior: "smooth" });
  };

  const schedule = () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(update);
  };
  addEventListener("scroll", schedule, { passive: true });
  addEventListener("resize", schedule);
  update();
}

function sectionCount(reads, extra = 0) {
  const total = reads.length + extra;
  if (!total) return "";
  const byHouse = {};
  for (const read of reads) {
    const house = HOUSES[read.house] ?? read.houseLabel;
    byHouse[house] = (byHouse[house] ?? 0) + 1;
  }
  const parts = Object.entries(byHouse).map(([house, n]) => `${house} ${n}`);
  return `${total} read${total === 1 ? "" : "s"}${parts.length ? ` · ${parts.join(" · ")}` : ""}`;
}

function featuredTicker(reading) {
  return reading.sectors[state.sector]?.available ? state.sector : "XLF";
}

function renderSectors(body, reading, reads, count) {
  const bar = el("div", "sector-bar");
  const stamp = el("p", "mon-asof sector-asof", reading.asOfLabel ? `As of ${reading.asOfLabel}` : "");
  stamp.id = "sector-asof";
  if (reading.asOf) stamp.dataset.asof = reading.asOf;
  const note = el(
    "p",
    "hint sector-source",
    "Sector cards read the Desk Soft ↔ Crowded composite. The large number is the composite score; chips mark low confidence, a single bank, and contributing bank labels.",
  );
  note.id = "cards-blurb";
  bar.append(stamp, note);
  if (reading.noNewInput) {
    bar.append(
      el(
        "p",
        "hint sector-held",
        reading.heldFromLabel ? `No new input · held from ${reading.heldFromLabel}` : "No new input",
      ),
    );
  }
  body.replaceChildren(bar);

  const printed = CANON.filter((ticker) => reading.sectors[ticker].available);
  if (reading.filed) {
    const lead = featuredTicker(reading);
    const missing = CANON.filter((ticker) => !reading.sectors[ticker].available);
    const cards = el("div", "bucket-grid");
    cards.id = "cards";
    for (const bucket of BUCKETS) {
      const inBucket = printed
        .map((ticker) => reading.sectors[ticker])
        .filter((sector) => sector.level === bucket.level)
        .sort((a, b) => a.points - b.points || a.ticker.localeCompare(b.ticker));
      cards.append(bucketColumn(bucket, inBucket, lead));
    }
    body.append(cards);
    if (missing.length) {
      const unprinted = el("div", "bucket-missing");
      unprinted.append(el("span", "bucket-missing-label", "No verified read"), ...missing.map((ticker) => missingRow(reading.sectors[ticker])));
      body.append(unprinted);
    }
  }
  if (reads.length) {
    const extras = el("div", "icard-grid subblock");
    extras.append(...reads.map(indicatorCard));
    body.append(extras);
  }
  if (reading.filed) {
    const mapWrap = el("div", "subblock");
    const mapHead = el("div", "subhead");
    mapHead.append(
      el("h3", "", "Ranked, softest first"),
      el("p", "hint", `Every sector on one scale. The triangle marks its percentile on the ${reading.asOfLabel} print.`),
      chartLink("sectors", "Open the sector chart"),
    );
    const map = el("div", "map");
    const header = el("div", "map-head");
    header.setAttribute("aria-hidden", "true");
    const scale = el("span", "map-scale");
    scale.append(el("span", "", "Soft"), el("span", "", "Crowded"));
    header.append(el("span", "", "Sector"), scale, el("span", "", reading.asOfLabel));
    const rows = el("div");
    rows.id = "map";
    const ranked = [...printed].sort((a, b) => reading.sectors[a].points - reading.sectors[b].points || a.localeCompare(b));
    rows.append(...ranked.map((ticker) => mapRow(reading.sectors[ticker])));
    map.append(header, rows);
    mapWrap.append(mapHead, map);
    body.append(mapWrap);
  }
  count.textContent = sectionCount(reads, printed.length);
}

function overviewTile(section, index, pcts, reads, sourceId, extras = [], total = pcts.length) {
  const tile = el("a", "ov-tile");
  tile.href = `#${section.id}`;

  const top = el("div", "ov-top");
  top.append(el("span", "section-num", String(index + 1).padStart(2, "0")));

  if (!pcts.length) {
    tile.classList.add("is-empty");
    top.append(el("span", "ov-lean lv-none", "—"));
    const label = SOURCES.find((source) => source.id === sourceId)?.label ?? sourceId;
    tile.append(top, el("h3", "", section.title), el("p", "ov-meta", `No ${label} reads in this section.`));
    return tile;
  }

  const mid = median(pcts);
  const lean = leanOf(mid);
  top.append(el("span", `ov-lean lv-${lean.tone}`, lean.word));
  if (lean.tone === "crowded") tile.classList.add("is-crowded");

  const mini = el("div", "ov-bar");
  mini.setAttribute("aria-hidden", "true");
  mini.append(zones());
  const pin = el("i", "sc-pin");
  pin.style.left = `${pinLeft(mid)}%`;
  mini.append(pin);

  const candidates = [
    ...extras,
    ...reads.filter((read) => !read.assets && Number.isFinite(read.pct)).map((read) => ({ name: read.title, pct: read.pct })),
  ];
  const highest = candidates.reduce((best, item) => (!best || item.pct > best.pct ? item : best), null);
  const meta = el("p", "ov-meta");
  const of = pcts.length < total ? ` (${pcts.length} of ${total} reads)` : "";
  meta.textContent = `Median ${ordinal(mid)}${of} · highest: ${highest.name}, ${ordinal(highest.pct)}`;

  tile.setAttribute("aria-label", `${section.title}: leans ${lean.word.toLowerCase()}, median ${ordinal(mid)} percentile${of}`);
  tile.append(top, el("h3", "", section.title), mini, meta);
  return tile;
}

function renderChips() {
  const root = document.getElementById("chips");
  root.replaceChildren();
  for (const source of SOURCES) {
    const button = el("button", "chip", source.label);
    button.type = "button";
    button.role = "radio";
    button.dataset.source = source.id;
    button.addEventListener("click", () => {
      state.source = source.id;
      remember();
      paint();
    });
    root.append(button);
  }

  root.addEventListener("keydown", (event) => {
    if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
    event.preventDefault();
    const ids = SOURCES.map((source) => source.id);
    const index = ids.indexOf(state.source);
    const step = event.key === "ArrowRight" ? 1 : -1;
    const next = ids[(index + step + ids.length) % ids.length];
    state.source = next;
    remember();
    paint();
    root.querySelector(`[data-source="${next}"]`)?.focus();
  });
}

function paint() {
  const reading = buildReading(state.source, state.weekIndex, state.windowWeeks);
  const showAll = state.source === "all";
  const reads = withBankReads(
    INDICATORS.filter((indicator) => !indicator.bankCard).map((indicator) =>
      indicator.id === "jpm-cross-asset"
        ? readMonitorPrint(indicator, CROSS_ASSET_PRINT)
        : indicator.printLine
          ? readMonitorLine(indicator, CROSS_ASSET_PRINT) ?? readFiled(indicator)
          : readFiled(indicator),
    ),
  ).filter(
    (read) => showAll || read.house === state.source,
  );
  const gaugeVisible = showAll || state.source === "desk";

  const sectorPrint = sectorReading();
  document.getElementById("asof-line").textContent = sectorPrint.asOfLabel
    ? `Last Update: ${sectorPrint.asOfLabel}${sectorPrint.noNewInput ? (sectorPrint.heldFromLabel ? ` · No new input · held from ${sectorPrint.heldFromLabel}` : " · No new input") : ""} · ${showAll ? "All sources" : reading.sourceLabel}`
    : `Vol gauge week of ${reading.weekLabel} · ${showAll ? "All sources" : reading.sourceLabel}`;
  document.getElementById("history-date").textContent = reading.weekLabel;

  const range = document.getElementById("week");
  range.value = String(reading.weekIndex);
  range.setAttribute("aria-valuetext", reading.weekLabel);

  for (const button of document.querySelectorAll("#chips .chip")) {
    const on = button.dataset.source === reading.sourceId;
    button.classList.toggle("is-on", on);
    button.setAttribute("aria-checked", on ? "true" : "false");
    button.tabIndex = on ? 0 : -1;
  }

  const printedSectors = CANON.filter((ticker) => sectorPrint.sectors[ticker].available);
  const sectorPcts = printedSectors.map((ticker) => sectorPrint.sectors[ticker].points);
  const tiles = [];
  const leans = { soft: 0, mid: 0, crowded: 0 };

  for (const [index, section] of SECTIONS.entries()) {
    const { body, count } = shells.get(section.id);
    const sectionReads = reads.filter((read) => read.section === section.id);

    if (section.id === "sectors") {
      renderSectors(body, sectorPrint, sectionReads, count);
    } else {
      const children = [];
      if (section.id === "vol" && gaugeVisible) children.push(gaugePanel(reading));
      if (sectionReads.length) {
        const grid = el("div", "icard-grid");
        grid.append(...sectionReads.map(indicatorCard));
        children.push(grid);
      }
      if (!children.length) children.push(emptyNote(state.source));
      body.replaceChildren(...children);
      count.textContent = sectionCount(sectionReads, section.id === "vol" && gaugeVisible ? 1 : 0);
    }

    const readPcts = sectionReads.map((read) => read.pct).filter(Number.isFinite);
    const pcts = section.id === "sectors" ? [...sectorPcts, ...readPcts] : readPcts;
    if (pcts.length) leans[leanOf(median(pcts)).tone] += 1;
    const extras =
      section.id === "sectors"
        ? printedSectors.map((ticker) => ({ name: ticker, pct: sectorPrint.sectors[ticker].points }))
        : sectionReads.flatMap((read) => (read.assets ?? []).map((asset) => ({ name: asset.label, pct: asset.pct })));
    const total = section.id === "sectors" ? printedSectors.length + sectionReads.length : sectionReads.length;
    const tile = overviewTile(section, index, pcts, sectionReads, state.source, extras, total);
    if (section.id === "sectors" && printedSectors.length) {
      const asof = el("p", "ov-asof", `Sectors as of ${sectorPrint.asOfLabel}`);
      asof.dataset.asof = sectorPrint.asOf;
      tile.append(asof);
    }
    tiles.push(tile);
  }

  document.getElementById("overview-grid").replaceChildren(...tiles);
  const covered = leans.soft + leans.mid + leans.crowded;
  document.getElementById("overview-headline").textContent =
    `${leans.crowded} of ${covered} sections lean crowded, ${leans.mid} sit mid, ${leans.soft} lean soft.`;
  document.getElementById("overview-total").textContent =
    `${reads.length + printedSectors.length + (gaugeVisible ? 1 : 0)} reads on the desk this week`;

}

function bind() {
  document.getElementById("week").addEventListener("input", (event) => {
    state.weekIndex = Number(event.target.value);
    remember();
    paint();
  });
}

/** Section shells are built here, after the browser's own fragment scroll, so hub links land on them by hand. */
function landOnHash() {
  const id = decodeURIComponent(location.hash.slice(1));
  const target = id && document.getElementById(id);
  if (target) target.scrollIntoView({ behavior: "instant", block: "start" });
}

function startStudy() {
  const print = SECTOR_PRINT;
  const { soft, crowded } = sectorLists(print);
  const selected = (new URLSearchParams(location.search).get("study") || "").toUpperCase();
  renderStudy(document.getElementById("study"), { soft, crowded, selected, asOfLabel: print.asOfLabel });
}

readState();
buildShells();
renderChips();
bind();
paint();
landOnHash();
watchSections();
startStudy();
