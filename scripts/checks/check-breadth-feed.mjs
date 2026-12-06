/** BREADTH_FEED normalization: pasted env lines, quotes and whitespace still work. */
import { normalizeBreadthFeed } from "../breadth-feed.mjs";

export async function run({ assert }) {
  const url = "https://feed.example.test/q";
  const ok = [
    url,
    `  ${url}\n`,
    `BREADTH_FEED=${url}`,
    `BREADTH_FEED="${url}"`,
    `export BREADTH_FEED='${url}'`,
    `"${url}"`,
    `BREADTH_FEED = "${url}"\r\n`,
  ];
  for (const raw of ok) {
    const got = normalizeBreadthFeed(raw);
    assert(got.value === url && !got.error, "normalizeBreadthFeed accepts pasted env-line forms");
  }
  assert(normalizeBreadthFeed("").value === "" && !normalizeBreadthFeed(undefined).error, "normalizeBreadthFeed treats unset as empty");
  const bad = normalizeBreadthFeed("BREADTH_FEED=not-a-url");
  assert(bad.value === "" && bad.error && !bad.error.includes("not-a-url"), "normalizeBreadthFeed rejects non-URLs without echoing the value");
}
