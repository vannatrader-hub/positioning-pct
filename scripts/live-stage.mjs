/**
 * Live cutover stage for check-site. Not shipped.
 *
 *   "1"  Live is free and public. Family pages still build here, gated and
 *        unlinked, until Stage 2. Paid flow/portfolio data was already removed
 *        from the deploy by the Live stopgap (#114 / #116).
 *   "2"  Family pieces and Clerk are gone from Live. Flip this in the Stage 2
 *        commit set after every path in STAGE_2_REMOVALS is deleted.
 */
export const LIVE_STAGE = "1";

/* Source paths Stage 2 deletes. Check fails at stage 2 while any remains. */
export const STAGE_2_REMOVALS = [
  "m4c8q",
  "insight/vol",
  "options-flow",
  "vault/portfolio",
  "src/vault-gate.js",
  "src/vault-signin.js",
  "src/vault-allowlist.js",
  "src/family-allowlist.js",
  "src/hub-gate.js",
  "src/vault-portfolio.js",
  "src/options-flow.js",
  "src/options-flow-hub.js",
  "src/spotlights.js",
  "src/scorecard.js",
  "src/scorecard.css",
  "src/hub-analyzer.js",
  "src/analyzer-marks.js",
  "src/analyzer-math.js",
  "src/analyzer.css",
  "src/desk-brief.js",
  "src/vault-pulse.js",
];

/* Built paths that stay gated and unlinked on Live during stage 1 only. */
export const STAGE_1_HELD_DIST = [
  "m4c8q/",
  "insight/vol/",
  "options-flow/",
  "vault/portfolio/",
];
