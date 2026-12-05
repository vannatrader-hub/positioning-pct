/**
 * One desk line for the Dashboard: the J.P. Morgan tactical signal and where
 * CTA positioning sits by market, each with the date its chart prints.
 */
import jpm from "../public/data/bank-prints/jpm.json" with { type: "json" };
import { asOfText, entryOf, printById } from "./bank-prints.js";
import { CTA_PRINT, TPM_PRINT, ctaRows } from "./bank-reads-jpm.js";
import { ordinal } from "./readings.js";

function names(rows) {
  const labels = rows.map((row) => row.label);
  return labels.length < 3 ? labels.join(" and ") : `${labels.slice(0, -1).join(", ")}, and ${labels.at(-1)}`;
}

export function jpmHeadline() {
  const tpm = printById(jpm, TPM_PRINT);
  const cta = printById(jpm, CTA_PRINT);
  const rows = ctaRows();
  const top = Math.max(...rows.map((row) => row.pct));
  const bottom = Math.min(...rows.map((row) => row.pct));
  const extremeSoft = rows.filter((row) => row.level === "extreme soft").length;
  return {
    label: "J.P. Morgan Positioning Intelligence",
    text:
      `Tactical Positioning Monitor ${entryOf(tpm, "current_signal").value} as of ${asOfText(tpm)}. ` +
      `CTA positioning as of ${asOfText(cta)}: ${extremeSoft} of ${rows.length} markets are extreme soft; ` +
      `the highest is ${names(rows.filter((row) => row.pct === top))} at the ${ordinal(top)}, the lowest ${names(rows.filter((row) => row.pct === bottom))} at the ${ordinal(bottom)}.`,
  };
}

/** The Desk's broad section, relative to the site base. */
export const DESK_BROAD_ROUTE = "positioning/desk/#broad";

/** The headline's link, root-relative so it opens the same page from any route. */
export function deskLineHref(base) {
  return `${base}${DESK_BROAD_ROUTE}`;
}
