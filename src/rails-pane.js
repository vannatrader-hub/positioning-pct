/**
 * Example Nasdaq %-above-average pane for the landing and How to read.
 * The rails are the live Desk wall rails (PCT_RAILS in breadth.js); only the line is
 * made up, and every pane that draws it carries an Example stamp.
 */
import { PCT_RAILS } from "./breadth.js";

/* Made-up shapes, in percent of stocks above the average. Not a reading. */
export const EXAMPLE_LANDING = [46, 53, 58, 64, 59, 75, 81, 77, 82, 73, 59, 60, 40, 44, 45, 44, 37, 37, 37, 35, 52, 59, 67, 72, 83, 91, 92, 90, 92, 92, 87, 86, 64, 70, 49, 32, 30, 26, 27, 36, 54, 58, 49, 58, 63, 69, 74, 75, 78, 78, 78, 73, 72, 64, 44, 48, 34, 33, 20, 16, 25, 31, 44, 34, 56, 53, 62, 65, 72, 69, 71, 79, 65, 65, 54, 46, 37, 37, 34, 31, 33, 22, 25, 42, 35, 52, 61, 60, 72, 75];
export const EXAMPLE_GUIDE = [6, 6, 27, 26, 47, 50, 47, 44, 21, 17, 7, 10, 12, 17, 13, 44, 54, 64, 70, 80, 79, 69, 52, 44, 25, 9, 13, 8, 11, 27, 51, 51, 58, 53, 66, 62, 73, 57, 54, 36, 34, 17, 6, 10, 13, 16, 24, 29, 58, 50, 73, 69, 75, 62, 49, 25, 19, 27, 23, 11, 16, 17, 45, 62, 75, 76, 76, 84, 84, 71, 50, 52, 37, 33, 32, 27, 24, 40, 49, 59, 60, 66, 73, 78, 69, 70, 57, 51, 52, 37];

const MONO = '"DM Mono", ui-monospace, monospace';

/** SVG markup for one pane. `id` names the line gradient and must be unique on the page. */
export function railsPaneSvg({ values, id, width = 320, plot = 290, height = 120, top = 6, bottom = height - 6, rails = PCT_RAILS }) {
  const y = (value) => (bottom - ((bottom - top) * value) / 100).toFixed(1);
  const step = plot / Math.max(values.length - 1, 1);
  const railMarks = rails
    .map(
      (rail) =>
        `<line x1="0" x2="${plot}" y1="${y(rail)}" y2="${y(rail)}" stroke="var(--p-line)" stroke-width="1" data-rail="${rail}"/>` +
        `<text x="${plot + 4}" y="${(Number(y(rail)) + 3).toFixed(1)}" font-size="8" font-family="${MONO}" fill="var(--p-meta)">${rail}</text>`,
    )
    .join("");
  const points = values.map((value, i) => `${(i * step).toFixed(1)},${y(value)}`).join(" ");
  return (
    `<svg viewBox="0 0 ${width} ${height}" width="100%" role="img" aria-label="Example chart with rails at ${rails.join(", ")}">` +
    `<defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--mh-crowded)"/><stop offset=".5" stop-color="#c98a3a"/><stop offset="1" stop-color="var(--mh-soft)"/></linearGradient></defs>` +
    railMarks +
    `<polyline points="${points}" fill="none" stroke="url(#${id})" stroke-width="1.4" stroke-linejoin="round"/>` +
    `</svg>`
  );
}

/** Fill every [data-rails-pane] on the page. */
export function mountRailsPanes(doc = document) {
  for (const node of doc.querySelectorAll("[data-rails-pane]")) {
    const guide = node.dataset.railsPane === "guide";
    node.innerHTML = guide
      ? railsPaneSvg({ values: EXAMPLE_GUIDE, id: "rails-guide", width: 300, plot: 270, height: 110 })
      : railsPaneSvg({ values: EXAMPLE_LANDING, id: "rails-landing" });
  }
}
