/**
 * Names that never ship anywhere: chat sources, an outlet, a strategist, and
 * chart or flow vendors. The list is stored base64-encoded so this file does
 * not itself trip the scan it feeds. Short names match as whole words; the
 * rest match anywhere, case-insensitive.
 */

const WORDS = ["d3Nq", "Znpu"];
const PHRASES = [
  "d2FsbCBzdHJlZXQgam91cm5hbA==",
  "ZGlzY29yZA==",
  "ZnV6aW9u",
  "d2FsbHN0amVzdXM=",
  "ZGFya3Jvb20=",
  "aGFydG5ldHQ=",
  "c3RvY2tjaGFydHM=",
  "dHJhZGluZ3ZpZXc=",
  "aGF3aw==",
  "dm9sbGFuZA==",
];

const decode = (text) => Buffer.from(text, "base64").toString("utf8");

export const BANNED_NAMES = [...WORDS, ...PHRASES].map(decode);

const pattern = new RegExp([...WORDS.map((word) => `\\b${decode(word)}\\b`), ...PHRASES.map(decode)].join("|"), "i");

/** The first banned name in `text`, lower-cased, or "" when the text is clean. */
export function bannedName(text) {
  const hit = String(text ?? "").match(pattern);
  return hit ? hit[0].toLowerCase() : "";
}
