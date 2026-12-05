/**
 * Signed-off values for public/data/bank-prints/jpm.json, transcribed from
 * the Research Lead sign-off of 2026-12-05. A print value is [value, status];
 * null means the chart prints no readable number. `withheld` keys are signed
 * but marked do-not-publish, so they never enter the public file.
 */
export const SIGNOFF = {
  "jpm-tpm-2026-11-30": {
    "asOf": "2026-11-30",
    "asOfPrecision": "day",
    "withheld": [],
    "values": {
      "current_signal": ["NEUTRAL", "VERIFIED"],
      "last_attractive_signal": ["Aug 5", "VERIFIED"],
      "one_week_positioning_change_label": ["Moderate Positioning Increase", "VERIFIED"],
      "four_week_positioning_change_label": ["Moderate Positioning Reduction", "VERIFIED"],
      "average_rescaled_1wk_z": [1, "VERIFIED"],
      "average_rescaled_4wk_z": [-0.1, "VERIFIED"],
      "average_rescaled_3day_1wk_z": [1, "VERIFIED"],
      "average_rescaled_3day_4wk_z": [-0.3, "VERIFIED"],
      "attractive_trigger_3day_avg_4wk_z": [-1.5, "VERIFIED"],
      "sparklines": [null, "NOT_IN_IMAGE"]
    },
    "rows": {
      "call-put-cboe": {
        "z_1wk_chg": [0.9, "VERIFIED"],
        "z_4wk_chg": [0.1, "VERIFIED"]
      },
      "call-put-spx": {
        "z_1wk_chg": [-0.3, "VERIFIED"],
        "z_4wk_chg": [-1.6, "VERIFIED"]
      },
      "am-futures": {
        "z_1wk_chg": [0.3, "VERIFIED"],
        "z_4wk_chg": [-0.5, "VERIFIED"]
      },
      "etf-net-flows": {
        "z_1wk_chg": [0.3, "VERIFIED"],
        "z_4wk_chg": [1.9, "VERIFIED"]
      },
      "aaii-bull-bear": {
        "z_1wk_chg": [0.1, "VERIFIED"],
        "z_4wk_chg": [-0.3, "VERIFIED"]
      },
      "retail-single-stock": {
        "z_1wk_chg": [-0.2, "VERIFIED"],
        "z_4wk_chg": [-1.5, "VERIFIED"]
      },
      "hf-net-flows": {
        "z_1wk_chg": [0.3, "VERIFIED"],
        "z_4wk_chg": [-1.1, "VERIFIED"]
      },
      "hf-etf-short-cover": {
        "z_1wk_chg": [-0.6, "VERIFIED"],
        "z_4wk_chg": [-1.8, "VERIFIED"]
      },
      "hf-gross-exposure": {
        "z_1wk_chg": [1, "VERIFIED"],
        "z_4wk_chg": [0.2, "VERIFIED"]
      },
      "hf-eq-ls-net-exposure": {
        "z_1wk_chg": [2.6, "VERIFIED"],
        "z_4wk_chg": [1.9, "VERIFIED"]
      },
      "cycl-vs-def": {
        "z_1wk_chg": [-0.1, "VERIFIED"],
        "z_4wk_chg": [0.7, "VERIFIED"]
      },
      "average-rescaled": {
        "z_1wk_chg": [1, "VERIFIED"],
        "z_4wk_chg": [-0.1, "VERIFIED"]
      },
      "average-rescaled-3day": {
        "z_1wk_chg": [1, "VERIFIED"],
        "z_4wk_chg": [-0.3, "VERIFIED"]
      }
    }
  },
  "jpm-cta-positioning-2026-11-30": {
    "asOf": "30-Nov",
    "asOfPrecision": "printed",
    "withheld": [],
    "values": {
      "scale_max_long": [1, "VERIFIED"],
      "scale_max_short": [-1, "VERIFIED"],
      "scale_neutral": [0, "VERIFIED"],
      "percentile_history_start": ["May-2002", "VERIFIED"],
      "position_30_nov_by_row": [null, "NOT_IN_IMAGE"],
      "position_2_nov_by_row": [null, "NOT_IN_IMAGE"],
      "four_week_change_bps_by_row": [null, "NOT_IN_IMAGE"]
    },
    "rows": {
      "europe-equity": {
        "current_percentile": [23, "VERIFIED"],
        "position_30_nov": [null, "NOT_IN_IMAGE"],
        "position_2_nov": [null, "NOT_IN_IMAGE"],
        "four_week_change_bps": [null, "NOT_IN_IMAGE"]
      },
      "japan-equity": {
        "current_percentile": [27, "VERIFIED"],
        "position_30_nov": [null, "NOT_IN_IMAGE"],
        "position_2_nov": [null, "NOT_IN_IMAGE"],
        "four_week_change_bps": [null, "NOT_IN_IMAGE"]
      },
      "us-equity": {
        "current_percentile": [19, "VERIFIED"],
        "position_30_nov": [null, "NOT_IN_IMAGE"],
        "position_2_nov": [null, "NOT_IN_IMAGE"],
        "four_week_change_bps": [null, "NOT_IN_IMAGE"]
      },
      "hk-equity": {
        "current_percentile": [8, "VERIFIED"],
        "position_30_nov": [null, "NOT_IN_IMAGE"],
        "position_2_nov": [null, "NOT_IN_IMAGE"],
        "four_week_change_bps": [null, "NOT_IN_IMAGE"]
      },
      "jgb-10y": {
        "current_percentile": [45, "VERIFIED"],
        "position_30_nov": [null, "NOT_IN_IMAGE"],
        "position_2_nov": [null, "NOT_IN_IMAGE"],
        "four_week_change_bps": [null, "NOT_IN_IMAGE"]
      },
      "european-govt": {
        "current_percentile": [22, "VERIFIED"],
        "position_30_nov": [null, "NOT_IN_IMAGE"],
        "position_2_nov": [null, "NOT_IN_IMAGE"],
        "four_week_change_bps": [null, "NOT_IN_IMAGE"]
      },
      "us-govt": {
        "current_percentile": [17, "VERIFIED"],
        "position_30_nov": [null, "NOT_IN_IMAGE"],
        "position_2_nov": [null, "NOT_IN_IMAGE"],
        "four_week_change_bps": [null, "NOT_IN_IMAGE"]
      },
      "brent-crude": {
        "current_percentile": [61, "VERIFIED"],
        "position_30_nov": [null, "NOT_IN_IMAGE"],
        "position_2_nov": [null, "NOT_IN_IMAGE"],
        "four_week_change_bps": [null, "NOT_IN_IMAGE"]
      },
      "wti-crude": {
        "current_percentile": [66, "VERIFIED"],
        "position_30_nov": [null, "NOT_IN_IMAGE"],
        "position_2_nov": [null, "NOT_IN_IMAGE"],
        "four_week_change_bps": [null, "NOT_IN_IMAGE"]
      },
      "gold": {
        "current_percentile": [7, "VERIFIED"],
        "position_30_nov": [null, "NOT_IN_IMAGE"],
        "position_2_nov": [null, "NOT_IN_IMAGE"],
        "four_week_change_bps": [null, "NOT_IN_IMAGE"]
      },
      "us-ig": {
        "current_percentile": [65, "VERIFIED"],
        "position_30_nov": [null, "NOT_IN_IMAGE"],
        "position_2_nov": [null, "NOT_IN_IMAGE"],
        "four_week_change_bps": [null, "NOT_IN_IMAGE"]
      },
      "europe-crossover": {
        "current_percentile": [66, "VERIFIED"],
        "position_30_nov": [null, "NOT_IN_IMAGE"],
        "position_2_nov": [null, "NOT_IN_IMAGE"],
        "four_week_change_bps": [null, "NOT_IN_IMAGE"]
      },
      "europe-main": {
        "current_percentile": [32, "VERIFIED"],
        "position_30_nov": [null, "NOT_IN_IMAGE"],
        "position_2_nov": [null, "NOT_IN_IMAGE"],
        "four_week_change_bps": [null, "NOT_IN_IMAGE"]
      },
      "us-hy": {
        "current_percentile": [58, "VERIFIED"],
        "position_30_nov": [null, "NOT_IN_IMAGE"],
        "position_2_nov": [null, "NOT_IN_IMAGE"],
        "four_week_change_bps": [null, "NOT_IN_IMAGE"]
      },
      "gbp-currency": {
        "current_percentile": [10, "VERIFIED"],
        "position_30_nov": [null, "NOT_IN_IMAGE"],
        "position_2_nov": [null, "NOT_IN_IMAGE"],
        "four_week_change_bps": [null, "NOT_IN_IMAGE"]
      },
      "jpy-currency": {
        "current_percentile": [9, "VERIFIED"],
        "position_30_nov": [null, "NOT_IN_IMAGE"],
        "position_2_nov": [null, "NOT_IN_IMAGE"],
        "four_week_change_bps": [null, "NOT_IN_IMAGE"]
      },
      "eur-currency": {
        "current_percentile": [3, "VERIFIED"],
        "position_30_nov": [null, "NOT_IN_IMAGE"],
        "position_2_nov": [null, "NOT_IN_IMAGE"],
        "four_week_change_bps": [null, "NOT_IN_IMAGE"]
      }
    }
  },
  "jpm-fund-flows-2026-10-28": {
    "asOf": "2026-10-28",
    "asOfPrecision": "day",
    "withheld": [],
    "values": {},
    "rows": {
      "all-equities": {
        "four_wk_avg_bn": [21, "VERIFIED"],
        "avg_2025_bn": [8.1, "VERIFIED"],
        "percentile_dot": [0.95, "AXIS_ESTIMATE"]
      },
      "all-bonds": {
        "four_wk_avg_bn": [5.1, "VERIFIED"],
        "avg_2025_bn": [11.3, "VERIFIED"],
        "percentile_dot": [0.35, "AXIS_ESTIMATE"]
      },
      "us-equities": {
        "four_wk_avg_bn": [7.1, "VERIFIED"],
        "avg_2025_bn": [3.5, "VERIFIED"],
        "percentile_dot": [0.8, "AXIS_ESTIMATE"]
      },
      "us-bonds": {
        "four_wk_avg_bn": [3.2, "VERIFIED"],
        "avg_2025_bn": [4.3, "VERIFIED"],
        "percentile_dot": [0.4, "AXIS_ESTIMATE"]
      },
      "non-us-equities": {
        "four_wk_avg_bn": [14, "VERIFIED"],
        "avg_2025_bn": [4.6, "VERIFIED"],
        "percentile_dot": [0.9, "AXIS_ESTIMATE"]
      },
      "non-us-bonds": {
        "four_wk_avg_bn": [1.9, "VERIFIED"],
        "avg_2025_bn": [7, "VERIFIED"],
        "percentile_dot": [0.3, "AXIS_ESTIMATE"]
      },
      "us-hg-bonds": {
        "four_wk_avg_bn": [10.1, "VERIFIED"],
        "avg_2025_bn": [3.4, "VERIFIED"],
        "percentile_dot": [0.95, "AXIS_ESTIMATE"]
      },
      "us-hy-bonds": {
        "four_wk_avg_bn": [0, "VERIFIED"],
        "avg_2025_bn": [0.4, "VERIFIED"],
        "percentile_dot": [0.5, "AXIS_ESTIMATE"]
      },
      "us-lev-loans": {
        "four_wk_avg_bn": [1, "VERIFIED"],
        "avg_2025_bn": [0, "VERIFIED"],
        "percentile_dot": [0.95, "AXIS_ESTIMATE"]
      },
      "us-mmfs": {
        "four_wk_avg_bn": [1, "VERIFIED"],
        "avg_2025_bn": [4, "VERIFIED"],
        "percentile_dot": [0.4, "AXIS_ESTIMATE"]
      },
      "em-equities": {
        "four_wk_avg_bn": [3.8, "VERIFIED"],
        "avg_2025_bn": [0.9, "VERIFIED"],
        "percentile_dot": [0.95, "AXIS_ESTIMATE"]
      },
      "em-bonds": {
        "four_wk_avg_bn": [-0.04, "VERIFIED"],
        "avg_2025_bn": [0.5, "VERIFIED"],
        "percentile_dot": [0.35, "AXIS_ESTIMATE"]
      },
      "japan-equities": {
        "four_wk_avg_bn": [2.6, "VERIFIED"],
        "avg_2025_bn": [-0.1, "VERIFIED"],
        "percentile_dot": [0.95, "AXIS_ESTIMATE"]
      },
      "china-equities": {
        "four_wk_avg_bn": [-0.53, "VERIFIED"],
        "avg_2025_bn": [-0.15, "VERIFIED"],
        "percentile_dot": [0.15, "AXIS_ESTIMATE"]
      },
      "europe-equities": {
        "four_wk_avg_bn": [-0.3, "VERIFIED"],
        "avg_2025_bn": [0.9, "VERIFIED"],
        "percentile_dot": [0.5, "AXIS_ESTIMATE"]
      },
      "europe-bonds": {
        "four_wk_avg_bn": [0.2, "VERIFIED"],
        "avg_2025_bn": [4.3, "VERIFIED"],
        "percentile_dot": [0.25, "AXIS_ESTIMATE"]
      },
      "europe-hg-bonds": {
        "four_wk_avg_bn": [0.1, "VERIFIED"],
        "avg_2025_bn": [0.9, "VERIFIED"],
        "percentile_dot": [0.35, "AXIS_ESTIMATE"]
      },
      "europe-hy-bonds": {
        "four_wk_avg_bn": [0.02, "VERIFIED"],
        "avg_2025_bn": [0.17, "VERIFIED"],
        "percentile_dot": [0.4, "AXIS_ESTIMATE"]
      },
      "europe-mmfs": {
        "four_wk_avg_bn": [21.5, "VERIFIED"],
        "avg_2025_bn": [3.8, "VERIFIED"],
        "percentile_dot": [1, "AXIS_ESTIMATE"]
      },
      "other-equities": {
        "four_wk_avg_bn": [8.28, "VERIFIED"],
        "avg_2025_bn": [3, "VERIFIED"],
        "percentile_dot": [0.85, "AXIS_ESTIMATE"]
      }
    }
  },
  "jpm-fund-flows-2026-11-25": {
    "asOf": "2026-11-25",
    "asOfPrecision": "day",
    "withheld": [],
    "values": {},
    "rows": {
      "all-equities": {
        "four_wk_avg_bn": [45.9, "VERIFIED"],
        "avg_2025_bn": [8.1, "VERIFIED"],
        "percentile_dot": [1, "AXIS_ESTIMATE"]
      },
      "all-bonds": {
        "four_wk_avg_bn": [-3.7, "VERIFIED"],
        "avg_2025_bn": [11.3, "VERIFIED"],
        "percentile_dot": [0.1, "AXIS_ESTIMATE"]
      },
      "us-equities": {
        "four_wk_avg_bn": [30.3, "VERIFIED"],
        "avg_2025_bn": [3.5, "VERIFIED"],
        "percentile_dot": [1, "AXIS_ESTIMATE"]
      },
      "us-bonds": {
        "four_wk_avg_bn": [-2.1, "VERIFIED"],
        "avg_2025_bn": [4.3, "VERIFIED"],
        "percentile_dot": [0.1, "AXIS_ESTIMATE"]
      },
      "non-us-equities": {
        "four_wk_avg_bn": [15.6, "VERIFIED"],
        "avg_2025_bn": [4.6, "VERIFIED"],
        "percentile_dot": [0.95, "AXIS_ESTIMATE"]
      },
      "non-us-bonds": {
        "four_wk_avg_bn": [-1.6, "VERIFIED"],
        "avg_2025_bn": [7, "VERIFIED"],
        "percentile_dot": [0.15, "AXIS_ESTIMATE"]
      },
      "us-hg-bonds": {
        "four_wk_avg_bn": [3.5, "VERIFIED"],
        "avg_2025_bn": [3.4, "VERIFIED"],
        "percentile_dot": [0.45, "AXIS_ESTIMATE"]
      },
      "us-hy-bonds": {
        "four_wk_avg_bn": [0.3, "VERIFIED"],
        "avg_2025_bn": [0.4, "VERIFIED"],
        "percentile_dot": [0.6, "AXIS_ESTIMATE"]
      },
      "us-lev-loans": {
        "four_wk_avg_bn": [0.8, "VERIFIED"],
        "avg_2025_bn": [0, "VERIFIED"],
        "percentile_dot": [0.85, "AXIS_ESTIMATE"]
      },
      "us-mmfs": {
        "four_wk_avg_bn": [0.9, "VERIFIED"],
        "avg_2025_bn": [4, "VERIFIED"],
        "percentile_dot": [0.4, "AXIS_ESTIMATE"]
      },
      "em-equities": {
        "four_wk_avg_bn": [5.6, "VERIFIED"],
        "avg_2025_bn": [1, "VERIFIED"],
        "percentile_dot": [1, "AXIS_ESTIMATE"]
      },
      "em-bonds": {
        "four_wk_avg_bn": [-0.6, "VERIFIED"],
        "avg_2025_bn": [0.5, "VERIFIED"],
        "percentile_dot": [0.1, "AXIS_ESTIMATE"]
      },
      "japan-equities": {
        "four_wk_avg_bn": [0, "VERIFIED"],
        "avg_2025_bn": [-0.1, "VERIFIED"],
        "percentile_dot": [0.35, "AXIS_ESTIMATE"]
      },
      "china-equities": {
        "four_wk_avg_bn": [-0.52, "VERIFIED"],
        "avg_2025_bn": [-0.15, "VERIFIED"],
        "percentile_dot": [0.15, "AXIS_ESTIMATE"]
      },
      "europe-equities": {
        "four_wk_avg_bn": [0.2, "VERIFIED"],
        "avg_2025_bn": [0.9, "VERIFIED"],
        "percentile_dot": [0.65, "AXIS_ESTIMATE"]
      },
      "europe-bonds": {
        "four_wk_avg_bn": [-0.8, "VERIFIED"],
        "avg_2025_bn": [4.3, "VERIFIED"],
        "percentile_dot": [0.15, "AXIS_ESTIMATE"]
      },
      "europe-hg-bonds": {
        "four_wk_avg_bn": [0.3, "VERIFIED"],
        "avg_2025_bn": [0.9, "VERIFIED"],
        "percentile_dot": [0.45, "AXIS_ESTIMATE"]
      },
      "europe-hy-bonds": {
        "four_wk_avg_bn": [0.21, "VERIFIED"],
        "avg_2025_bn": [0.17, "VERIFIED"],
        "percentile_dot": [0.7, "AXIS_ESTIMATE"]
      },
      "europe-mmfs": {
        "four_wk_avg_bn": [4.6, "VERIFIED"],
        "avg_2025_bn": [3.8, "VERIFIED"],
        "percentile_dot": [0.65, "AXIS_ESTIMATE"]
      },
      "other-equities": {
        "four_wk_avg_bn": [10.22, "VERIFIED"],
        "avg_2025_bn": [3, "VERIFIED"],
        "percentile_dot": [0.95, "AXIS_ESTIMATE"]
      }
    }
  }
};
