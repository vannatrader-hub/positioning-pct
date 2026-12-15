/**
 * Names that never ship: chat sources, an outlet, a strategist, and chart or
 * flow vendors (BANNED_NAMES, anywhere in the repo and the build), plus the
 * private show and Family entry (PUBLIC_ONLY_NAMES, never on a public page).
 * Stored base64-encoded so this file does not trip the scans it feeds; a "|"
 * in an encoded name marks a place a space may appear, and a leading "~"
 * marks a name that is also the start of ordinary words.
 *
 * Names of three letters, all lower case, or marked "~" match as whole words;
 * the rest match anywhere. Case-insensitive, with any whitespace (or none) where the
 * name has a space.
 */

const NAMES = [
  "V1NK",
  "V2FsbCBTdHJlZXQgSm91cm5hbA==",
  "RGlzY29yZA==",
  "RnV6aW9u",
  "RlpO",
  "V2FsbFN0SmVzdXM=",
  "RGFya3Jvb20=",
  "U3Vic3RhY2s=",
  "SGFydG5ldHQ=",
  "U3RvY2tDaGFydHM=",
  "VHJhZGluZ1ZpZXc=",
  "fkhhd2s=",
  "T3B0aW9uc0hhd2s=",
  "Vm9sbGFuZA==",
  "M3xQZWFrcw==",
  "VGhyZWUgUGVha3M=",
  "S3Vua2xl",
  "Sm9lIEt1bmtsZQ==",
  "VW51c3VhbCBXaGFsZXM=",
  "VGhldGF8VHJhZGVz",
  "bmV0bGlmeQ==",
  "U2hhcnBpZXM=",
];
const PUBLIC_ONLY = ["ZmxvdyBzaG93", "bTRjOHE="];

const decode = (text) => Buffer.from(text, "base64").toString("utf8");
const display = (raw) => raw.replace(/^~|\|/g, "");

function patternOf(raw) {
  const escape = (text) => text.replace(/[.*+?^${}()[\]\\]/g, "\\$&");
  const body = raw
    .replace(/^~/, "")
    .split(/(\||\s+)/)
    .map((part) => (part === "|" ? "\\s?" : /^\s+$/.test(part) ? "\\s*" : escape(part)))
    .join("");
  const name = display(raw);
  /* "~" names are ordinary-word prefixes: also catch plural and Master; -ish forms still pass. */
  if (raw.startsWith("~")) return new RegExp(`\\b${body}(?:s|master)?\\b`, "i");
  return new RegExp(name.length <= 3 || /^[a-z ]+$/.test(name) ? `\\b${body}\\b` : body, "i");
}

const listOf = (encoded) =>
  encoded
    .map(decode)
    .sort((a, b) => display(b).length - display(a).length)
    .map((raw) => ({ name: display(raw), pattern: patternOf(raw) }));
const REPO = listOf(NAMES);
const PUBLIC = listOf([...NAMES, ...PUBLIC_ONLY]);

export const BANNED_NAMES = NAMES.map((item) => display(decode(item)));
export const PUBLIC_ONLY_NAMES = PUBLIC_ONLY.map((item) => display(decode(item)));
export const BANNED_PATTERNS = REPO.map((item) => item.pattern);
export const PUBLIC_BANNED_PATTERNS = PUBLIC.map((item) => item.pattern);

/** The banned name in `text` (a longer name before one it contains), or "" when the text is clean. */
export function bannedName(text) {
  const value = String(text ?? "");
  return REPO.find(({ pattern }) => pattern.test(value))?.name ?? "";
}

/** The same scan plus the names no public page may carry. */
export function publicBannedName(text) {
  const value = String(text ?? "");
  return PUBLIC.find(({ pattern }) => pattern.test(value))?.name ?? "";
}
