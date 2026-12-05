/**
 * Signed-off values for public/data/bank-prints/desk-extra.json, transcribed from
 * the Research Lead sign-off of 2026-12-05. A print value is [value, status];
 * null means the chart prints no readable number. `withheld` keys are signed
 * but marked do-not-publish, so they never enter the public file.
 */
export const SIGNOFF = {
  "citadel-pulse-2026-12-01": {
    "asOf": "2026-12-01",
    "asOfPrecision": "day",
    "withheld": [],
    "values": {
      "latest": [3.5, "VERIFIED"],
      "one_year_percentile": [16, "VERIFIED"],
      "one_year_range_low": [1.6, "VERIFIED"],
      "one_year_range_high": [7.6, "VERIFIED"],
      "scale_min_label": ["Extreme Fear", "VERIFIED"],
      "scale_max_label": ["Extreme Confidence", "VERIFIED"]
    }
  },
  "db-systematic-equity-2026-11-12": {
    "asOf": "2026-11-12",
    "asOfPrecision": "day",
    "withheld": [],
    "values": {
      "systematic_equity_percentile": [37, "VERIFIED"],
      "cta_equities_allocation_percentile": [42, "VERIFIED"],
      "systematic_equity_z_latest": [null, "NOT_IN_IMAGE"],
      "cta_equities_allocation_latest": [null, "NOT_IN_IMAGE"]
    }
  }
};
