/**
 * One data tree. Edit a feed once; the next deploy updates every surface
 * listed here. Portfolio stays on "vault" only. The unlisted entry is named
 * only in src/family-allowlist.js, not in the public README.
 *
 * Options Flow, Spotlight, scorecard, portfolio journal and Hub analyzer marks
 * no longer ship under public/data on Live; those pages fail gracefully.
 *
 * surfaces: "dashboard" (public Positioning %), "vault", "private".
 */
export const PRODUCT_FEEDS = [
  {
    id: "positioning",
    file: "src/series.js",
    surfaces: ["dashboard", "private"],
  },
  {
    id: "new-today",
    file: "public/data/new-today.json",
    surfaces: ["dashboard", "private"],
  },
  {
    id: "spot-vol-beta",
    file: "public/data/vault/spot-vol-beta/latest.json",
    surfaces: ["dashboard", "vault", "private"],
  },
  {
    id: "credit-spread-regime",
    file: "public/data/vault/credit-spread-regime/csr.json",
    surfaces: ["dashboard", "vault", "private"],
  },
  {
    id: "mag7",
    file: "public/data/vault/mag7/oscillator.json",
    surfaces: ["dashboard", "vault", "private"],
  },
  {
    id: "breadth",
    file: "public/data/vault/breadth/index.json",
    surfaces: ["dashboard", "vault", "private"],
  },
];
