/**
 * Signed-off values for public/data/bank-prints/gs-boa.json, transcribed from
 * the Research Lead sign-off of 2026-12-05. A print value is [value, status];
 * null means the chart prints no readable number. `withheld` keys are signed
 * but marked do-not-publish, so they never enter the public file.
 */
export const SIGNOFF = {
  "gs-sentiment-2026-11-20": {
    "asOf": "2026-11-20",
    "asOfPrecision": "day",
    "withheld": [],
    "values": {
      "sentiment_z": [0.7, "VERIFIED"],
      "stretched_threshold": [1, "AXIS_ESTIMATE"],
      "light_threshold": [-1, "AXIS_ESTIMATE"]
    }
  },
  "gs-sentiment-2026-12-04": {
    "asOf": "2026-12-04",
    "asOfPrecision": "day",
    "withheld": [],
    "values": {
      "sentiment_z": [0.7, "VERIFIED"],
      "stretched_threshold": [1, "VERIFIED"],
      "light_threshold": [-1, "VERIFIED"]
    }
  },
  "boa-fms-cash-2026-11": {
    "asOf": "2026-11",
    "asOfPrecision": "month",
    "withheld": ["high_cash_guide_line", "low_cash_guide_line"],
    "values": {
      "cash_level_pct_aum": [3.6, "VERIFIED"],
      "prior_cash_level_pct_aum": [3.9, "VERIFIED"]
    }
  },
  "boa-sell-side-indicator-2026-11": {
    "asOf": "2026-11",
    "asOfPrecision": "month",
    "withheld": [],
    "values": {
      "latest": [57, "VERIFIED"],
      "sell_threshold": [57.5, "VERIFIED"],
      "buy_threshold": [51.3, "VERIFIED"],
      "fifteen_year_average": [54.4, "VERIFIED"],
      "monthly_change_bank_stated": [-0.2, "VERIFIED"]
    }
  },
  "boa-client-net-buying-2026-w1123": {
    "asOf": "11/23-11/27",
    "asOfPrecision": "printed",
    "withheld": ["hedge_funds_last_week"],
    "values": {
      "total_last_week": [1500, "AXIS_ESTIMATE"],
      "total_4wk_avg": [450, "AXIS_ESTIMATE"],
      "institutional_last_week": [1925, "AXIS_ESTIMATE"],
      "institutional_4wk_avg": [2860, "AXIS_ESTIMATE"],
      "hedge_funds_4wk_avg": [-915, "AXIS_ESTIMATE"],
      "retail_last_week": [-495, "AXIS_ESTIMATE"],
      "retail_4wk_avg": [-1475, "AXIS_ESTIMATE"]
    }
  },
  "gs-systematic-macro-equity-2026-12-04": {
    "asOf": "2026-12-04",
    "asOfPrecision": "day",
    "withheld": ["dotted_reference_line"],
    "values": {
      "length_trough_this_week": [2.5, "VERIFIED"],
      "length_now": [3, "VERIFIED"],
      "true_percentile_band": ["below 10th percentile (single digits for most of the week)", "VERIFIED"],
      "baseline_1m_buying": [95, "VERIFIED"],
      "length_after_baseline": [5, "VERIFIED"],
      "chart_last_value": [140, "AXIS_ESTIMATE"]
    }
  },
  "gs-systematic-flows-2026-12-02": {
    "asOf": "2026-12-02",
    "asOfPrecision": "published",
    "withheld": ["chart_last_3m_change_axis_read"],
    "values": {
      "sold_last_3m": [-270, "VERIFIED"],
      "expected_1w_total": [80, "VERIFIED"],
      "expected_1w_cta": [64, "VERIFIED"],
      "expected_1w_vol_control": [16, "VERIFIED"],
      "expected_1w_risk_parity": [0, "VERIFIED"],
      "expected_1m_total": [170, "VERIFIED"],
      "expected_1m_cta": [152, "VERIFIED"],
      "expected_1m_vol_control": [8, "VERIFIED"],
      "expected_1m_risk_parity": [10, "VERIFIED"]
    }
  },
  "gs-prime-hf-global-equities-flow-2026-11-18": {
    "asOf": "2026-11-18",
    "asOfPrecision": "day",
    "withheld": [],
    "values": {
      "ytd_net_trading_flow_latest": [-5.2, "AXIS_ESTIMATE"],
      "four_week_gross_flow_marker_nov13": [-2.3, "AXIS_ESTIMATE"],
      "four_week_gross_flow_latest_bar": [null, "UNREADABLE"],
      "long_to_short_sales_ratio_text": ["~3 to 1", "VERIFIED"],
      "de_grossing_rank_text": ["largest 4-week de-grossing since Feb '23; one of the largest in the past decade", "VERIFIED"]
    }
  }
};
