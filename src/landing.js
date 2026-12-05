/**
 * Landing: wires the weekly headline, the filed-print card, the New Today strip, and the example breadth pane.
 * The static HTML already shows the no-read deck, so a failed fetch leaves an honest page.
 */
import "./theme.js";
import { mountRailsPanes } from "./rails-pane.js";
import { NEW_TODAY_FEED, PACK_INDEX, PACK_PRINTS, filedLine, landingRows, mastParts, signalParts, todayOf, weekView, weeklyHeadline } from "./landing-week.js";
import { resolveHref } from "./new-today-window.js";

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
      const title = el("span", "t", row.title);
      if (row.summary) title.append(el("span", "d", row.summary));
      const go = el("span", "go", "→");
      go.setAttribute("aria-hidden", "true");
      link.append(time, title, go);
      return link;
    }),
  );
}

/** The filed-print card: repainted from the newest print so it never trails the Desk. */
function paintFiled(line) {
  const card = document.querySelector("[data-filed-card]");
  if (!card || !line) return;
  const part = (name) => card.querySelector(`[data-filed="${name}"]`);
  const set = (name, text) => {
    const node = part(name);
    if (node) node.textContent = text;
  };
  card.classList.remove("glow-soft", "glow-crowded");
  if (line.glow) card.classList.add(`glow-${line.glow}`);
  set("value", line.display);
  const chip = part("chip");
  if (chip) {
    chip.className = `chip ${line.tone}`;
    chip.textContent = line.level.charAt(0).toUpperCase() + line.level.slice(1);
  }
  part("pin")?.style.setProperty("left", `${line.points}%`);
  set("pctile", line.pctile);
  part("pctile")?.setAttribute("class", `pctile tone-${line.tone}`);
  set(
    "change",
    line.delta === null ? "First filed print." : line.delta === 0 ? `Unchanged from the ${line.priorLabel} print.` : `${line.delta > 0 ? "▲" : "▼"} ${Math.abs(line.delta)} pts from the ${line.priorLabel} print.`,
  );
  set("asof", `${line.sourceLabel} · as of ${line.asOfLabel}`);
}

async function run() {
  mountRailsPanes();
  const today = todayOf();
  const [index, prints, feed] = await Promise.all([getJson(PACK_INDEX), getJson(PACK_PRINTS), getJson(NEW_TODAY_FEED)]);
  const read = weeklyHeadline({ index, prints, today });
  paintMast(read);
  paintWeek(read);
  paintFiled(filedLine(prints, today));
  paintNewToday(landingRows(feed?.items ?? []));
}

run();
