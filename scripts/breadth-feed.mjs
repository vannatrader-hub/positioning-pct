/**
 * Normalize the BREADTH_FEED secret before use. Owners often paste the whole
 * env line (`BREADTH_FEED="https://…"`), add `export`, or leave stray quotes,
 * whitespace or a trailing newline. Never print the value itself.
 */
export function normalizeBreadthFeed(raw) {
  let value = String(raw ?? "").trim();
  value = value.replace(/^export\s+/i, "").trim();
  value = value.replace(/^BREADTH_FEED\s*=\s*/i, "").trim();
  for (let i = 0; i < 2; i += 1) {
    const m = value.match(/^(["'`])([\s\S]*)\1$/);
    if (m) value = m[2].trim();
  }
  if (!value) return { value: "", error: "" };
  if (!/^https?:\/\//i.test(value)) {
    return { value: "", error: "BREADTH_FEED is set but is not an http(s) URL after trimming (value not shown). Re-save the secret as just the feed address." };
  }
  try {
    new URL(value);
  } catch {
    return { value: "", error: "BREADTH_FEED is set but is not a valid URL after trimming (value not shown). Re-save the secret as just the feed address." };
  }
  return { value, error: "" };
}
