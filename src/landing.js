/**
 * Landing: wires the weekly headline, the New Today strip, and the sample breadth pane.
 * The static HTML already shows the standing thesis, so a failed fetch leaves an honest page.
 */
import "./theme.js";
import { mountRailsPanes } from "./rails-pane.js";
import { NEW_TODAY_FEED, PACK_INDEX, PACK_PRINTS, landingRows, longDate, mastParts, signalParts, todayOf, weeklyHeadline } from "./landing-week.js";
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
  document.getElementById("this-week")?.setAttribute("data-fresh", String(read.fresh));
  if (read.fresh) {
    paintSignal(heading, read.headline);
    meta.textContent = `Desk read · ${read.week} · week of ${read.latest.weekLabel}`;
    const carried = read.latest.carryForward ? ` Sector columns are carried from the ${longDate(read.latest.carryForward)} Desk freeze.` : "";
    note.textContent = `This week's one-line Desk read of where the crowd sits.${carried} Open the Desk for every card, the Market Health board, and the wall behind it.`;
    if (cta) cta.firstChild.textContent = "Open this week’s read ";
    return;
  }
  paintSignal(heading, read.headline);
  meta.textContent = `Standing thesis · no Desk read filed for ${read.week} yet`;
  note.textContent = read.latest
    ? `A new one-line Desk read lands here each week. The latest is from the week of ${read.latest.weekLabel}; until this week's is filed, the standing thesis holds.`
    : "A new one-line Desk read lands here each week. Until this week's is filed, the standing thesis holds.";
  if (cta) cta.firstChild.textContent = "Open the latest read ";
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

async function run() {
  mountRailsPanes();
  const today = todayOf();
  const [index, prints, feed] = await Promise.all([getJson(PACK_INDEX), getJson(PACK_PRINTS), getJson(NEW_TODAY_FEED)]);
  const read = weeklyHeadline({ index, prints, today });
  paintMast(read);
  paintWeek(read);
  paintNewToday(landingRows(feed?.items ?? [], today));
}

run();
