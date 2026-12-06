/**
 * Live Soft↔Crowded desk composite: overall score/bucket and the sector board
 * from public/data/desk-composite.json (sanitized). Desk or bank shorts only.
 */
import doc from "../public/data/desk-composite.json" with { type: "json" };

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** Plain Chicago calendar label, e.g. Dec 5, 2026. */
export function plainDay(iso) {
  if (typeof iso !== "string" || iso.length < 10) return "";
  const [year, month, day] = iso.slice(0, 10).split("-").map(Number);
  if (!year || !month || !day) return "";
  return `${MONTHS[month - 1]} ${day}, ${year}`;
}

/** Half-up rounding on the decimal value (0.615 → 0.62), not toFixed's binary rounding. */
export function roundHalfUp(value, places = 2) {
  const sign = value < 0 ? -1 : 1;
  const shifted = Math.round(Number(`${Math.abs(value)}e${places}`));
  return sign * Number(`${shifted}e-${places}`);
}

/** Composite score for display: always 2 decimals. Raw values stay in the JSON. */
export function scoreDisplay(score) {
  if (typeof score !== "number" || !Number.isFinite(score)) return "";
  return roundHalfUp(score, 2).toFixed(2);
}

export function bucketTone(bucket) {
  const value = String(bucket ?? "").toLowerCase();
  if (value === "soft") return "soft";
  if (value === "crowded") return "crowded";
  if (value === "neutral") return "mid";
  return "none";
}

/** Points on the Soft↔Crowded track (0–100). Null when blank. */
export function scorePoints(score) {
  if (typeof score !== "number" || !Number.isFinite(score)) return null;
  return Math.round(score * 100);
}

export function deskComposite(data = doc) {
  return data && typeof data === "object" ? data : null;
}

export function compositeOverall(data = doc) {
  const root = deskComposite(data);
  if (!root?.overall) return null;
  const score = root.overall.score;
  const bucket = root.overall.bucket;
  if (score == null && !bucket) return null;
  return {
    score,
    bucket,
    display: scoreDisplay(score),
    points: scorePoints(score),
    tone: bucketTone(bucket),
    asOf: root.date || (root.generated_at ? root.generated_at.slice(0, 10) : null),
    asOfLabel: plainDay(root.date || root.generated_at || ""),
    generatedAt: root.generated_at ?? null,
    status: root.status ?? null,
    noNewInput: Boolean(root.no_new_input),
    heldFrom: root.held_from ?? null,
    heldFromLabel: plainDay(root.held_from || ""),
    bucketLabels: root.bucket_labels ?? null,
  };
}

export function compositeSectors(data = doc) {
  const root = deskComposite(data);
  const sectors = root?.sectors ?? {};
  return Object.values(sectors).map((row) => {
    const blank = Boolean(row.no_verified_read) || row.score == null || !row.bucket;
    return {
      ticker: row.ticker,
      name: row.name,
      short: row.short,
      score: blank ? null : row.score,
      bucket: blank ? null : row.bucket,
      display: blank ? "" : scoreDisplay(row.score),
      points: blank ? null : scorePoints(row.score),
      tone: blank ? "none" : bucketTone(row.bucket),
      level: blank ? "" : row.bucket,
      asOf: row.as_of ?? null,
      asOfLabel: plainDay(row.as_of || ""),
      lowConfidence: Boolean(row.low_confidence),
      singleBank: Boolean(row.single_bank),
      banks: Array.isArray(row.banks) ? row.banks : [],
      noVerifiedRead: blank,
      available: !blank,
    };
  });
}
