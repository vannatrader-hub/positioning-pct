/**
 * Bank print helpers for the public desk. Pure functions with no data import,
 * shared by the bank card modules (`src/bank-reads-*.js`) and `npm run check`.
 *
 * A bank-prints file (`public/data/bank-prints/*.json`) holds signed-off
 * prints: `bank`, `sourceLabel`, `series`, `asOf`, `asOfPrecision`, and
 * `values` (each `{ key, value, unit, status }`), plus `rows` for tables.
 * Status is per value:
 *   VERIFIED       printed on the bank chart; shown as the number
 *   AXIS_ESTIMATE  read off a chart axis; shown with "~" and "approx."
 *   UNREADABLE     on the chart but not readable; null, shown blank
 *   NOT_IN_IMAGE   not printed; null, shown blank
 * `asOfPrecision` keeps the date as printed:
 *   day        YYYY-MM-DD data date
 *   month      YYYY-MM, a monthly survey with no day
 *   published  YYYY-MM-DD publish stamp of the note, not a data date
 *   printed    the chart's own text, kept verbatim (no year printed)
 * A change is only ever the difference between two filed prints of the same
 * series, both VERIFIED, labeled with both dates; or a change the bank itself
 * printed, labeled as bank-stated.
 */

export const VALUE_STATUS = ["VERIFIED", "AXIS_ESTIMATE", "UNREADABLE", "NOT_IN_IMAGE"];
export const NULL_STATUS = ["UNREADABLE", "NOT_IN_IMAGE"];
export const AS_OF_PRECISION = ["day", "month", "published", "printed"];
export const APPROX = "approx.";
export const APPROX_NOTE = "~ marks a value read off the chart axis (approx.), not a printed number.";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** The as-of exactly as signed off: "Nov 20, 2026", "Nov 2026", "Dec 2, 2026" (a publish stamp), or the chart's own text. */
export function asOfText(print) {
  const [year, month, day] = String(print.asOf).split("-");
  switch (print.asOfPrecision) {
    case "day":
    case "published":
      return `${MONTHS[Number(month) - 1]} ${Number(day)}, ${year}`;
    case "month":
      return `${MONTHS[Number(month) - 1]} ${year}`;
    case "printed":
      return print.asOf;
    default:
      throw new Error(`${print.id} has unknown asOfPrecision ${print.asOfPrecision}`);
  }
}

/** Short form for change labels: "Dec 4", "Nov 2026", or the printed text. */
export function asOfShort(print) {
  if (print.asOfPrecision === "day" || print.asOfPrecision === "published") return asOfText(print).replace(/, \d{4}$/, "");
  return asOfText(print);
}

/** The card stamp. A publish stamp never reads as a data date. */
export function asOfStamp(print) {
  return print.asOfPrecision === "published" ? `Published ${asOfText(print)}` : `As of ${asOfText(print)}`;
}

export function printById(doc, id) {
  const print = doc.prints.find((item) => item.id === id);
  if (!print) throw new Error(`no bank print ${id}`);
  return print;
}

export function entryOf(print, key, row = null) {
  const values = row ? print.rows?.find((item) => item.id === row)?.values : print.values;
  const entry = values?.find((item) => item.key === key);
  if (!entry) throw new Error(`${print.id}${row ? ` row ${row}` : ""} has no ${key}`);
  return entry;
}

export const fixed = (digits) => (value) => Number(value).toFixed(digits);

export function signed(value, digits = 1) {
  const text = Math.abs(value).toFixed(digits);
  if (Number(text) === 0) return text;
  return `${value > 0 ? "+" : "−"}${text}`;
}

/** A number with a thousands separator and a true minus: 1925 → "+1,925". */
export function signedWhole(value) {
  const text = Math.round(Math.abs(value)).toLocaleString("en-US");
  if (Math.round(value) === 0) return "0";
  return `${value > 0 ? "+" : "−"}${text}`;
}

/**
 * One displayed figure, tied to the print value it shows. VERIFIED prints as
 * is, AXIS_ESTIMATE gets "~" and the approx. tag, a null stays blank.
 * `printed` (the chart's own digits) wins over `format` for VERIFIED values.
 */
export function cell(print, key, format = String, { row = null, usePrinted = false } = {}) {
  const entry = entryOf(print, key, row);
  const base = { printId: print.id, key, row, status: entry.status };
  if (entry.value === null) return { ...base, text: "", approx: false, blank: true };
  const raw = usePrinted && entry.printed !== undefined ? entry.printed.replace(/^-/, "−") : format(entry.value);
  if (entry.status === "AXIS_ESTIMATE") return { ...base, text: `~${raw}`, approx: true, blank: false };
  return { ...base, text: raw, approx: false, blank: false };
}

/**
 * The change between two filed prints of one value, or null when either side
 * is missing, not VERIFIED, or not a number. Labeled with both dates.
 */
export function changeBetween(older, newer, key, { row = null } = {}) {
  const then = entryOf(older, key, row);
  const now = entryOf(newer, key, row);
  const ok = (entry) => entry.status === "VERIFIED" && typeof entry.value === "number" && Number.isFinite(entry.value);
  if (!ok(then) || !ok(now)) return null;
  if (older.series !== newer.series) throw new Error(`${older.id} and ${newer.id} are different series`);
  return {
    kind: "between",
    from: older.id,
    to: newer.id,
    key,
    row,
    delta: now.value - then.value,
    label: `${asOfShort(newer)} vs ${asOfShort(older)} print`,
  };
}

/** A change the bank printed itself, e.g. "ticked down 20bp in November". */
export function bankStated(print, key, text) {
  const entry = entryOf(print, key);
  if (entry.status !== "VERIFIED") throw new Error(`${print.id} ${key} is not a printed change`);
  return { kind: "bank-stated", from: print.id, to: print.id, key, delta: entry.value, label: text };
}
