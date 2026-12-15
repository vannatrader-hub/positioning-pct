/**
 * Landing: wires the weekly headline, the Soft↔Crowded composite tile, the New Today strip, and the example breadth pane.
 * The static HTML already shows the no-read deck, so a failed fetch leaves an honest page.
 */
import "./theme.js";
import { mountRailsPanes } from "./rails-pane.js";
import { NEW_TODAY_FEED, PACK_INDEX, PACK_PRINTS, landingRows, mastParts, signalParts, todayOf, weekView, weeklyHeadline } from "./landing-week.js";
import { NEW_TODAY_PILL, resolveHref } from "./new-today-window.js";
import { deskDataRows, loadDeskDocs, mergeDeskRows } from "./new-today-desk.js";
import { compositeOverall } from "./desk-composite.js";

const BASE = import.meta.env.BASE_URL;

async function getJson(path) {
  try {
    const response = await fetch(`${BASE}${path}`, { cache: "no-cache" });
    return response.ok ? await response.json() : null;
  } catch {
    return null;
  }
}

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function paintSignal(target, text) {
  target.replaceChildren(
    ...signalParts(text).map((part) => (part.tone ? el("span", `sig-${part.tone}`, part.text) : document.createTextNode(part.text))),
  );
}

function paintMast(read) {
  const live = document.getElementById("mast-live");
  if (!live) return;
  const [first, ...rest] = mastParts(read);
  const lead = el("span");
  lead.append(el("i", "dot"), el("b", null, first));
  live.replaceChildren(lead, ...rest.map((part) => el("span", null, part)));
}

function paintWeek(read) {
  const heading = document.getElementById("week-h");
  const meta = document.getElementById("week-meta");
  const note = document.getElementById("week-note");
  const cta = document.getElementById("week-cta");
  if (!heading || !meta || !note) return;
  const view = weekView(read);
  document.getElementById("this-week")?.setAttribute("data-fresh", String(view.fresh));
  heading.classList.toggle("week-deck", !view.fresh);
  if (view.fresh) paintSignal(heading, view.headline);
  else heading.textContent = view.deck;
  meta.textContent = view.meta;
  note.textContent = view.note;
  if (cta) cta.firstChild.textContent = view.cta;
}

function paintNewToday(rows) {
  const list = document.getElementById("nt-rows");
  if (!list) return;
  if (!rows.length) {
    list.replaceChildren(el("p", "nt-empty", "Nothing has landed on the public Desk lately. See all of New Today for the full catch-up."));
    return;
  }
  list.replaceChildren(
    ...rows.map((row) => {
      const link = el("a", "nt-row");
      link.href = resolveHref(row.href, BASE);
      const time = el("time", null, row.label);
      if (row.day) time.dateTime = row.day;
      const title = el("span", "t");
      if (row.isNew) title.append(el("span", "nt-new", NEW_TODAY_PILL), " ");
      title.append(row.title);
      if (row.summary) title.append(el("span", "d", row.summary));
      const go = el("span", "go", "→");
      go.setAttribute("aria-hidden", "true");
      link.append(time, title, go);
      return link;
    }),
  );
}

/** Soft↔Crowded tile from the sanitized desk composite. Blank stays blank. */
function paintComposite(overall) {
  const card = document.querySelector("[data-composite-card]");
  if (!card) return;
  const part = (name) => card.querySelector(`[data-composite="${name}"]`);
  const set = (name, text) => {
    const node = part(name);
    if (node) node.textContent = text ?? "";
  };
  card.classList.remove("glow-soft", "glow-crowded");
  if (!overall || overall.score == null || !overall.bucket) {
    set("value", "");
    set("chip", "");
    set("pctile", "");
    set("note", "");
    set("asof", "");
    part("pin")?.style.setProperty("left", "0%");
    return;
  }
  if (overall.tone === "soft" && overall.points != null && overall.points <= 24) card.classList.add("glow-soft");
  if (overall.tone === "crowded" && overall.points != null && overall.points >= 90) card.classList.add("glow-crowded");
  set("value", overall.display);
  const chip = part("chip");
  if (chip) {
    chip.className = `chip ${overall.tone}`;
    chip.textContent = overall.bucket;
  }
  part("pin")?.style.setProperty("left", `${overall.points ?? 0}%`);
  set("pctile", overall.display ? `${overall.display} · ${overall.bucket}` : "");
  part("pctile")?.setAttribute("class", `pctile tone-${overall.tone}`);
  set(
    "note",
    overall.noNewInput
      ? overall.heldFromLabel
        ? `No new input · held from ${overall.heldFromLabel}`
        : "No new input"
      : "",
  );
  set("asof", overall.asOfLabel ? `Desk · as of ${overall.asOfLabel}` : "");
}

async function run() {
  mountRailsPanes();
  const today = todayOf();
  const [index, prints, feed] = await Promise.all([getJson(PACK_INDEX), getJson(PACK_PRINTS), getJson(NEW_TODAY_FEED)]);
  const read = weeklyHeadline({ index, prints, today });
  paintMast(read);
  paintWeek(read);
  paintComposite(compositeOverall());
  const deskRows = deskDataRows(await loadDeskDocs(BASE));
  paintNewToday(landingRows(mergeDeskRows(feed?.items ?? [], deskRows)));
}

run();
