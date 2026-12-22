/**
 * finance-backend `docs/model-lab-capabilities.v1.json` at commit 9bfa1f2 (PR #321: the listings come from `feature_store.instrument`), copied as served:
 * the served payload for a viewer on the `internal` plan.
 * The backend file is the source of truth; this copy is never sent. Re-copy it whenever the export changes:
 *   git -C <finance-backend> show <commit>:docs/model-lab-capabilities.v1.json, pasted after `= ` below.
 */
export const CAPABILITIES_V1: unknown = {
  "constraints": [
    {
      "availability": null,
      "effect": "block",
      "message": "Ridge predicts a return, so it cannot test a gain before a loss.",
      "reason_code": "invalid",
      "setting": "model",
      "values": [
        "ridge"
      ],
      "when": [
        {
          "label": [
            "barrier"
          ]
        }
      ]
    },
    {
      "availability": {
        "reason": "Scaling with confidence works only with a probability model for now.",
        "state": "not_yet"
      },
      "effect": "block",
      "message": "Scaling with confidence works only with a probability model for now.",
      "reason_code": "not_available",
      "setting": "sizing",
      "values": [
        "conviction"
      ],
      "when": [
        {
          "label": [
            "barrier"
          ]
        },
        {
          "model": [
            "ridge"
          ]
        }
      ]
    },
    {
      "availability": null,
      "effect": "adjust",
      "message": "Staying in until confidence drops applies only to probability models; it is off here.",
      "reason_code": "adjusted",
      "setting": "exitgap",
      "values": null,
      "when": [
        {
          "exitgap_below_conf": [
            true
          ],
          "label": [
            "barrier"
          ]
        },
        {
          "exitgap_below_conf": [
            true
          ],
          "model": [
            "ridge"
          ]
        }
      ]
    },
    {
      "availability": null,
      "effect": "adjust",
      "message": "Staying in until confidence drops applies to long-only runs; with long and short it is off.",
      "reason_code": "adjusted",
      "setting": "exitgap",
      "values": null,
      "when": [
        {
          "direction": [
            "long_short"
          ],
          "exitgap_below_conf": [
            true
          ]
        }
      ]
    },
    {
      "availability": {
        "reason": "Beating cash needs an interest rate the data does not have yet.",
        "state": "not_yet"
      },
      "effect": "block",
      "message": "Beating cash needs an interest rate the data does not have yet.",
      "reason_code": "not_available",
      "setting": "bench",
      "values": [
        "cash"
      ],
      "when": [
        {
          "label": [
            "outperform"
          ]
        }
      ]
    },
    {
      "availability": null,
      "effect": "adjust",
      "message": "The placebo checks run only on a test of one variant for now.",
      "reason_code": "adjusted",
      "setting": "rigor",
      "values": [
        "thorough"
      ],
      "when": [
        {
          "variants_above": [
            1
          ]
        }
      ]
    },
    {
      "availability": null,
      "effect": "block",
      "message": "Ridge predicts a return, so a margin does not change what it learns.",
      "reason_code": "invalid",
      "setting": "margin",
      "values": null,
      "when": [
        {
          "model": [
            "ridge"
          ]
        }
      ]
    }
  ],
  "example": false,
  "features": {
    "base_columns": [
      "daily_return",
      "log_return"
    ],
    "catalogue": [
      {
        "asof_timing": "close_t",
        "availability": {
          "reason": null,
          "state": "available"
        },
        "description": "Simple close-to-close return using data available through close(T).",
        "group": "base",
        "id": "daily_return",
        "in_runs": true,
        "lookback_days": 1,
        "minimum_lag_days": 1,
        "source": "technical",
        "table": "feature_store.technical_features_daily"
      },
      {
        "asof_timing": "close_t",
        "availability": {
          "reason": null,
          "state": "available"
        },
        "description": "Log close-to-close return using data available through close(T).",
        "group": "base",
        "id": "log_return",
        "in_runs": true,
        "lookback_days": 1,
        "minimum_lag_days": 1,
        "source": "technical",
        "table": "feature_store.technical_features_daily"
      },
      {
        "asof_timing": "close_t",
        "availability": {
          "reason": null,
          "state": "available"
        },
        "description": "5-day trailing close return.",
        "group": "Momentum",
        "id": "ret_5d",
        "in_runs": true,
        "lookback_days": 5,
        "minimum_lag_days": 1,
        "source": "technical",
        "table": "feature_store.technical_features_daily"
      },
      {
        "asof_timing": "close_t",
        "availability": {
          "reason": null,
          "state": "available"
        },
        "description": "10-day trailing close return.",
        "group": "Momentum",
        "id": "ret_10d",
        "in_runs": true,
        "lookback_days": 10,
        "minimum_lag_days": 1,
        "source": "technical",
        "table": "feature_store.technical_features_daily"
      },
      {
        "asof_timing": "close_t",
        "availability": {
          "reason": null,
          "state": "available"
        },
        "description": "20-day trailing close return.",
        "group": "Momentum",
        "id": "ret_20d",
        "in_runs": true,
        "lookback_days": 20,
        "minimum_lag_days": 1,
        "source": "technical",
        "table": "feature_store.technical_features_daily"
      },
      {
        "asof_timing": "close_t",
        "availability": {
          "reason": null,
          "state": "available"
        },
        "description": "Relative distance from close(T) to SMA 200.",
        "group": "Momentum",
        "id": "dist_sma_200",
        "in_runs": true,
        "lookback_days": 200,
        "minimum_lag_days": 1,
        "source": "technical",
        "table": "feature_store.technical_features_daily"
      },
      {
        "asof_timing": "close_t",
        "availability": {
          "reason": null,
          "state": "available"
        },
        "description": "20-day rolling linear-regression slope of SMA 200; raw slope is stored rather than the monolith's normalized ratio.",
        "group": "Momentum",
        "id": "slope_sma_200_20",
        "in_runs": true,
        "lookback_days": 220,
        "minimum_lag_days": 1,
        "source": "technical",
        "table": "feature_store.technical_features_daily"
      },
      {
        "asof_timing": "close_t",
        "availability": {
          "reason": null,
          "state": "available"
        },
        "description": "14-day EWM-style RSI computed from close-only returns, matching the original Finance helper.",
        "group": "Momentum",
        "id": "rsi_14",
        "in_runs": true,
        "lookback_days": 14,
        "minimum_lag_days": 1,
        "source": "technical",
        "table": "feature_store.technical_features_daily"
      },
      {
        "asof_timing": "close_t",
        "availability": {
          "reason": null,
          "state": "available"
        },
        "description": "Annualized rolling volatility of log returns over 20 trading days.",
        "group": "Volatility",
        "id": "rolling_vol_20",
        "in_runs": true,
        "lookback_days": 20,
        "minimum_lag_days": 1,
        "source": "technical",
        "table": "feature_store.technical_features_daily"
      },
      {
        "asof_timing": "close_t",
        "availability": {
          "reason": null,
          "state": "available"
        },
        "description": "Annualized rolling volatility of log returns over 60 trading days.",
        "group": "Volatility",
        "id": "rolling_vol_60",
        "in_runs": true,
        "lookback_days": 60,
        "minimum_lag_days": 1,
        "source": "technical",
        "table": "feature_store.technical_features_daily"
      },
      {
        "asof_timing": "close_t",
        "availability": {
          "reason": null,
          "state": "available"
        },
        "description": "Wilder-smoothed ATR 14 normalized by close(T).",
        "group": "Volatility",
        "id": "atr_norm_14",
        "in_runs": true,
        "lookback_days": 14,
        "minimum_lag_days": 1,
        "source": "technical",
        "table": "feature_store.technical_features_daily"
      },
      {
        "asof_timing": "close_t",
        "availability": {
          "reason": null,
          "state": "available"
        },
        "description": "Relative Bollinger band width scaled by close(T), matching the original Finance helper.",
        "group": "Volatility",
        "id": "bb_width_20_2",
        "in_runs": true,
        "lookback_days": 20,
        "minimum_lag_days": 1,
        "source": "technical",
        "table": "feature_store.technical_features_daily"
      },
      {
        "asof_timing": "close_t",
        "availability": {
          "reason": null,
          "state": "available"
        },
        "description": "Current volume relative to a 20-day rolling average volume with half-window warmup availability.",
        "group": "Liquidity",
        "id": "relative_volume_20",
        "in_runs": true,
        "lookback_days": 20,
        "minimum_lag_days": 1,
        "source": "technical",
        "table": "feature_store.technical_features_daily"
      },
      {
        "asof_timing": "close_t",
        "availability": {
          "reason": null,
          "state": "available"
        },
        "description": "20-day average daily volume with half-window warmup availability, matching the original Finance builder.",
        "group": "Liquidity",
        "id": "adv_20",
        "in_runs": true,
        "lookback_days": 20,
        "minimum_lag_days": 1,
        "source": "technical",
        "table": "feature_store.technical_features_daily"
      },
      {
        "asof_timing": "close_t",
        "availability": {
          "reason": "No family a run can choose takes this measure yet.",
          "state": "not_yet"
        },
        "description": "14-day Wilder-smoothed average true range using OHLC inputs through T.",
        "group": "outside",
        "id": "atr_14",
        "in_runs": false,
        "lookback_days": 14,
        "minimum_lag_days": 1,
        "source": "technical",
        "table": "feature_store.technical_features_daily"
      },
      {
        "asof_timing": "close_t",
        "availability": {
          "reason": "No family a run can choose takes this measure yet.",
          "state": "not_yet"
        },
        "description": "Lower Bollinger Band with 20-day mean and 2 standard deviations.",
        "group": "outside",
        "id": "bb_lower_20_2",
        "in_runs": false,
        "lookback_days": 20,
        "minimum_lag_days": 1,
        "source": "technical",
        "table": "feature_store.technical_features_daily"
      },
      {
        "asof_timing": "close_t",
        "availability": {
          "reason": "No family a run can choose takes this measure yet.",
          "state": "not_yet"
        },
        "description": "Upper Bollinger Band with 20-day mean and 2 standard deviations.",
        "group": "outside",
        "id": "bb_upper_20_2",
        "in_runs": false,
        "lookback_days": 20,
        "minimum_lag_days": 1,
        "source": "technical",
        "table": "feature_store.technical_features_daily"
      },
      {
        "asof_timing": "close_t",
        "availability": {
          "reason": "No family a run can choose takes this measure yet.",
          "state": "not_yet"
        },
        "description": "Bollinger z-score using 20-day mean and standard deviation.",
        "group": "outside",
        "id": "bb_zscore_20_2",
        "in_runs": false,
        "lookback_days": 20,
        "minimum_lag_days": 1,
        "source": "technical",
        "table": "feature_store.technical_features_daily"
      },
      {
        "asof_timing": "macro_asof_t",
        "availability": {
          "reason": "No family a run can choose takes this measure yet.",
          "state": "not_yet"
        },
        "description": "63-day change in labor force participation. Null when the upstream source series is unavailable.",
        "group": "outside",
        "id": "civpart_63d_change",
        "in_runs": false,
        "lookback_days": 63,
        "minimum_lag_days": 1,
        "source": "macro",
        "table": "feature_store.macro_features_daily"
      },
      {
        "asof_timing": "macro_asof_t",
        "availability": {
          "reason": "No family a run can choose takes this measure yet.",
          "state": "not_yet"
        },
        "description": "Year-over-year core CPI inflation. Null when the upstream source series is unavailable.",
        "group": "outside",
        "id": "corecpi_yoy",
        "in_runs": false,
        "lookback_days": 252,
        "minimum_lag_days": 1,
        "source": "macro",
        "table": "feature_store.macro_features_daily"
      },
      {
        "asof_timing": "static",
        "availability": {
          "reason": "No family a run can choose takes this measure yet.",
          "state": "not_yet"
        },
        "description": "Static country code inferred from the entity symbol suffix; symbols without a suffix map to US.",
        "group": "outside",
        "id": "country",
        "in_runs": false,
        "lookback_days": null,
        "minimum_lag_days": 0,
        "source": "entity_attribute",
        "table": "feature_store.instrument"
      },
      {
        "asof_timing": "macro_asof_t",
        "availability": {
          "reason": "No family a run can choose takes this measure yet.",
          "state": "not_yet"
        },
        "description": "Three-month annualized headline CPI inflation. Null when the upstream source series is unavailable.",
        "group": "outside",
        "id": "cpi_3m_annualized",
        "in_runs": false,
        "lookback_days": 63,
        "minimum_lag_days": 1,
        "source": "macro",
        "table": "feature_store.macro_features_daily"
      },
      {
        "asof_timing": "macro_asof_t",
        "availability": {
          "reason": "No family a run can choose takes this measure yet.",
          "state": "not_yet"
        },
        "description": "Year-over-year headline CPI inflation. Null when the upstream source series is unavailable.",
        "group": "outside",
        "id": "cpi_yoy",
        "in_runs": false,
        "lookback_days": 252,
        "minimum_lag_days": 1,
        "source": "macro",
        "table": "feature_store.macro_features_daily"
      },
      {
        "asof_timing": "macro_asof_t",
        "availability": {
          "reason": "No family a run can choose takes this measure yet.",
          "state": "not_yet"
        },
        "description": "20-day credit momentum measured as the 20-day delta in high-yield spread.",
        "group": "outside",
        "id": "credit_momentum_20d",
        "in_runs": false,
        "lookback_days": 20,
        "minimum_lag_days": 1,
        "source": "macro",
        "table": "feature_store.macro_features_daily"
      },
      {
        "asof_timing": "macro_asof_t",
        "availability": {
          "reason": "No family a run can choose takes this measure yet.",
          "state": "not_yet"
        },
        "description": "Available component count for credit stress composite.",
        "group": "outside",
        "id": "credit_stress_component_count",
        "in_runs": false,
        "lookback_days": 252,
        "minimum_lag_days": 1,
        "source": "macro",
        "table": "feature_store.macro_features_daily"
      },
      {
        "asof_timing": "macro_asof_t",
        "availability": {
          "reason": "No family a run can choose takes this measure yet.",
          "state": "not_yet"
        },
        "description": "Total component count for credit stress composite.",
        "group": "outside",
        "id": "credit_stress_component_total",
        "in_runs": false,
        "lookback_days": 252,
        "minimum_lag_days": 1,
        "source": "macro",
        "table": "feature_store.macro_features_daily"
      },
      {
        "asof_timing": "macro_asof_t",
        "availability": {
          "reason": "No family a run can choose takes this measure yet.",
          "state": "not_yet"
        },
        "description": "Binary indicator that credit stress composite has partial coverage.",
        "group": "outside",
        "id": "credit_stress_partial_coverage",
        "in_runs": false,
        "lookback_days": 252,
        "minimum_lag_days": 1,
        "source": "macro",
        "table": "feature_store.macro_features_daily"
      },
      {
        "asof_timing": "macro_asof_t",
        "availability": {
          "reason": "No family a run can choose takes this measure yet.",
          "state": "not_yet"
        },
        "description": "Composite credit stress score.",
        "group": "outside",
        "id": "credit_stress_score",
        "in_runs": false,
        "lookback_days": 252,
        "minimum_lag_days": 1,
        "source": "macro",
        "table": "feature_store.macro_features_daily"
      },
      {
        "asof_timing": "close_t",
        "availability": {
          "reason": "No family a run can choose takes this measure yet.",
          "state": "not_yet"
        },
        "description": "Date-level cross-sectional percentile rank of daily_return across the research population of that day.",
        "group": "outside",
        "id": "cs_rank_daily_return",
        "in_runs": false,
        "lookback_days": 1,
        "minimum_lag_days": 1,
        "source": "cross_sectional",
        "table": "feature_store.cross_sectional_features_daily"
      },
      {
        "asof_timing": "close_t",
        "availability": {
          "reason": "No family a run can choose takes this measure yet.",
          "state": "not_yet"
        },
        "description": "Date-level cross-sectional percentile rank of dist_sma_200 across the research population of that day.",
        "group": "outside",
        "id": "cs_rank_dist_sma_200",
        "in_runs": false,
        "lookback_days": 200,
        "minimum_lag_days": 1,
        "source": "cross_sectional",
        "table": "feature_store.cross_sectional_features_daily"
      },
      {
        "asof_timing": "close_t",
        "availability": {
          "reason": "No family a run can choose takes this measure yet.",
          "state": "not_yet"
        },
        "description": "Date-level cross-sectional percentile rank of kaufman_efficiency across the research population of that day.",
        "group": "outside",
        "id": "cs_rank_kaufman_efficiency",
        "in_runs": false,
        "lookback_days": 20,
        "minimum_lag_days": 1,
        "source": "cross_sectional",
        "table": "feature_store.cross_sectional_features_daily"
      },
      {
        "asof_timing": "close_t",
        "availability": {
          "reason": "No family a run can choose takes this measure yet.",
          "state": "not_yet"
        },
        "description": "Date-level cross-sectional percentile rank of price_dist_z200 across the research population of that day.",
        "group": "outside",
        "id": "cs_rank_price_dist_z200",
        "in_runs": false,
        "lookback_days": 252,
        "minimum_lag_days": 1,
        "source": "cross_sectional",
        "table": "feature_store.cross_sectional_features_daily"
      },
      {
        "asof_timing": "close_t",
        "availability": {
          "reason": "No family a run can choose takes this measure yet.",
          "state": "not_yet"
        },
        "description": "Date-level cross-sectional percentile rank of ret_20d across the research population of that day.",
        "group": "outside",
        "id": "cs_rank_ret_20d",
        "in_runs": false,
        "lookback_days": 20,
        "minimum_lag_days": 1,
        "source": "cross_sectional",
        "table": "feature_store.cross_sectional_features_daily"
      },
      {
        "asof_timing": "close_t",
        "availability": {
          "reason": "No family a run can choose takes this measure yet.",
          "state": "not_yet"
        },
        "description": "Date-level cross-sectional percentile rank of ret_5d across the research population of that day.",
        "group": "outside",
        "id": "cs_rank_ret_5d",
        "in_runs": false,
        "lookback_days": 5,
        "minimum_lag_days": 1,
        "source": "cross_sectional",
        "table": "feature_store.cross_sectional_features_daily"
      },
      {
        "asof_timing": "close_t",
        "availability": {
          "reason": "No family a run can choose takes this measure yet.",
          "state": "not_yet"
        },
        "description": "Date-level cross-sectional percentile rank of rolling_vol_20 across the research population of that day.",
        "group": "outside",
        "id": "cs_rank_rolling_vol_20",
        "in_runs": false,
        "lookback_days": 20,
        "minimum_lag_days": 1,
        "source": "cross_sectional",
        "table": "feature_store.cross_sectional_features_daily"
      },
      {
        "asof_timing": "close_t",
        "availability": {
          "reason": "No family a run can choose takes this measure yet.",
          "state": "not_yet"
        },
        "description": "Date-level cross-sectional percentile rank of rsi_14 across the research population of that day.",
        "group": "outside",
        "id": "cs_rank_rsi_14",
        "in_runs": false,
        "lookback_days": 14,
        "minimum_lag_days": 1,
        "source": "cross_sectional",
        "table": "feature_store.cross_sectional_features_daily"
      },
      {
        "asof_timing": "close_t",
        "availability": {
          "reason": "No family a run can choose takes this measure yet.",
          "state": "not_yet"
        },
        "description": "Date-level cross-sectional percentile rank of vol_macro_stress_max across the research population of that day.",
        "group": "outside",
        "id": "cs_rank_vol_macro_stress_max",
        "in_runs": false,
        "lookback_days": 252,
        "minimum_lag_days": 1,
        "source": "cross_sectional",
        "table": "feature_store.cross_sectional_features_daily"
      },
      {
        "asof_timing": "close_t",
        "availability": {
          "reason": "No family a run can choose takes this measure yet.",
          "state": "not_yet"
        },
        "description": "Date-level cross-sectional percentile rank of vol_macro_stress_mean across the research population of that day.",
        "group": "outside",
        "id": "cs_rank_vol_macro_stress_mean",
        "in_runs": false,
        "lookback_days": 252,
        "minimum_lag_days": 1,
        "source": "cross_sectional",
        "table": "feature_store.cross_sectional_features_daily"
      },
      {
        "asof_timing": "macro_asof_t",
        "availability": {
          "reason": "No family a run can choose takes this measure yet.",
          "state": "not_yet"
        },
        "description": "252-day rolling z-score of the DBC commodity index. Null when the upstream source series is unavailable.",
        "group": "outside",
        "id": "dbc_z_252",
        "in_runs": false,
        "lookback_days": 252,
        "minimum_lag_days": 1,
        "source": "macro",
        "table": "feature_store.macro_features_daily"
      },
      {
        "asof_timing": "close_t",
        "availability": {
          "reason": "No family a run can choose takes this measure yet.",
          "state": "not_yet"
        },
        "description": "Relative distance from close(T) to SMA 100.",
        "group": "outside",
        "id": "dist_sma_100",
        "in_runs": false,
        "lookback_days": 100,
        "minimum_lag_days": 1,
        "source": "technical",
        "table": "feature_store.technical_features_daily"
      },
      {
        "asof_timing": "close_t",
        "availability": {
          "reason": "No family a run can choose takes this measure yet.",
          "state": "not_yet"
        },
        "description": "12-day exponential moving average of close.",
        "group": "outside",
        "id": "ema_12",
        "in_runs": false,
        "lookback_days": 12,
        "minimum_lag_days": 1,
        "source": "technical",
        "table": "feature_store.technical_features_daily"
      },
      {
        "asof_timing": "close_t",
        "availability": {
          "reason": "No family a run can choose takes this measure yet.",
          "state": "not_yet"
        },
        "description": "26-day exponential moving average of close.",
        "group": "outside",
        "id": "ema_26",
        "in_runs": false,
        "lookback_days": 26,
        "minimum_lag_days": 1,
        "source": "technical",
        "table": "feature_store.technical_features_daily"
      },
      {
        "asof_timing": "macro_asof_t",
        "availability": {
          "reason": "No family a run can choose takes this measure yet.",
          "state": "not_yet"
        },
        "description": "Available component count for energy stress composite.",
        "group": "outside",
        "id": "energy_stress_component_count",
        "in_runs": false,
        "lookback_days": 252,
        "minimum_lag_days": 1,
        "source": "macro",
        "table": "feature_store.macro_features_daily"
      },
      {
        "asof_timing": "macro_asof_t",
        "availability": {
          "reason": "No family a run can choose takes this measure yet.",
          "state": "not_yet"
        },
        "description": "Total component count for energy stress composite.",
        "group": "outside",
        "id": "energy_stress_component_total",
        "in_runs": false,
        "lookback_days": 252,
        "minimum_lag_days": 1,
        "source": "macro",
        "table": "feature_store.macro_features_daily"
      },
      {
        "asof_timing": "macro_asof_t",
        "availability": {
          "reason": "No family a run can choose takes this measure yet.",
          "state": "not_yet"
        },
        "description": "Binary indicator that energy stress composite has partial coverage.",
        "group": "outside",
        "id": "energy_stress_partial_coverage",
        "in_runs": false,
        "lookback_days": 252,
        "minimum_lag_days": 1,
        "source": "macro",
        "table": "feature_store.macro_features_daily"
      },
      {
        "asof_timing": "macro_asof_t",
        "availability": {
          "reason": "No family a run can choose takes this measure yet.",
          "state": "not_yet"
        },
        "description": "Composite energy stress score with optional DBC support.",
        "group": "outside",
        "id": "energy_stress_score",
        "in_runs": false,
        "lookback_days": 252,
        "minimum_lag_days": 1,
        "source": "macro",
        "table": "feature_store.macro_features_daily"
      },
      {
        "asof_timing": "macro_asof_t",
        "availability": {
          "reason": "No family a run can choose takes this measure yet.",
          "state": "not_yet"
        },
        "description": "252-day rolling z-score of gasoline. Null when the upstream source series is unavailable.",
        "group": "outside",
        "id": "gasoline_z_252",
        "in_runs": false,
        "lookback_days": 252,
        "minimum_lag_days": 1,
        "source": "macro",
        "table": "feature_store.macro_features_daily"
      },
      {
        "asof_timing": "macro_asof_t",
        "availability": {
          "reason": "No family a run can choose takes this measure yet.",
          "state": "not_yet"
        },
        "description": "Binary indicator that high-yield spread is above its trailing 252-day 80th percentile threshold.",
        "group": "outside",
        "id": "high_yield_regime_high",
        "in_runs": false,
        "lookback_days": 252,
        "minimum_lag_days": 1,
        "source": "macro",
        "table": "feature_store.macro_features_daily"
      },
      {
        "asof_timing": "macro_asof_t",
        "availability": {
          "reason": "No family a run can choose takes this measure yet.",
          "state": "not_yet"
        },
        "description": "High-yield spread level feature.",
        "group": "outside",
        "id": "high_yield_spread",
        "in_runs": false,
        "lookback_days": 1,
        "minimum_lag_days": 1,
        "source": "macro",
        "table": "feature_store.macro_features_daily"
      },
      {
        "asof_timing": "macro_asof_t",
        "availability": {
          "reason": "No family a run can choose takes this measure yet.",
          "state": "not_yet"
        },
        "description": "Backward-compatible alias of high_yield_spread_change_21d.",
        "group": "outside",
        "id": "high_yield_spread_21d_change",
        "in_runs": false,
        "lookback_days": 21,
        "minimum_lag_days": 1,
        "source": "macro",
        "table": "feature_store.macro_features_daily"
      },
      {
        "asof_timing": "macro_asof_t",
        "availability": {
          "reason": "No family a run can choose takes this measure yet.",
          "state": "not_yet"
        },
        "description": "21-day change in high-yield spread.",
        "group": "outside",
        "id": "high_yield_spread_change_21d",
        "in_runs": false,
        "lookback_days": 21,
        "minimum_lag_days": 1,
        "source": "macro",
        "table": "feature_store.macro_features_daily"
      },
      {
        "asof_timing": "macro_asof_t",
        "availability": {
          "reason": "No family a run can choose takes this measure yet.",
          "state": "not_yet"
        },
        "description": "252-day rolling z-score of high-yield spread with a 60-observation minimum window.",
        "group": "outside",
        "id": "high_yield_spread_z_252",
        "in_runs": false,
        "lookback_days": 252,
        "minimum_lag_days": 1,
        "source": "macro",
        "table": "feature_store.macro_features_daily"
      },
      {
        "asof_timing": "macro_asof_t",
        "availability": {
          "reason": "No family a run can choose takes this measure yet.",
          "state": "not_yet"
        },
        "description": "Year-over-year percent change in initial jobless claims. Null when the upstream source series is unavailable.",
        "group": "outside",
        "id": "icsa_yoy",
        "in_runs": false,
        "lookback_days": 252,
        "minimum_lag_days": 1,
        "source": "macro",
        "table": "feature_store.macro_features_daily"
      },
      {
        "asof_timing": "macro_asof_t",
        "availability": {
          "reason": "No family a run can choose takes this measure yet.",
          "state": "not_yet"
        },
        "description": "Available component count for inflation stress composite.",
        "group": "outside",
        "id": "inflation_stress_component_count",
        "in_runs": false,
        "lookback_days": 252,
        "minimum_lag_days": 1,
        "source": "macro",
        "table": "feature_store.macro_features_daily"
      },
      {
        "asof_timing": "macro_asof_t",
        "availability": {
          "reason": "No family a run can choose takes this measure yet.",
          "state": "not_yet"
        },
        "description": "Total component count for inflation stress composite.",
        "group": "outside",
        "id": "inflation_stress_component_total",
        "in_runs": false,
        "lookback_days": 252,
        "minimum_lag_days": 1,
        "source": "macro",
        "table": "feature_store.macro_features_daily"
      },
      {
        "asof_timing": "macro_asof_t",
        "availability": {
          "reason": "No family a run can choose takes this measure yet.",
          "state": "not_yet"
        },
        "description": "Binary indicator that inflation stress composite has partial coverage.",
        "group": "outside",
        "id": "inflation_stress_partial_coverage",
        "in_runs": false,
        "lookback_days": 252,
        "minimum_lag_days": 1,
        "source": "macro",
        "table": "feature_store.macro_features_daily"
      },
      {
        "asof_timing": "macro_asof_t",
        "availability": {
          "reason": "No family a run can choose takes this measure yet.",
          "state": "not_yet"
        },
        "description": "Composite inflation stress score.",
        "group": "outside",
        "id": "inflation_stress_score",
        "in_runs": false,
        "lookback_days": 252,
        "minimum_lag_days": 1,
        "source": "macro",
        "table": "feature_store.macro_features_daily"
      },
      {
        "asof_timing": "close_t",
        "availability": {
          "reason": "No family a run can choose takes this measure yet.",
          "state": "not_yet"
        },
        "description": "20-day Kaufman efficiency ratio computed from close using absolute net change over absolute path length.",
        "group": "outside",
        "id": "kaufman_efficiency",
        "in_runs": false,
        "lookback_days": 20,
        "minimum_lag_days": 1,
        "source": "technical",
        "table": "feature_store.technical_features_daily"
      },
      {
        "asof_timing": "macro_asof_t",
        "availability": {
          "reason": "No family a run can choose takes this measure yet.",
          "state": "not_yet"
        },
        "description": "Available component count for labor stress composite.",
        "group": "outside",
        "id": "labor_stress_component_count",
        "in_runs": false,
        "lookback_days": 252,
        "minimum_lag_days": 1,
        "source": "macro",
        "table": "feature_store.macro_features_daily"
      },
      {
        "asof_timing": "macro_asof_t",
        "availability": {
          "reason": "No family a run can choose takes this measure yet.",
          "state": "not_yet"
        },
        "description": "Total component count for labor stress composite.",
        "group": "outside",
        "id": "labor_stress_component_total",
        "in_runs": false,
        "lookback_days": 252,
        "minimum_lag_days": 1,
        "source": "macro",
        "table": "feature_store.macro_features_daily"
      },
      {
        "asof_timing": "macro_asof_t",
        "availability": {
          "reason": "No family a run can choose takes this measure yet.",
          "state": "not_yet"
        },
        "description": "Binary indicator that labor stress composite has partial coverage.",
        "group": "outside",
        "id": "labor_stress_partial_coverage",
        "in_runs": false,
        "lookback_days": 252,
        "minimum_lag_days": 1,
        "source": "macro",
        "table": "feature_store.macro_features_daily"
      },
      {
        "asof_timing": "macro_asof_t",
        "availability": {
          "reason": "No family a run can choose takes this measure yet.",
          "state": "not_yet"
        },
        "description": "Composite labor stress score.",
        "group": "outside",
        "id": "labor_stress_score",
        "in_runs": false,
        "lookback_days": 252,
        "minimum_lag_days": 1,
        "source": "macro",
        "table": "feature_store.macro_features_daily"
      },
      {
        "asof_timing": "close_t",
        "availability": {
          "reason": "No family a run can choose takes this measure yet.",
          "state": "not_yet"
        },
        "description": "Binary indicator that MACD line crossed above signal on T.",
        "group": "outside",
        "id": "macd_cross_above_signal_3_9_5",
        "in_runs": false,
        "lookback_days": 14,
        "minimum_lag_days": 1,
        "source": "technical",
        "table": "feature_store.technical_features_daily"
      },
      {
        "asof_timing": "close_t",
        "availability": {
          "reason": "No family a run can choose takes this measure yet.",
          "state": "not_yet"
        },
        "description": "Binary indicator that MACD line crossed below signal on T.",
        "group": "outside",
        "id": "macd_cross_below_signal_3_9_5",
        "in_runs": false,
        "lookback_days": 14,
        "minimum_lag_days": 1,
        "source": "technical",
        "table": "feature_store.technical_features_daily"
      },
      {
        "asof_timing": "close_t",
        "availability": {
          "reason": "No family a run can choose takes this measure yet.",
          "state": "not_yet"
        },
        "description": "Histogram of MACD line minus MACD signal.",
        "group": "outside",
        "id": "macd_hist_3_9_5",
        "in_runs": false,
        "lookback_days": 14,
        "minimum_lag_days": 1,
        "source": "technical",
        "table": "feature_store.technical_features_daily"
      },
      {
        "asof_timing": "close_t",
        "availability": {
          "reason": "No family a run can choose takes this measure yet.",
          "state": "not_yet"
        },
        "description": "Binary indicator that MACD histogram is positive.",
        "group": "outside",
        "id": "macd_hist_positive_3_9_5",
        "in_runs": false,
        "lookback_days": 14,
        "minimum_lag_days": 1,
        "source": "technical",
        "table": "feature_store.technical_features_daily"
      },
      {
        "asof_timing": "close_t",
        "availability": {
          "reason": "No family a run can choose takes this measure yet.",
          "state": "not_yet"
        },
        "description": "Binary indicator that MACD histogram turned negative on T.",
        "group": "outside",
        "id": "macd_hist_turn_bear_3_9_5",
        "in_runs": false,
        "lookback_days": 14,
        "minimum_lag_days": 1,
        "source": "technical",
        "table": "feature_store.technical_features_daily"
      },
      {
        "asof_timing": "close_t",
        "availability": {
          "reason": "No family a run can choose takes this measure yet.",
          "state": "not_yet"
        },
        "description": "Binary indicator that MACD histogram turned positive on T.",
        "group": "outside",
        "id": "macd_hist_turn_bull_3_9_5",
        "in_runs": false,
        "lookback_days": 14,
        "minimum_lag_days": 1,
        "source": "technical",
        "table": "feature_store.technical_features_daily"
      },
      {
        "asof_timing": "close_t",
        "availability": {
          "reason": "No family a run can choose takes this measure yet.",
          "state": "not_yet"
        },
        "description": "Fast MACD line built from EMA 3 and EMA 9.",
        "group": "outside",
        "id": "macd_line_3_9",
        "in_runs": false,
        "lookback_days": 9,
        "minimum_lag_days": 1,
        "source": "technical",
        "table": "feature_store.technical_features_daily"
      },
      {
        "asof_timing": "close_t",
        "availability": {
          "reason": "No family a run can choose takes this measure yet.",
          "state": "not_yet"
        },
        "description": "Binary indicator that MACD line is above signal.",
        "group": "outside",
        "id": "macd_line_gt_signal_3_9_5",
        "in_runs": false,
        "lookback_days": 14,
        "minimum_lag_days": 1,
        "source": "technical",
        "table": "feature_store.technical_features_daily"
      },
      {
        "asof_timing": "close_t",
        "availability": {
          "reason": "No family a run can choose takes this measure yet.",
          "state": "not_yet"
        },
        "description": "Binary indicator that MACD line is below signal.",
        "group": "outside",
        "id": "macd_line_lt_signal_3_9_5",
        "in_runs": false,
        "lookback_days": 14,
        "minimum_lag_days": 1,
        "source": "technical",
        "table": "feature_store.technical_features_daily"
      },
      {
        "asof_timing": "close_t",
        "availability": {
          "reason": "No family a run can choose takes this measure yet.",
          "state": "not_yet"
        },
        "description": "Signal line for MACD 3/9 using EMA 5 of the MACD line.",
        "group": "outside",
        "id": "macd_signal_3_9_5",
        "in_runs": false,
        "lookback_days": 14,
        "minimum_lag_days": 1,
        "source": "technical",
        "table": "feature_store.technical_features_daily"
      },
      {
        "asof_timing": "macro_asof_t",
        "availability": {
          "reason": "No family a run can choose takes this measure yet.",
          "state": "not_yet"
        },
        "description": "Available component count for the legacy narrow macro stress composite.",
        "group": "outside",
        "id": "macro_stress_component_count",
        "in_runs": false,
        "lookback_days": 252,
        "minimum_lag_days": 1,
        "source": "macro",
        "table": "feature_store.macro_features_daily"
      },
      {
        "asof_timing": "macro_asof_t",
        "availability": {
          "reason": "No family a run can choose takes this measure yet.",
          "state": "not_yet"
        },
        "description": "Total component count for the legacy narrow macro stress composite.",
        "group": "outside",
        "id": "macro_stress_component_total",
        "in_runs": false,
        "lookback_days": 252,
        "minimum_lag_days": 1,
        "source": "macro",
        "table": "feature_store.macro_features_daily"
      },
      {
        "asof_timing": "macro_asof_t",
        "availability": {
          "reason": "No family a run can choose takes this measure yet.",
          "state": "not_yet"
        },
        "description": "Available family count for the full parity macro stress composite.",
        "group": "outside",
        "id": "macro_stress_family_count",
        "in_runs": false,
        "lookback_days": 252,
        "minimum_lag_days": 1,
        "source": "macro",
        "table": "feature_store.macro_features_daily"
      },
      {
        "asof_timing": "macro_asof_t",
        "availability": {
          "reason": "No family a run can choose takes this measure yet.",
          "state": "not_yet"
        },
        "description": "Total family count for the full parity macro stress composite.",
        "group": "outside",
        "id": "macro_stress_family_total",
        "in_runs": false,
        "lookback_days": 252,
        "minimum_lag_days": 1,
        "source": "macro",
        "table": "feature_store.macro_features_daily"
      },
      {
        "asof_timing": "macro_asof_t",
        "availability": {
          "reason": "No family a run can choose takes this measure yet.",
          "state": "not_yet"
        },
        "description": "Binary indicator that the full parity macro stress regime is high.",
        "group": "outside",
        "id": "macro_stress_high",
        "in_runs": false,
        "lookback_days": 252,
        "minimum_lag_days": 1,
        "source": "macro",
        "table": "feature_store.macro_features_daily"
      },
      {
        "asof_timing": "macro_asof_t",
        "availability": {
          "reason": "No family a run can choose takes this measure yet.",
          "state": "not_yet"
        },
        "description": "Available family count for market-only macro stress composite.",
        "group": "outside",
        "id": "macro_stress_market_only_family_count",
        "in_runs": false,
        "lookback_days": 252,
        "minimum_lag_days": 1,
        "source": "macro",
        "table": "feature_store.macro_features_daily"
      },
      {
        "asof_timing": "macro_asof_t",
        "availability": {
          "reason": "No family a run can choose takes this measure yet.",
          "state": "not_yet"
        },
        "description": "Total family count for market-only macro stress composite.",
        "group": "outside",
        "id": "macro_stress_market_only_family_total",
        "in_runs": false,
        "lookback_days": 252,
        "minimum_lag_days": 1,
        "source": "macro",
        "table": "feature_store.macro_features_daily"
      },
      {
        "asof_timing": "macro_asof_t",
        "availability": {
          "reason": "No family a run can choose takes this measure yet.",
          "state": "not_yet"
        },
        "description": "Binary indicator that market-only macro stress regime is high.",
        "group": "outside",
        "id": "macro_stress_market_only_high",
        "in_runs": false,
        "lookback_days": 252,
        "minimum_lag_days": 1,
        "source": "macro",
        "table": "feature_store.macro_features_daily"
      },
      {
        "asof_timing": "macro_asof_t",
        "availability": {
          "reason": "No family a run can choose takes this measure yet.",
          "state": "not_yet"
        },
        "description": "Binary indicator that market-only macro stress composite has partial coverage.",
        "group": "outside",
        "id": "macro_stress_market_only_partial_coverage",
        "in_runs": false,
        "lookback_days": 252,
        "minimum_lag_days": 1,
        "source": "macro",
        "table": "feature_store.macro_features_daily"
      },
      {
        "asof_timing": "macro_asof_t",
        "availability": {
          "reason": "No family a run can choose takes this measure yet.",
          "state": "not_yet"
        },
        "description": "Rolling quantile rank of market-only macro stress score.",
        "group": "outside",
        "id": "macro_stress_market_only_quantile",
        "in_runs": false,
        "lookback_days": 252,
        "minimum_lag_days": 1,
        "source": "macro",
        "table": "feature_store.macro_features_daily"
      },
      {
        "asof_timing": "macro_asof_t",
        "availability": {
          "reason": "No family a run can choose takes this measure yet.",
          "state": "not_yet"
        },
        "description": "Quantile-based regime label for market-only macro stress score.",
        "group": "outside",
        "id": "macro_stress_market_only_regime",
        "in_runs": false,
        "lookback_days": 252,
        "minimum_lag_days": 1,
        "source": "macro",
        "table": "feature_store.macro_features_daily"
      },
      {
        "asof_timing": "macro_asof_t",
        "availability": {
          "reason": "No family a run can choose takes this measure yet.",
          "state": "not_yet"
        },
        "description": "Market-only macro stress composite derived from the market stress family.",
        "group": "outside",
        "id": "macro_stress_market_only_score",
        "in_runs": false,
        "lookback_days": 252,
        "minimum_lag_days": 1,
        "source": "macro",
        "table": "feature_store.macro_features_daily"
      },
      {
        "asof_timing": "macro_asof_t",
        "availability": {
          "reason": "No family a run can choose takes this measure yet.",
          "state": "not_yet"
        },
        "description": "Binary indicator that the full parity macro stress family composite has partial coverage.",
        "group": "outside",
        "id": "macro_stress_partial_coverage",
        "in_runs": false,
        "lookback_days": 252,
        "minimum_lag_days": 1,
        "source": "macro",
        "table": "feature_store.macro_features_daily"
      },
      {
        "asof_timing": "macro_asof_t",
        "availability": {
          "reason": "No family a run can choose takes this measure yet.",
          "state": "not_yet"
        },
        "description": "Rolling quantile rank of the full parity macro_stress_score.",
        "group": "outside",
        "id": "macro_stress_quantile",
        "in_runs": false,
        "lookback_days": 252,
        "minimum_lag_days": 1,
        "source": "macro",
        "table": "feature_store.macro_features_daily"
      },
      {
        "asof_timing": "macro_asof_t",
        "availability": {
          "reason": "No family a run can choose takes this measure yet.",
          "state": "not_yet"
        },
        "description": "Quantile-based regime label for the full parity macro_stress_score.",
        "group": "outside",
        "id": "macro_stress_regime",
        "in_runs": false,
        "lookback_days": 252,
        "minimum_lag_days": 1,
        "source": "macro",
        "table": "feature_store.macro_features_daily"
      },
      {
        "asof_timing": "macro_asof_t",
        "availability": {
          "reason": "No family a run can choose takes this measure yet.",
          "state": "not_yet"
        },
        "description": "Available family count for release-only macro stress composite.",
        "group": "outside",
        "id": "macro_stress_release_only_family_count",
        "in_runs": false,
        "lookback_days": 252,
        "minimum_lag_days": 1,
        "source": "macro",
        "table": "feature_store.macro_features_daily"
      },
      {
        "asof_timing": "macro_asof_t",
        "availability": {
          "reason": "No family a run can choose takes this measure yet.",
          "state": "not_yet"
        },
        "description": "Total family count for release-only macro stress composite.",
        "group": "outside",
        "id": "macro_stress_release_only_family_total",
        "in_runs": false,
        "lookback_days": 252,
        "minimum_lag_days": 1,
        "source": "macro",
        "table": "feature_store.macro_features_daily"
      },
      {
        "asof_timing": "macro_asof_t",
        "availability": {
          "reason": "No family a run can choose takes this measure yet.",
          "state": "not_yet"
        },
        "description": "Binary indicator that release-only macro stress regime is high.",
        "group": "outside",
        "id": "macro_stress_release_only_high",
        "in_runs": false,
        "lookback_days": 252,
        "minimum_lag_days": 1,
        "source": "macro",
        "table": "feature_store.macro_features_daily"
      },
      {
        "asof_timing": "macro_asof_t",
        "availability": {
          "reason": "No family a run can choose takes this measure yet.",
          "state": "not_yet"
        },
        "description": "Binary indicator that release-only macro stress composite has partial coverage.",
        "group": "outside",
        "id": "macro_stress_release_only_partial_coverage",
        "in_runs": false,
        "lookback_days": 252,
        "minimum_lag_days": 1,
        "source": "macro",
        "table": "feature_store.macro_features_daily"
      },
      {
        "asof_timing": "macro_asof_t",
        "availability": {
          "reason": "No family a run can choose takes this measure yet.",
          "state": "not_yet"
        },
        "description": "Rolling quantile rank of release-only macro stress score.",
        "group": "outside",
        "id": "macro_stress_release_only_quantile",
        "in_runs": false,
        "lookback_days": 252,
        "minimum_lag_days": 1,
        "source": "macro",
        "table": "feature_store.macro_features_daily"
      },
      {
        "asof_timing": "macro_asof_t",
        "availability": {
          "reason": "No family a run can choose takes this measure yet.",
          "state": "not_yet"
        },
        "description": "Quantile-based regime label for release-only macro stress score.",
        "group": "outside",
        "id": "macro_stress_release_only_regime",
        "in_runs": false,
        "lookback_days": 252,
        "minimum_lag_days": 1,
        "source": "macro",
        "table": "feature_store.macro_features_daily"
      },
      {
        "asof_timing": "macro_asof_t",
        "availability": {
          "reason": "No family a run can choose takes this measure yet.",
          "state": "not_yet"
        },
        "description": "Release-driven macro stress composite excluding market family.",
        "group": "outside",
        "id": "macro_stress_release_only_score",
        "in_runs": false,
        "lookback_days": 252,
        "minimum_lag_days": 1,
        "source": "macro",
        "table": "feature_store.macro_features_daily"
      },
      {
        "asof_timing": "macro_asof_t",
        "availability": {
          "reason": "No family a run can choose takes this measure yet.",
          "state": "not_yet"
        },
        "description": "Full parity macro stress composite across market, credit, labor, inflation, and energy families.",
        "group": "outside",
        "id": "macro_stress_score",
        "in_runs": false,
        "lookback_days": 252,
        "minimum_lag_days": 1,
        "source": "macro",
        "table": "feature_store.macro_features_daily"
      },
      {
        "asof_timing": "macro_asof_t",
        "availability": {
          "reason": "No family a run can choose takes this measure yet.",
          "state": "not_yet"
        },
        "description": "Legacy narrow macro stress composite retained for backward compatibility; uses VIX, high-yield spread, and the yield curve only.",
        "group": "outside",
        "id": "macro_stress_score_basic",
        "in_runs": false,
        "lookback_days": 252,
        "minimum_lag_days": 1,
        "source": "macro",
        "table": "feature_store.macro_features_daily"
      },
      {
        "asof_timing": "macro_asof_t",
        "availability": {
          "reason": "No family a run can choose takes this measure yet.",
          "state": "not_yet"
        },
        "description": "Available component count for market stress composite.",
        "group": "outside",
        "id": "market_stress_component_count",
        "in_runs": false,
        "lookback_days": 252,
        "minimum_lag_days": 1,
        "source": "macro",
        "table": "feature_store.macro_features_daily"
      },
      {
        "asof_timing": "macro_asof_t",
        "availability": {
          "reason": "No family a run can choose takes this measure yet.",
          "state": "not_yet"
        },
        "description": "Total component count for market stress composite.",
        "group": "outside",
        "id": "market_stress_component_total",
        "in_runs": false,
        "lookback_days": 252,
        "minimum_lag_days": 1,
        "source": "macro",
        "table": "feature_store.macro_features_daily"
      },
      {
        "asof_timing": "macro_asof_t",
        "availability": {
          "reason": "No family a run can choose takes this measure yet.",
          "state": "not_yet"
        },
        "description": "Binary indicator that market stress composite has partial coverage.",
        "group": "outside",
        "id": "market_stress_partial_coverage",
        "in_runs": false,
        "lookback_days": 252,
        "minimum_lag_days": 1,
        "source": "macro",
        "table": "feature_store.macro_features_daily"
      },
      {
        "asof_timing": "macro_asof_t",
        "availability": {
          "reason": "No family a run can choose takes this measure yet.",
          "state": "not_yet"
        },
        "description": "Composite market stress score. VVIX is optional when unavailable.",
        "group": "outside",
        "id": "market_stress_score",
        "in_runs": false,
        "lookback_days": 252,
        "minimum_lag_days": 1,
        "source": "macro",
        "table": "feature_store.macro_features_daily"
      },
      {
        "asof_timing": "close_t",
        "availability": {
          "reason": "No family a run can choose takes this measure yet.",
          "state": "not_yet"
        },
        "description": "Metric-layer alias for daily_return.",
        "group": "outside",
        "id": "metric_daily_return",
        "in_runs": false,
        "lookback_days": 1,
        "minimum_lag_days": 0,
        "source": "return_metric",
        "table": "metric_store.return_metrics_daily"
      },
      {
        "asof_timing": "close_t",
        "availability": {
          "reason": "No family a run can choose takes this measure yet.",
          "state": "not_yet"
        },
        "description": "Metric-layer alias for log_return.",
        "group": "outside",
        "id": "metric_log_return",
        "in_runs": false,
        "lookback_days": 1,
        "minimum_lag_days": 0,
        "source": "return_metric",
        "table": "metric_store.return_metrics_daily"
      },
      {
        "asof_timing": "macro_asof_t",
        "availability": {
          "reason": "No family a run can choose takes this measure yet.",
          "state": "not_yet"
        },
        "description": "252-day rolling z-score of natural gas. Null when the upstream source series is unavailable.",
        "group": "outside",
        "id": "natgas_z_252",
        "in_runs": false,
        "lookback_days": 252,
        "minimum_lag_days": 1,
        "source": "macro",
        "table": "feature_store.macro_features_daily"
      },
      {
        "asof_timing": "close_t",
        "availability": {
          "reason": "No family a run can choose takes this measure yet.",
          "state": "not_yet"
        },
        "description": "Binary indicator that close(T) is above SMA 100.",
        "group": "outside",
        "id": "price_above_sma_100",
        "in_runs": false,
        "lookback_days": 100,
        "minimum_lag_days": 1,
        "source": "technical",
        "table": "feature_store.technical_features_daily"
      },
      {
        "asof_timing": "close_t",
        "availability": {
          "reason": "No family a run can choose takes this measure yet.",
          "state": "not_yet"
        },
        "description": "Binary indicator that close(T) is above SMA 200.",
        "group": "outside",
        "id": "price_above_sma_200",
        "in_runs": false,
        "lookback_days": 200,
        "minimum_lag_days": 1,
        "source": "technical",
        "table": "feature_store.technical_features_daily"
      },
      {
        "asof_timing": "close_t",
        "availability": {
          "reason": "No family a run can choose takes this measure yet.",
          "state": "not_yet"
        },
        "description": "252-day rolling z-score of distance to SMA 200.",
        "group": "outside",
        "id": "price_dist_z200",
        "in_runs": false,
        "lookback_days": 252,
        "minimum_lag_days": 1,
        "source": "technical",
        "table": "feature_store.technical_features_daily"
      },
      {
        "asof_timing": "macro_asof_t",
        "availability": {
          "reason": "No family a run can choose takes this measure yet.",
          "state": "not_yet"
        },
        "description": "10-year Treasury yield minus year-over-year CPI inflation.",
        "group": "outside",
        "id": "realrate_10y_minus_cpi",
        "in_runs": false,
        "lookback_days": 252,
        "minimum_lag_days": 1,
        "source": "macro",
        "table": "feature_store.macro_features_daily"
      },
      {
        "asof_timing": "static",
        "availability": {
          "reason": "No family a run can choose takes this measure yet.",
          "state": "not_yet"
        },
        "description": "Static coarse market region inferred from the entity country code.",
        "group": "outside",
        "id": "region",
        "in_runs": false,
        "lookback_days": null,
        "minimum_lag_days": 0,
        "source": "entity_attribute",
        "table": "feature_store.instrument"
      },
      {
        "asof_timing": "close_t",
        "availability": {
          "reason": "No family a run can choose takes this measure yet.",
          "state": "not_yet"
        },
        "description": "2-day trailing close return.",
        "group": "outside",
        "id": "ret_2d",
        "in_runs": false,
        "lookback_days": 2,
        "minimum_lag_days": 1,
        "source": "technical",
        "table": "feature_store.technical_features_daily"
      },
      {
        "asof_timing": "close_t",
        "availability": {
          "reason": "No family a run can choose takes this measure yet.",
          "state": "not_yet"
        },
        "description": "Interaction feature between RSI 14 and price_above_sma_200.",
        "group": "outside",
        "id": "rsi_x_price_above_sma200",
        "in_runs": false,
        "lookback_days": 200,
        "minimum_lag_days": 1,
        "source": "contextual",
        "table": "feature_store.contextual_features_daily"
      },
      {
        "asof_timing": "static",
        "availability": {
          "reason": "No family a run can choose takes this measure yet.",
          "state": "not_yet"
        },
        "description": "Static raw vendor sector from market_quotes.sector; null for ETFs and indices.",
        "group": "outside",
        "id": "sector",
        "in_runs": false,
        "lookback_days": null,
        "minimum_lag_days": 0,
        "source": "entity_attribute",
        "table": "feature_store.instrument"
      },
      {
        "asof_timing": "close_t",
        "availability": {
          "reason": "No family a run can choose takes this measure yet.",
          "state": "not_yet"
        },
        "description": "100-day simple moving average of close.",
        "group": "outside",
        "id": "sma_100",
        "in_runs": false,
        "lookback_days": 100,
        "minimum_lag_days": 1,
        "source": "technical",
        "table": "feature_store.technical_features_daily"
      },
      {
        "asof_timing": "close_t",
        "availability": {
          "reason": "No family a run can choose takes this measure yet.",
          "state": "not_yet"
        },
        "description": "Binary indicator that SMA 100 is above SMA 200.",
        "group": "outside",
        "id": "sma_100_above_sma_200",
        "in_runs": false,
        "lookback_days": 200,
        "minimum_lag_days": 1,
        "source": "technical",
        "table": "feature_store.technical_features_daily"
      },
      {
        "asof_timing": "close_t",
        "availability": {
          "reason": "No family a run can choose takes this measure yet.",
          "state": "not_yet"
        },
        "description": "20-day simple moving average of close.",
        "group": "outside",
        "id": "sma_20",
        "in_runs": false,
        "lookback_days": 20,
        "minimum_lag_days": 1,
        "source": "technical",
        "table": "feature_store.technical_features_daily"
      },
      {
        "asof_timing": "close_t",
        "availability": {
          "reason": "No family a run can choose takes this measure yet.",
          "state": "not_yet"
        },
        "description": "200-day simple moving average of close.",
        "group": "outside",
        "id": "sma_200",
        "in_runs": false,
        "lookback_days": 200,
        "minimum_lag_days": 1,
        "source": "technical",
        "table": "feature_store.technical_features_daily"
      },
      {
        "asof_timing": "close_t",
        "availability": {
          "reason": "No family a run can choose takes this measure yet.",
          "state": "not_yet"
        },
        "description": "Binary indicator that the 20-day slope of SMA 200 is positive.",
        "group": "outside",
        "id": "sma_200_is_rising_20",
        "in_runs": false,
        "lookback_days": 220,
        "minimum_lag_days": 1,
        "source": "technical",
        "table": "feature_store.technical_features_daily"
      },
      {
        "asof_timing": "close_t",
        "availability": {
          "reason": "No family a run can choose takes this measure yet.",
          "state": "not_yet"
        },
        "description": "50-day simple moving average of close.",
        "group": "outside",
        "id": "sma_50",
        "in_runs": false,
        "lookback_days": 50,
        "minimum_lag_days": 1,
        "source": "technical",
        "table": "feature_store.technical_features_daily"
      },
      {
        "asof_timing": "close_t",
        "availability": {
          "reason": "No family a run can choose takes this measure yet.",
          "state": "not_yet"
        },
        "description": "20-day compounded trailing return metric.",
        "group": "outside",
        "id": "trailing_return_20d",
        "in_runs": false,
        "lookback_days": 20,
        "minimum_lag_days": 0,
        "source": "return_metric",
        "table": "metric_store.return_metrics_daily"
      },
      {
        "asof_timing": "close_t",
        "availability": {
          "reason": "No family a run can choose takes this measure yet.",
          "state": "not_yet"
        },
        "description": "5-day compounded trailing return metric.",
        "group": "outside",
        "id": "trailing_return_5d",
        "in_runs": false,
        "lookback_days": 5,
        "minimum_lag_days": 0,
        "source": "return_metric",
        "table": "metric_store.return_metrics_daily"
      },
      {
        "asof_timing": "macro_asof_t",
        "availability": {
          "reason": "No family a run can choose takes this measure yet.",
          "state": "not_yet"
        },
        "description": "10-year Treasury yield level.",
        "group": "outside",
        "id": "treasury_10y_yield",
        "in_runs": false,
        "lookback_days": 1,
        "minimum_lag_days": 1,
        "source": "macro",
        "table": "feature_store.macro_features_daily"
      },
      {
        "asof_timing": "macro_asof_t",
        "availability": {
          "reason": "No family a run can choose takes this measure yet.",
          "state": "not_yet"
        },
        "description": "2-year Treasury yield level.",
        "group": "outside",
        "id": "treasury_2y_yield",
        "in_runs": false,
        "lookback_days": 1,
        "minimum_lag_days": 1,
        "source": "macro",
        "table": "feature_store.macro_features_daily"
      },
      {
        "asof_timing": "macro_asof_t",
        "availability": {
          "reason": "No family a run can choose takes this measure yet.",
          "state": "not_yet"
        },
        "description": "63-day change in U6 unemployment rate. Null when the upstream source series is unavailable.",
        "group": "outside",
        "id": "u6rate_63d_change",
        "in_runs": false,
        "lookback_days": 63,
        "minimum_lag_days": 1,
        "source": "macro",
        "table": "feature_store.macro_features_daily"
      },
      {
        "asof_timing": "macro_asof_t",
        "availability": {
          "reason": "No family a run can choose takes this measure yet.",
          "state": "not_yet"
        },
        "description": "Backward-compatible alias of unrate_change_63d.",
        "group": "outside",
        "id": "unrate_63d_change",
        "in_runs": false,
        "lookback_days": 63,
        "minimum_lag_days": 1,
        "source": "macro",
        "table": "feature_store.macro_features_daily"
      },
      {
        "asof_timing": "macro_asof_t",
        "availability": {
          "reason": "No family a run can choose takes this measure yet.",
          "state": "not_yet"
        },
        "description": "63-day change in unemployment rate.",
        "group": "outside",
        "id": "unrate_change_63d",
        "in_runs": false,
        "lookback_days": 63,
        "minimum_lag_days": 1,
        "source": "macro",
        "table": "feature_store.macro_features_daily"
      },
      {
        "asof_timing": "macro_asof_t",
        "availability": {
          "reason": "No family a run can choose takes this measure yet.",
          "state": "not_yet"
        },
        "description": "Lagged unemployment rate level using the original 45-business-day release alignment proxy.",
        "group": "outside",
        "id": "unrate_lagged",
        "in_runs": false,
        "lookback_days": 45,
        "minimum_lag_days": 1,
        "source": "macro",
        "table": "feature_store.macro_features_daily"
      },
      {
        "asof_timing": "macro_asof_t",
        "availability": {
          "reason": "No family a run can choose takes this measure yet.",
          "state": "not_yet"
        },
        "description": "Unemployment rate level feature.",
        "group": "outside",
        "id": "unrate_level",
        "in_runs": false,
        "lookback_days": 1,
        "minimum_lag_days": 1,
        "source": "macro",
        "table": "feature_store.macro_features_daily"
      },
      {
        "asof_timing": "macro_asof_t",
        "availability": {
          "reason": "No family a run can choose takes this measure yet.",
          "state": "not_yet"
        },
        "description": "Lagged monthly difference in unemployment rate.",
        "group": "outside",
        "id": "unrate_monthly_diff_lagged",
        "in_runs": false,
        "lookback_days": 46,
        "minimum_lag_days": 1,
        "source": "macro",
        "table": "feature_store.macro_features_daily"
      },
      {
        "asof_timing": "macro_asof_t",
        "availability": {
          "reason": "No family a run can choose takes this measure yet.",
          "state": "not_yet"
        },
        "description": "Canonical parity raw VIX level feature.",
        "group": "outside",
        "id": "vix",
        "in_runs": false,
        "lookback_days": 1,
        "minimum_lag_days": 1,
        "source": "macro",
        "table": "feature_store.macro_features_daily"
      },
      {
        "asof_timing": "macro_asof_t",
        "availability": {
          "reason": "No family a run can choose takes this measure yet.",
          "state": "not_yet"
        },
        "description": "Parity raw VIX3M level feature. Null when the upstream source series is unavailable.",
        "group": "outside",
        "id": "vix3m",
        "in_runs": false,
        "lookback_days": 1,
        "minimum_lag_days": 1,
        "source": "macro",
        "table": "feature_store.macro_features_daily"
      },
      {
        "asof_timing": "macro_asof_t",
        "availability": {
          "reason": "No family a run can choose takes this measure yet.",
          "state": "not_yet"
        },
        "description": "252-day percentile rank of VIX with a 60-observation minimum window.",
        "group": "outside",
        "id": "vix_1y_rank",
        "in_runs": false,
        "lookback_days": 252,
        "minimum_lag_days": 1,
        "source": "macro",
        "table": "feature_store.macro_features_daily"
      },
      {
        "asof_timing": "macro_asof_t",
        "availability": {
          "reason": "No family a run can choose takes this measure yet.",
          "state": "not_yet"
        },
        "description": "Backward-compatible alias of vix_daily_chg.",
        "group": "outside",
        "id": "vix_change_1d",
        "in_runs": false,
        "lookback_days": 1,
        "minimum_lag_days": 1,
        "source": "macro",
        "table": "feature_store.macro_features_daily"
      },
      {
        "asof_timing": "macro_asof_t",
        "availability": {
          "reason": "No family a run can choose takes this measure yet.",
          "state": "not_yet"
        },
        "description": "One-day percent change in VIX, matching the original Finance builder.",
        "group": "outside",
        "id": "vix_daily_chg",
        "in_runs": false,
        "lookback_days": 1,
        "minimum_lag_days": 1,
        "source": "macro",
        "table": "feature_store.macro_features_daily"
      },
      {
        "asof_timing": "macro_asof_t",
        "availability": {
          "reason": "No family a run can choose takes this measure yet.",
          "state": "not_yet"
        },
        "description": "Backward-compatible alias of vix.",
        "group": "outside",
        "id": "vix_level",
        "in_runs": false,
        "lookback_days": 1,
        "minimum_lag_days": 1,
        "source": "macro",
        "table": "feature_store.macro_features_daily"
      },
      {
        "asof_timing": "macro_asof_t",
        "availability": {
          "reason": "No family a run can choose takes this measure yet.",
          "state": "not_yet"
        },
        "description": "Binary indicator that VIX is above its trailing 60-day 80th percentile threshold.",
        "group": "outside",
        "id": "vix_regime_high",
        "in_runs": false,
        "lookback_days": 60,
        "minimum_lag_days": 1,
        "source": "macro",
        "table": "feature_store.macro_features_daily"
      },
      {
        "asof_timing": "macro_asof_t",
        "availability": {
          "reason": "No family a run can choose takes this measure yet.",
          "state": "not_yet"
        },
        "description": "VIX term structure ratio defined as VIX3M divided by VIX.",
        "group": "outside",
        "id": "vix_term_structure",
        "in_runs": false,
        "lookback_days": 1,
        "minimum_lag_days": 1,
        "source": "macro",
        "table": "feature_store.macro_features_daily"
      },
      {
        "asof_timing": "macro_asof_t",
        "availability": {
          "reason": "No family a run can choose takes this measure yet.",
          "state": "not_yet"
        },
        "description": "252-day rolling z-score of VIX with a 60-observation minimum window.",
        "group": "outside",
        "id": "vix_z_252",
        "in_runs": false,
        "lookback_days": 252,
        "minimum_lag_days": 1,
        "source": "macro",
        "table": "feature_store.macro_features_daily"
      },
      {
        "asof_timing": "close_t",
        "availability": {
          "reason": "No family a run can choose takes this measure yet.",
          "state": "not_yet"
        },
        "description": "Max of vol stress quantile and macro stress quantile.",
        "group": "outside",
        "id": "vol_macro_stress_max",
        "in_runs": false,
        "lookback_days": 252,
        "minimum_lag_days": 1,
        "source": "composite",
        "table": "feature_store.composite_features_daily"
      },
      {
        "asof_timing": "close_t",
        "availability": {
          "reason": "No family a run can choose takes this measure yet.",
          "state": "not_yet"
        },
        "description": "Mean of vol stress quantile and macro stress quantile.",
        "group": "outside",
        "id": "vol_macro_stress_mean",
        "in_runs": false,
        "lookback_days": 252,
        "minimum_lag_days": 1,
        "source": "composite",
        "table": "feature_store.composite_features_daily"
      },
      {
        "asof_timing": "close_t",
        "availability": {
          "reason": "No family a run can choose takes this measure yet.",
          "state": "not_yet"
        },
        "description": "252-day trailing quantile rank of realized 20-day volatility using a 60-observation minimum window.",
        "group": "outside",
        "id": "vol_stress_quantile",
        "in_runs": false,
        "lookback_days": 252,
        "minimum_lag_days": 1,
        "source": "contextual",
        "table": "feature_store.contextual_features_daily"
      },
      {
        "asof_timing": "macro_asof_t",
        "availability": {
          "reason": "No family a run can choose takes this measure yet.",
          "state": "not_yet"
        },
        "description": "Canonical parity raw VVIX level feature. Null when the upstream source series is unavailable.",
        "group": "outside",
        "id": "vvix",
        "in_runs": false,
        "lookback_days": 1,
        "minimum_lag_days": 1,
        "source": "macro",
        "table": "feature_store.macro_features_daily"
      },
      {
        "asof_timing": "macro_asof_t",
        "availability": {
          "reason": "No family a run can choose takes this measure yet.",
          "state": "not_yet"
        },
        "description": "Backward-compatible alias of vvix.",
        "group": "outside",
        "id": "vvix_level",
        "in_runs": false,
        "lookback_days": 1,
        "minimum_lag_days": 1,
        "source": "macro",
        "table": "feature_store.macro_features_daily"
      },
      {
        "asof_timing": "macro_asof_t",
        "availability": {
          "reason": "No family a run can choose takes this measure yet.",
          "state": "not_yet"
        },
        "description": "Binary indicator that VVIX is above its trailing 252-day 80th percentile threshold.",
        "group": "outside",
        "id": "vvix_regime_high",
        "in_runs": false,
        "lookback_days": 252,
        "minimum_lag_days": 1,
        "source": "macro",
        "table": "feature_store.macro_features_daily"
      },
      {
        "asof_timing": "macro_asof_t",
        "availability": {
          "reason": "No family a run can choose takes this measure yet.",
          "state": "not_yet"
        },
        "description": "252-day rolling z-score of VVIX with a 60-observation minimum window.",
        "group": "outside",
        "id": "vvix_z_252",
        "in_runs": false,
        "lookback_days": 252,
        "minimum_lag_days": 1,
        "source": "macro",
        "table": "feature_store.macro_features_daily"
      },
      {
        "asof_timing": "macro_asof_t",
        "availability": {
          "reason": "No family a run can choose takes this measure yet.",
          "state": "not_yet"
        },
        "description": "63-day percent return of WTI crude. Null when the upstream source series is unavailable.",
        "group": "outside",
        "id": "wti_63d_return",
        "in_runs": false,
        "lookback_days": 63,
        "minimum_lag_days": 1,
        "source": "macro",
        "table": "feature_store.macro_features_daily"
      },
      {
        "asof_timing": "macro_asof_t",
        "availability": {
          "reason": "No family a run can choose takes this measure yet.",
          "state": "not_yet"
        },
        "description": "252-day rolling z-score of WTI crude. Null when the upstream source series is unavailable.",
        "group": "outside",
        "id": "wti_z_252",
        "in_runs": false,
        "lookback_days": 252,
        "minimum_lag_days": 1,
        "source": "macro",
        "table": "feature_store.macro_features_daily"
      },
      {
        "asof_timing": "macro_asof_t",
        "availability": {
          "reason": "No family a run can choose takes this measure yet.",
          "state": "not_yet"
        },
        "description": "10Y minus 2Y Treasury yield curve.",
        "group": "outside",
        "id": "yield_curve_10y2y",
        "in_runs": false,
        "lookback_days": 1,
        "minimum_lag_days": 1,
        "source": "macro",
        "table": "feature_store.macro_features_daily"
      },
      {
        "asof_timing": "macro_asof_t",
        "availability": {
          "reason": "No family a run can choose takes this measure yet.",
          "state": "not_yet"
        },
        "description": "21-day change in the 10Y-2Y Treasury curve.",
        "group": "outside",
        "id": "yield_curve_10y2y_change_21d",
        "in_runs": false,
        "lookback_days": 21,
        "minimum_lag_days": 1,
        "source": "macro",
        "table": "feature_store.macro_features_daily"
      },
      {
        "asof_timing": "macro_asof_t",
        "availability": {
          "reason": "No family a run can choose takes this measure yet.",
          "state": "not_yet"
        },
        "description": "Binary indicator that the 10Y-2Y Treasury curve is below zero.",
        "group": "outside",
        "id": "yield_curve_inverted",
        "in_runs": false,
        "lookback_days": 1,
        "minimum_lag_days": 1,
        "source": "macro",
        "table": "feature_store.macro_features_daily"
      },
      {
        "asof_timing": "close_t",
        "availability": {
          "reason": "No family a run can choose takes this measure yet.",
          "state": "not_yet"
        },
        "description": "252-day rolling z-score of ret_10d.",
        "group": "outside",
        "id": "z_ret_10d_252",
        "in_runs": false,
        "lookback_days": 252,
        "minimum_lag_days": 1,
        "source": "technical",
        "table": "feature_store.technical_features_daily"
      },
      {
        "asof_timing": "close_t",
        "availability": {
          "reason": "No family a run can choose takes this measure yet.",
          "state": "not_yet"
        },
        "description": "252-day rolling z-score of ret_20d.",
        "group": "outside",
        "id": "z_ret_20d_252",
        "in_runs": false,
        "lookback_days": 252,
        "minimum_lag_days": 1,
        "source": "technical",
        "table": "feature_store.technical_features_daily"
      },
      {
        "asof_timing": "close_t",
        "availability": {
          "reason": "No family a run can choose takes this measure yet.",
          "state": "not_yet"
        },
        "description": "252-day rolling z-score of ret_5d.",
        "group": "outside",
        "id": "z_ret_5d_252",
        "in_runs": false,
        "lookback_days": 252,
        "minimum_lag_days": 1,
        "source": "technical",
        "table": "feature_store.technical_features_daily"
      }
    ],
    "catalogue_sources": [
      {
        "definitions": 85,
        "id": "macro",
        "in_runs": 0
      },
      {
        "definitions": 45,
        "id": "technical",
        "in_runs": 14
      },
      {
        "definitions": 10,
        "id": "cross_sectional",
        "in_runs": 0
      },
      {
        "definitions": 4,
        "id": "return_metric",
        "in_runs": 0
      },
      {
        "definitions": 3,
        "id": "entity_attribute",
        "in_runs": 0
      },
      {
        "definitions": 2,
        "id": "composite",
        "in_runs": 0
      },
      {
        "definitions": 2,
        "id": "contextual",
        "in_runs": 0
      }
    ],
    "choose_columns": {
      "reason": "Runs take whole families for now; choosing single measures is not available yet.",
      "state": "not_yet"
    },
    "families": [
      {
        "availability": {
          "reason": null,
          "state": "available"
        },
        "columns": [
          "ret_5d",
          "ret_10d",
          "ret_20d",
          "dist_sma_200",
          "slope_sma_200_20",
          "rsi_14"
        ],
        "id": "Momentum",
        "table": "feature_store.technical_features_daily"
      },
      {
        "availability": {
          "reason": "Quality measures are not built yet.",
          "state": "not_yet"
        },
        "columns": [],
        "id": "Quality",
        "table": null
      },
      {
        "availability": {
          "reason": "Value measures are not in the research dataset yet.",
          "state": "needs_data"
        },
        "columns": [],
        "id": "Value",
        "table": "feature_store.market_metric_observations"
      },
      {
        "availability": {
          "reason": null,
          "state": "available"
        },
        "columns": [
          "rolling_vol_20",
          "rolling_vol_60",
          "atr_norm_14",
          "bb_width_20_2"
        ],
        "id": "Volatility",
        "table": "feature_store.technical_features_daily"
      },
      {
        "availability": {
          "reason": null,
          "state": "available"
        },
        "columns": [
          "relative_volume_20",
          "adv_20"
        ],
        "id": "Liquidity",
        "table": "feature_store.technical_features_daily"
      },
      {
        "availability": {
          "reason": "Growth measures are not in the research dataset yet.",
          "state": "needs_data"
        },
        "columns": [],
        "id": "Growth",
        "table": "source_cache.fundamentals"
      }
    ],
    "runnable_columns": [
      "daily_return",
      "log_return",
      "ret_5d",
      "ret_10d",
      "ret_20d",
      "dist_sma_200",
      "slope_sma_200_20",
      "rsi_14",
      "rolling_vol_20",
      "rolling_vol_60",
      "atr_norm_14",
      "bb_width_20_2",
      "relative_volume_20",
      "adv_20"
    ]
  },
  "jobs": [
    {
      "availability": {
        "reason": null,
        "state": "available"
      },
      "benchmark_role": "defines_target",
      "classes": 2,
      "derived_from": {
        "field": "sentence.does",
        "value": "outperform"
      },
      "id": "beat",
      "measure": {
        "id": "excess_points",
        "name": "Points ahead of the benchmark, after costs"
      },
      "name": "Beat a benchmark",
      "question": "Will it do better than the benchmark?",
      "result_blocks": [
        "outcome.headline",
        "outcome.equity",
        "outcome.periods",
        "outcome.drawdowns",
        "outcome.named_episodes",
        "tradability.costs",
        "tradability.stress",
        "context.regimes",
        "prediction.calibration",
        "why.importance",
        "data.folds",
        "data.timing",
        "honesty.leakage_audit",
        "honesty.seed_variance",
        "honesty.hold_out",
        "honesty.checks",
        "honesty.envelope",
        "honesty.intervals",
        "honesty.chance_line",
        "honesty.check_families",
        "honesty.set_results"
      ],
      "task_type": "direction",
      "unavailable": {}
    },
    {
      "availability": {
        "reason": null,
        "state": "available"
      },
      "benchmark_role": "judges",
      "classes": 2,
      "derived_from": {
        "field": "sentence.does",
        "value": "rise"
      },
      "id": "rise",
      "measure": {
        "id": "net_return",
        "name": "Return after costs"
      },
      "name": "Go up",
      "question": "Will it rise?",
      "result_blocks": [
        "outcome.headline",
        "outcome.equity",
        "outcome.periods",
        "outcome.drawdowns",
        "outcome.named_episodes",
        "tradability.costs",
        "tradability.stress",
        "context.regimes",
        "context.benchmarks",
        "prediction.calibration",
        "why.importance",
        "data.folds",
        "data.timing",
        "honesty.leakage_audit",
        "honesty.seed_variance",
        "honesty.hold_out",
        "honesty.checks",
        "honesty.envelope",
        "honesty.intervals",
        "honesty.chance_line",
        "honesty.check_families",
        "honesty.set_results"
      ],
      "task_type": "direction",
      "unavailable": {}
    },
    {
      "availability": {
        "reason": null,
        "state": "available"
      },
      "benchmark_role": "judges",
      "classes": 3,
      "derived_from": {
        "field": "sentence.does",
        "value": "barrier"
      },
      "id": "barrier",
      "measure": {
        "id": "net_return",
        "name": "Return after costs"
      },
      "name": "Gain before loss",
      "question": "Will it gain X before losing Y?",
      "result_blocks": [
        "outcome.headline",
        "outcome.wins_losses",
        "outcome.time_to_outcome",
        "outcome.equity",
        "outcome.periods",
        "outcome.drawdowns",
        "outcome.named_episodes",
        "tradability.costs",
        "tradability.stress",
        "context.regimes",
        "context.benchmarks",
        "why.importance",
        "data.folds",
        "data.timing",
        "honesty.leakage_audit",
        "honesty.seed_variance",
        "honesty.hold_out",
        "honesty.checks",
        "honesty.envelope",
        "honesty.intervals",
        "honesty.chance_line",
        "honesty.check_families",
        "honesty.set_results"
      ],
      "task_type": "direction",
      "unavailable": {}
    },
    {
      "availability": {
        "reason": "Its own report (predicted against actual) is not built yet. Ridge runs today as a model choice inside Beat a benchmark and Go up.",
        "state": "not_yet"
      },
      "benchmark_role": null,
      "classes": null,
      "derived_from": null,
      "id": "size",
      "measure": null,
      "name": "How much it moves",
      "question": "How far will it move?",
      "result_blocks": [
        "prediction.predicted_vs_actual",
        "prediction.error_by_size"
      ],
      "task_type": "expected_return",
      "unavailable": {
        "benchmark_role": "job_not_built",
        "classes": "job_not_built",
        "measure": "job_not_built"
      }
    },
    {
      "availability": {
        "reason": "The severe-fall target and its report are not built yet.",
        "state": "not_yet"
      },
      "benchmark_role": null,
      "classes": null,
      "derived_from": null,
      "id": "crash",
      "measure": null,
      "name": "Warn of severe falls",
      "question": "Will it fall 20% or more?",
      "result_blocks": [
        "risk_event.falls_caught",
        "risk_event.false_alarms",
        "risk_event.warning_time"
      ],
      "task_type": "risk_event",
      "unavailable": {
        "benchmark_role": "job_not_built",
        "classes": "job_not_built",
        "measure": "job_not_built"
      }
    },
    {
      "availability": {
        "reason": "The swing target and its report are not built yet.",
        "state": "not_yet"
      },
      "benchmark_role": null,
      "classes": null,
      "derived_from": null,
      "id": "risk",
      "measure": null,
      "name": "Measure risk",
      "question": "Will it swing more than usual?",
      "result_blocks": [
        "risk_event.calibration"
      ],
      "task_type": "risk_event",
      "unavailable": {
        "benchmark_role": "job_not_built",
        "classes": "job_not_built",
        "measure": "job_not_built"
      }
    },
    {
      "availability": {
        "reason": "Ranking targets and their report are not built yet. Holding the top N (rotation) is a rule of this job and waits for a decision.",
        "state": "not_yet"
      },
      "benchmark_role": null,
      "classes": null,
      "derived_from": null,
      "id": "rank",
      "measure": null,
      "name": "Rank stocks",
      "question": "Which stocks lead?",
      "result_blocks": [
        "ranking.top_vs_bottom",
        "ranking.rank_ic",
        "ranking.turnover"
      ],
      "task_type": "ranking",
      "unavailable": {
        "benchmark_role": "job_not_built",
        "classes": "job_not_built",
        "measure": "job_not_built"
      }
    },
    {
      "availability": {
        "reason": "Built, and switched off until it is approved.",
        "state": "not_yet"
      },
      "benchmark_role": "none",
      "classes": null,
      "derived_from": {
        "field": "kind",
        "value": "signal_test"
      },
      "id": "signal",
      "measure": null,
      "name": "Test one signal",
      "question": "Does this feature come before returns?",
      "result_blocks": [
        "signal.result"
      ],
      "task_type": null,
      "unavailable": {
        "classes": "no_model_trained",
        "measure": "measure_not_named"
      }
    },
    {
      "availability": {
        "reason": "Our scores are not in the research data with their dated history.",
        "state": "needs_data"
      },
      "benchmark_role": null,
      "classes": null,
      "derived_from": null,
      "id": "rating",
      "measure": null,
      "name": "Test our ratings",
      "question": "Do our scores predict returns?",
      "result_blocks": [],
      "task_type": null,
      "unavailable": {
        "benchmark_role": "job_not_built",
        "classes": "job_not_built",
        "measure": "job_not_built"
      }
    },
    {
      "availability": {
        "reason": "Needs a definition of the fall and the bounce.",
        "state": "needs_decision"
      },
      "benchmark_role": null,
      "classes": null,
      "derived_from": null,
      "id": "rebound",
      "measure": null,
      "name": "Catch rebounds",
      "question": "Will it bounce after a fall?",
      "result_blocks": [],
      "task_type": "direction",
      "unavailable": {
        "benchmark_role": "job_not_built",
        "classes": "job_not_built",
        "measure": "job_not_built"
      }
    },
    {
      "availability": {
        "reason": "No definition of fair value yet, and no dated fundamentals.",
        "state": "needs_decision"
      },
      "benchmark_role": null,
      "classes": null,
      "derived_from": null,
      "id": "fair",
      "measure": null,
      "name": "Fair value",
      "question": "Is the price above fair value?",
      "result_blocks": [],
      "task_type": null,
      "unavailable": {
        "benchmark_role": "job_not_built",
        "classes": "job_not_built",
        "measure": "job_not_built"
      }
    }
  ],
  "limits": {
    "history_years": {
      "max": 10,
      "min": 1
    },
    "max_assets": 100,
    "max_model_setting_values": 8,
    "max_values": 8,
    "max_variants": 64,
    "min_assets": 1,
    "min_price_rows": 252,
    "run": {
      "compressed_bytes": 536870912,
      "rows": 10000000,
      "shards": 2000
    },
    "symbol_years": {
      "estimate": true,
      "exact": "The quote gives the exact size; rows and bytes can bind first.",
      "limit": 662,
      "shards_per_symbol_year": 3
    }
  },
  "result_blocks": [
    {
      "availability": {
        "reason": null,
        "state": "available"
      },
      "fields": [
        "variants[].net_return",
        "variants[].excess_points",
        "variants[].sharpe",
        "variants[].hit_rate"
      ],
      "id": "outcome.headline",
      "plan": null,
      "surface": "results"
    },
    {
      "availability": {
        "reason": null,
        "state": "available"
      },
      "fields": [
        "series"
      ],
      "id": "outcome.equity",
      "plan": null,
      "surface": "variant"
    },
    {
      "availability": {
        "reason": null,
        "state": "available"
      },
      "fields": [
        "monthly",
        "calendar_years"
      ],
      "id": "outcome.periods",
      "plan": null,
      "surface": "variant"
    },
    {
      "availability": {
        "reason": null,
        "state": "available"
      },
      "fields": [
        "drawdown_episodes"
      ],
      "id": "outcome.drawdowns",
      "plan": null,
      "surface": "variant"
    },
    {
      "availability": {
        "reason": null,
        "state": "available"
      },
      "fields": [
        "named_episodes"
      ],
      "id": "outcome.named_episodes",
      "plan": null,
      "surface": "variant"
    },
    {
      "availability": {
        "reason": null,
        "state": "available"
      },
      "fields": [
        "cost_grid"
      ],
      "id": "tradability.costs",
      "plan": null,
      "surface": "variant"
    },
    {
      "availability": {
        "reason": null,
        "state": "available"
      },
      "fields": [
        "stress"
      ],
      "id": "tradability.stress",
      "plan": null,
      "surface": "variant"
    },
    {
      "availability": {
        "reason": null,
        "state": "available"
      },
      "fields": [
        "regimes"
      ],
      "id": "context.regimes",
      "plan": null,
      "surface": "variant"
    },
    {
      "availability": {
        "reason": null,
        "state": "available"
      },
      "fields": [
        "benchmarks"
      ],
      "id": "context.benchmarks",
      "plan": null,
      "surface": "variant"
    },
    {
      "availability": {
        "reason": null,
        "state": "available"
      },
      "fields": [
        "prediction"
      ],
      "id": "prediction.calibration",
      "plan": null,
      "surface": "variant"
    },
    {
      "availability": {
        "reason": null,
        "state": "available"
      },
      "fields": [
        "importance"
      ],
      "id": "why.importance",
      "plan": null,
      "surface": "variant"
    },
    {
      "availability": {
        "reason": null,
        "state": "available"
      },
      "fields": [
        "folds",
        "fold_metrics",
        "training_rows",
        "rows_by_filter"
      ],
      "id": "data.folds",
      "plan": null,
      "surface": "variant"
    },
    {
      "availability": {
        "reason": null,
        "state": "available"
      },
      "fields": [
        "timing"
      ],
      "id": "data.timing",
      "plan": null,
      "surface": "variant"
    },
    {
      "availability": {
        "reason": null,
        "state": "available"
      },
      "fields": [
        "leakage_audit"
      ],
      "id": "honesty.leakage_audit",
      "plan": "pro",
      "surface": "variant"
    },
    {
      "availability": {
        "reason": "Refitting with other seeds needs its cost approved first.",
        "state": "needs_decision"
      },
      "fields": [
        "seed_variance"
      ],
      "id": "honesty.seed_variance",
      "plan": null,
      "surface": "variant"
    },
    {
      "availability": {
        "reason": null,
        "state": "available"
      },
      "fields": [
        "hold_out"
      ],
      "id": "honesty.hold_out",
      "plan": null,
      "surface": "results"
    },
    {
      "availability": {
        "reason": null,
        "state": "available"
      },
      "fields": [
        "variants[].checks"
      ],
      "id": "honesty.checks",
      "plan": "pro",
      "surface": "results"
    },
    {
      "availability": {
        "reason": null,
        "state": "available"
      },
      "fields": [
        "envelope",
        "variants[].envelope"
      ],
      "id": "honesty.envelope",
      "plan": "pro",
      "surface": "results"
    },
    {
      "availability": {
        "reason": null,
        "state": "available"
      },
      "fields": [
        "intervals"
      ],
      "id": "honesty.intervals",
      "plan": "pro",
      "surface": "variant"
    },
    {
      "availability": {
        "reason": null,
        "state": "available"
      },
      "fields": [
        "chance_line"
      ],
      "id": "honesty.chance_line",
      "plan": "internal",
      "surface": "results"
    },
    {
      "availability": {
        "reason": null,
        "state": "available"
      },
      "fields": [
        "check_families"
      ],
      "id": "honesty.check_families",
      "plan": "pro",
      "surface": "variant"
    },
    {
      "availability": {
        "reason": null,
        "state": "available"
      },
      "fields": [
        "set_results"
      ],
      "id": "honesty.set_results",
      "plan": "pro",
      "surface": "results"
    },
    {
      "availability": {
        "reason": "Built, and switched off until it is approved.",
        "state": "not_yet"
      },
      "fields": [
        "signal"
      ],
      "id": "signal.result",
      "plan": null,
      "surface": "results"
    },
    {
      "availability": {
        "reason": "Not served yet.",
        "state": "not_yet"
      },
      "fields": [],
      "id": "outcome.wins_losses",
      "plan": null,
      "surface": null
    },
    {
      "availability": {
        "reason": "Not served yet.",
        "state": "not_yet"
      },
      "fields": [],
      "id": "outcome.time_to_outcome",
      "plan": null,
      "surface": null
    },
    {
      "availability": {
        "reason": "Not served yet.",
        "state": "not_yet"
      },
      "fields": [],
      "id": "prediction.predicted_vs_actual",
      "plan": null,
      "surface": null
    },
    {
      "availability": {
        "reason": "Not served yet.",
        "state": "not_yet"
      },
      "fields": [],
      "id": "prediction.error_by_size",
      "plan": null,
      "surface": null
    },
    {
      "availability": {
        "reason": "Not served yet.",
        "state": "not_yet"
      },
      "fields": [],
      "id": "risk_event.falls_caught",
      "plan": null,
      "surface": null
    },
    {
      "availability": {
        "reason": "Not served yet.",
        "state": "not_yet"
      },
      "fields": [],
      "id": "risk_event.false_alarms",
      "plan": null,
      "surface": null
    },
    {
      "availability": {
        "reason": "Not served yet.",
        "state": "not_yet"
      },
      "fields": [],
      "id": "risk_event.warning_time",
      "plan": null,
      "surface": null
    },
    {
      "availability": {
        "reason": "Not served yet.",
        "state": "not_yet"
      },
      "fields": [],
      "id": "risk_event.calibration",
      "plan": null,
      "surface": null
    },
    {
      "availability": {
        "reason": "Not served yet.",
        "state": "not_yet"
      },
      "fields": [],
      "id": "ranking.top_vs_bottom",
      "plan": null,
      "surface": null
    },
    {
      "availability": {
        "reason": "Not served yet.",
        "state": "not_yet"
      },
      "fields": [],
      "id": "ranking.rank_ic",
      "plan": null,
      "surface": null
    },
    {
      "availability": {
        "reason": "Not served yet.",
        "state": "not_yet"
      },
      "fields": [],
      "id": "ranking.turnover",
      "plan": null,
      "surface": null
    }
  ],
  "schema": "vesconte.model-lab.capabilities",
  "search": {
    "budgets": [
      10,
      20,
      40
    ],
    "catalogue": 1,
    "conflict": "Search settings for me picks values for you; it cannot also try several values of the same setting. Search it, or try its values one by one.",
    "default_budget": 20,
    "draft": "search",
    "enabled": false,
    "inner_fraction": 0.2,
    "score": {
      "classification": "log_loss",
      "regression": "mse"
    },
    "searchable": {
      "forest": [
        "min_samples_leaf",
        "min_samples_split",
        "max_features",
        "max_samples",
        "criterion",
        "class_weight",
        "ccp_alpha"
      ],
      "gbm": [
        "max_depth",
        "learning_rate",
        "subsample",
        "colsample_bytree",
        "min_child_weight",
        "gamma",
        "reg_lambda",
        "reg_alpha",
        "scale_pos_weight"
      ],
      "knn": [
        "n_neighbors",
        "weights",
        "p"
      ],
      "svm": [
        "C",
        "kernel",
        "class_weight"
      ]
    },
    "space": {
      "defaults": {
        "forest": {
          "ccp_alpha": {
            "fixed": true
          },
          "max_samples": {
            "fixed": true
          },
          "min_samples_leaf": {
            "max": 20,
            "min": 1,
            "scale": "linear"
          },
          "min_samples_split": {
            "max": 20,
            "min": 2,
            "scale": "linear"
          }
        },
        "gbm": {
          "colsample_bytree": {
            "max": 1,
            "min": 0.2,
            "scale": "linear"
          },
          "gamma": {
            "max": 1,
            "min": 1e-08,
            "scale": "log"
          },
          "learning_rate": {
            "max": 1,
            "min": 0.001,
            "scale": "log"
          },
          "max_depth": {
            "max": 9,
            "min": 3,
            "scale": "linear"
          },
          "min_child_weight": {
            "max": 10,
            "min": 2,
            "scale": "linear"
          },
          "reg_alpha": {
            "max": 1,
            "min": 1e-08,
            "scale": "log"
          },
          "reg_lambda": {
            "max": 1,
            "min": 1e-08,
            "scale": "log"
          },
          "scale_pos_weight": {
            "fixed": true
          },
          "subsample": {
            "max": 1,
            "min": 0.2,
            "scale": "linear"
          }
        },
        "knn": {
          "n_neighbors": {
            "max": 100,
            "min": 1,
            "scale": "log"
          },
          "p": {
            "max": 2,
            "min": 1,
            "scale": "linear"
          }
        },
        "svm": {
          "C": {
            "max": 1000,
            "min": 0.03125,
            "scale": "log"
          }
        }
      },
      "sha256": "3b074196607474439cdcd3e26b0a3318b32b8aeb59dabaa95deaad624c8e11d1",
      "version": 1
    }
  },
  "sections": [
    {
      "availability": {
        "reason": null,
        "state": "available"
      },
      "id": "job",
      "label": "Job",
      "settings": [
        {
          "applies_when": null,
          "availability": {
            "reason": null,
            "state": "available"
          },
          "default": [
            "outperform"
          ],
          "draft": "values.label",
          "id": "label",
          "kind": "choice",
          "label": "What counts as success",
          "max": null,
          "max_values": 1,
          "min": null,
          "mirrors": "sentence.does",
          "note": null,
          "options": [
            {
              "availability": {
                "reason": null,
                "state": "available"
              },
              "id": "rise",
              "label": "Price is higher after the hold",
              "note": null
            },
            {
              "availability": {
                "reason": null,
                "state": "available"
              },
              "id": "outperform",
              "label": "Beats the benchmark",
              "note": null
            },
            {
              "availability": {
                "reason": "How \"falls less\" is measured is not decided yet.",
                "state": "needs_decision"
              },
              "id": "fall-less",
              "label": "Falls less than the benchmark",
              "note": null
            },
            {
              "availability": {
                "reason": null,
                "state": "available"
              },
              "id": "barrier",
              "label": "Gains before it loses",
              "note": null
            }
          ],
          "step": null,
          "sweep": false,
          "unit": null
        }
      ]
    },
    {
      "availability": {
        "reason": null,
        "state": "available"
      },
      "id": "stocks",
      "label": "Stocks",
      "settings": [
        {
          "applies_when": null,
          "availability": {
            "reason": null,
            "state": "available"
          },
          "default": [],
          "draft": "assets",
          "id": "universe",
          "kind": "universe",
          "label": null,
          "max": null,
          "max_values": 1,
          "min": null,
          "mirrors": null,
          "note": null,
          "options": null,
          "ref": "universes",
          "step": null,
          "sweep": false,
          "unit": null
        },
        {
          "applies_when": null,
          "availability": {
            "reason": null,
            "state": "available"
          },
          "default": [
            3
          ],
          "draft": "values.history",
          "id": "history",
          "kind": "number",
          "label": "How much history",
          "max": 10,
          "max_values": 1,
          "min": 1,
          "mirrors": null,
          "note": null,
          "options": null,
          "step": null,
          "sweep": false,
          "unit": "years"
        }
      ]
    },
    {
      "availability": {
        "reason": null,
        "state": "available"
      },
      "id": "target",
      "label": "Target",
      "settings": [
        {
          "applies_when": null,
          "availability": {
            "reason": null,
            "state": "available"
          },
          "default": [
            10
          ],
          "draft": "values.horizon",
          "id": "horizon",
          "kind": "number",
          "label": "Over how long",
          "max": 120,
          "max_values": 8,
          "min": 1,
          "mirrors": "sentence.horizons",
          "note": null,
          "options": null,
          "step": null,
          "sweep": true,
          "unit": "days"
        },
        {
          "applies_when": [
            {
              "label": [
                "barrier"
              ]
            }
          ],
          "availability": {
            "reason": null,
            "state": "available"
          },
          "default": [
            5
          ],
          "draft": "values.gain",
          "id": "gain",
          "kind": "number",
          "label": "Target gain",
          "max": 50,
          "max_values": 8,
          "min": 1,
          "mirrors": "sentence.gains",
          "note": null,
          "options": null,
          "step": null,
          "sweep": true,
          "unit": "%"
        },
        {
          "applies_when": [
            {
              "label": [
                "barrier"
              ]
            }
          ],
          "availability": {
            "reason": null,
            "state": "available"
          },
          "default": [
            3
          ],
          "draft": "values.loss",
          "id": "loss",
          "kind": "number",
          "label": "Stop-loss",
          "max": 50,
          "max_values": 8,
          "min": 1,
          "mirrors": "sentence.losses",
          "note": null,
          "options": null,
          "step": null,
          "sweep": true,
          "unit": "%"
        },
        {
          "applies_when": [
            {
              "label": [
                "outperform"
              ]
            }
          ],
          "availability": {
            "reason": null,
            "state": "available"
          },
          "default": [
            0
          ],
          "draft": "values.margin",
          "id": "margin",
          "kind": "number",
          "label": "Beats by at least",
          "max": 5,
          "max_values": 8,
          "min": 0,
          "mirrors": null,
          "note": null,
          "options": null,
          "step": 0.25,
          "sweep": true,
          "unit": "%"
        },
        {
          "applies_when": null,
          "availability": {
            "reason": null,
            "state": "available"
          },
          "default": [
            "market"
          ],
          "draft": "values.bench",
          "id": "bench",
          "kind": "choice",
          "label": "Benchmark",
          "max": null,
          "max_values": 1,
          "min": null,
          "mirrors": "sentence.benchmark",
          "note": null,
          "options": [
            {
              "availability": {
                "reason": null,
                "state": "available"
              },
              "id": "market",
              "label": "The market",
              "note": null
            },
            {
              "availability": {
                "reason": null,
                "state": "available"
              },
              "id": "big-tech",
              "label": "Big tech",
              "note": null
            },
            {
              "availability": {
                "reason": null,
                "state": "available"
              },
              "id": "total-market",
              "label": "The total market",
              "note": null
            },
            {
              "availability": {
                "reason": null,
                "state": "available"
              },
              "id": "small-caps",
              "label": "Small caps",
              "note": null
            },
            {
              "availability": {
                "reason": "A benchmark made of several stocks is not available yet.",
                "state": "not_yet"
              },
              "id": "peers",
              "label": "The rest of my list",
              "note": null
            },
            {
              "availability": {
                "reason": null,
                "state": "available"
              },
              "id": "cash",
              "label": "Cash",
              "note": null
            },
            {
              "availability": {
                "reason": null,
                "state": "available"
              },
              "id": "ticker",
              "label": "A ticker",
              "note": null
            }
          ],
          "step": null,
          "sweep": false,
          "unit": null
        },
        {
          "applies_when": [
            {
              "bench": [
                "ticker"
              ]
            }
          ],
          "availability": {
            "reason": null,
            "state": "available"
          },
          "default": null,
          "draft": "benchmark_symbol",
          "id": "benchmark_symbol",
          "kind": "symbol",
          "label": null,
          "max": null,
          "max_values": 1,
          "min": null,
          "mirrors": null,
          "note": null,
          "options": null,
          "step": null,
          "sweep": false,
          "unit": null
        }
      ]
    },
    {
      "availability": {
        "reason": null,
        "state": "available"
      },
      "id": "features",
      "label": "Features",
      "settings": [
        {
          "applies_when": null,
          "availability": {
            "reason": null,
            "state": "available"
          },
          "default": null,
          "draft": "sentence.who",
          "id": "who",
          "kind": "choice",
          "label": null,
          "max": null,
          "max_values": 1,
          "min": null,
          "mirrors": null,
          "note": null,
          "options": [
            {
              "availability": {
                "reason": null,
                "state": "available"
              },
              "id": "momentum",
              "label": null,
              "note": null
            },
            {
              "availability": {
                "reason": null,
                "state": "available"
              },
              "id": "lowvol",
              "label": null,
              "note": null
            },
            {
              "availability": {
                "reason": "Value measures are not in the research dataset yet.",
                "state": "needs_data"
              },
              "id": "value",
              "label": null,
              "note": null
            },
            {
              "availability": {
                "reason": "Quality measures are not built yet.",
                "state": "not_yet"
              },
              "id": "quality",
              "label": null,
              "note": null
            },
            {
              "availability": {
                "reason": "Growth measures are not in the research dataset yet.",
                "state": "needs_data"
              },
              "id": "growth",
              "label": null,
              "note": null
            },
            {
              "availability": {
                "reason": null,
                "state": "available"
              },
              "id": "liquid",
              "label": null,
              "note": null
            },
            {
              "availability": {
                "reason": "\"Companies just after earnings\" needs a column the data does not have yet.",
                "state": "not_yet"
              },
              "id": "earnings",
              "label": null,
              "note": null
            }
          ],
          "step": null,
          "sweep": false,
          "unit": null
        },
        {
          "applies_when": null,
          "availability": {
            "reason": null,
            "state": "available"
          },
          "default": [],
          "draft": "families",
          "id": "families",
          "kind": "list",
          "label": null,
          "max": null,
          "max_values": 1,
          "min": null,
          "mirrors": null,
          "note": null,
          "options": [
            {
              "availability": {
                "reason": null,
                "state": "available"
              },
              "id": "Momentum",
              "label": null,
              "note": null
            },
            {
              "availability": {
                "reason": "Quality measures are not built yet.",
                "state": "not_yet"
              },
              "id": "Quality",
              "label": null,
              "note": null
            },
            {
              "availability": {
                "reason": "Value measures are not in the research dataset yet.",
                "state": "needs_data"
              },
              "id": "Value",
              "label": null,
              "note": null
            },
            {
              "availability": {
                "reason": null,
                "state": "available"
              },
              "id": "Volatility",
              "label": null,
              "note": null
            },
            {
              "availability": {
                "reason": null,
                "state": "available"
              },
              "id": "Liquidity",
              "label": null,
              "note": null
            },
            {
              "availability": {
                "reason": "Growth measures are not in the research dataset yet.",
                "state": "needs_data"
              },
              "id": "Growth",
              "label": null,
              "note": null
            }
          ],
          "ref": "features",
          "step": null,
          "sweep": false,
          "unit": null
        },
        {
          "applies_when": null,
          "availability": {
            "reason": null,
            "state": "available"
          },
          "default": [
            1
          ],
          "draft": "values.lag",
          "id": "lag",
          "kind": "number",
          "label": "Delay before a signal is usable",
          "max": 5,
          "max_values": 1,
          "min": 1,
          "mirrors": null,
          "note": null,
          "options": null,
          "step": null,
          "sweep": false,
          "unit": "days"
        }
      ]
    },
    {
      "availability": {
        "reason": null,
        "state": "available"
      },
      "id": "model",
      "label": "Model",
      "settings": [
        {
          "applies_when": null,
          "availability": {
            "reason": null,
            "state": "available"
          },
          "default": [
            "gbm"
          ],
          "draft": "values.model",
          "id": "model",
          "kind": "choice",
          "label": "Model",
          "max": null,
          "max_values": 8,
          "min": null,
          "mirrors": null,
          "note": null,
          "options": [
            {
              "availability": {
                "reason": null,
                "state": "available"
              },
              "facts_reason": null,
              "flexibility": {
                "level": 1,
                "max": 5
              },
              "id": "logit",
              "label": "Logistic regression",
              "note": null,
              "what_it_does": "Weighs each feature and adds them up to a chance."
            },
            {
              "availability": {
                "reason": null,
                "state": "available"
              },
              "facts_reason": null,
              "flexibility": {
                "level": 1,
                "max": 5
              },
              "id": "ridge",
              "label": "Ridge regression",
              "note": null,
              "what_it_does": "Weighs each feature and adds them up to a return."
            },
            {
              "availability": {
                "reason": null,
                "state": "available"
              },
              "facts_reason": null,
              "flexibility": {
                "level": 3,
                "max": 5
              },
              "id": "knn",
              "label": "Nearest neighbours",
              "note": null,
              "what_it_does": "Follows what happened in the most similar past cases."
            },
            {
              "availability": {
                "reason": null,
                "state": "available"
              },
              "facts_reason": null,
              "flexibility": {
                "level": 3,
                "max": 5
              },
              "id": "svm",
              "label": "Support vector machine",
              "note": null,
              "what_it_does": "Draws the widest gap between hits and misses."
            },
            {
              "availability": {
                "reason": null,
                "state": "available"
              },
              "facts_reason": null,
              "flexibility": {
                "level": 4,
                "max": 5
              },
              "id": "forest",
              "label": "Random forest",
              "note": null,
              "what_it_does": "Takes the vote of many decision trees."
            },
            {
              "availability": {
                "reason": null,
                "state": "available"
              },
              "facts_reason": null,
              "flexibility": {
                "level": 5,
                "max": 5
              },
              "id": "gbm",
              "label": "Gradient boosting",
              "note": null,
              "what_it_does": "Adds small trees, each fixing the last ones' mistakes."
            }
          ],
          "step": null,
          "sweep": true,
          "unit": null
        },
        {
          "applies_when": null,
          "availability": {
            "reason": null,
            "state": "available"
          },
          "default": [
            504
          ],
          "draft": "values.train",
          "id": "train",
          "kind": "number",
          "label": "Learning window",
          "max": 2520,
          "max_values": 8,
          "min": 60,
          "mirrors": null,
          "note": null,
          "options": null,
          "step": null,
          "sweep": true,
          "unit": "days"
        },
        {
          "applies_when": null,
          "availability": {
            "reason": null,
            "state": "available"
          },
          "default": [
            63
          ],
          "draft": "values.test",
          "id": "test",
          "kind": "number",
          "label": "Test period length",
          "max": 252,
          "max_values": 8,
          "min": 5,
          "mirrors": null,
          "note": null,
          "options": null,
          "step": null,
          "sweep": true,
          "unit": "days"
        },
        {
          "applies_when": null,
          "availability": {
            "reason": null,
            "state": "available"
          },
          "default": [
            "rolling"
          ],
          "draft": "values.window",
          "id": "window",
          "kind": "choice",
          "label": "Window",
          "max": null,
          "max_values": 8,
          "min": null,
          "mirrors": null,
          "note": null,
          "options": [
            {
              "availability": {
                "reason": null,
                "state": "available"
              },
              "id": "rolling",
              "label": "Rolling",
              "note": null
            },
            {
              "availability": {
                "reason": null,
                "state": "available"
              },
              "id": "expanding",
              "label": "All history",
              "note": null
            }
          ],
          "step": null,
          "sweep": true,
          "unit": null
        },
        {
          "applies_when": null,
          "availability": {
            "reason": null,
            "state": "available"
          },
          "default": [
            5
          ],
          "draft": "values.embargo",
          "id": "embargo",
          "kind": "number",
          "label": "Gap between learning and testing",
          "max": 60,
          "max_values": 8,
          "min": 0,
          "mirrors": null,
          "note": null,
          "options": null,
          "step": null,
          "sweep": true,
          "unit": "days"
        },
        {
          "applies_when": null,
          "availability": {
            "reason": null,
            "state": "available"
          },
          "default": [
            1
          ],
          "draft": "values.alpha",
          "id": "alpha",
          "kind": "number",
          "label": "Regularisation strength",
          "max": 1000,
          "max_values": 8,
          "min": 0.001,
          "mirrors": null,
          "note": null,
          "options": null,
          "step": null,
          "sweep": true,
          "unit": ""
        },
        {
          "applies_when": null,
          "availability": {
            "reason": null,
            "state": "available"
          },
          "default": [
            300
          ],
          "draft": "values.trees",
          "id": "trees",
          "kind": "number",
          "label": "Number of trees",
          "max": 2000,
          "max_values": 8,
          "min": 10,
          "mirrors": null,
          "note": null,
          "options": null,
          "step": null,
          "sweep": true,
          "unit": ""
        },
        {
          "applies_when": null,
          "availability": {
            "reason": null,
            "state": "available"
          },
          "default": [
            "none"
          ],
          "draft": "values.calib",
          "id": "calib",
          "kind": "choice",
          "label": "Calibrate probabilities",
          "max": null,
          "max_values": 1,
          "min": null,
          "mirrors": null,
          "note": null,
          "options": [
            {
              "availability": {
                "reason": null,
                "state": "available"
              },
              "id": "none",
              "label": "No",
              "note": null
            },
            {
              "availability": {
                "reason": null,
                "state": "available"
              },
              "id": "sigmoid",
              "label": "Sigmoid",
              "note": null
            },
            {
              "availability": {
                "reason": null,
                "state": "available"
              },
              "id": "isotonic",
              "label": "Isotonic",
              "note": null
            }
          ],
          "step": null,
          "sweep": false,
          "unit": null
        },
        {
          "applies_when": null,
          "availability": {
            "reason": null,
            "state": "available"
          },
          "default": null,
          "draft": "hyper",
          "id": "hyper",
          "kind": "settings_catalogue",
          "label": null,
          "max": null,
          "max_values": 1,
          "min": null,
          "mirrors": null,
          "note": null,
          "options": null,
          "ref": "settings_catalogue",
          "step": null,
          "sweep": false,
          "unit": null
        },
        {
          "applies_when": null,
          "availability": {
            "reason": "Search settings for me is not available yet.",
            "state": "not_yet"
          },
          "default": null,
          "draft": "search",
          "id": "search",
          "kind": "search",
          "label": null,
          "max": null,
          "max_values": 1,
          "min": null,
          "mirrors": null,
          "note": null,
          "options": null,
          "ref": "search",
          "step": null,
          "sweep": false,
          "unit": null
        }
      ]
    },
    {
      "availability": {
        "reason": null,
        "state": "available"
      },
      "id": "rules",
      "label": "Rules",
      "settings": [
        {
          "applies_when": null,
          "availability": {
            "reason": null,
            "state": "available"
          },
          "default": [
            "any"
          ],
          "draft": "values.regime",
          "id": "regime",
          "kind": "choice",
          "label": "Only act when",
          "max": null,
          "max_values": 1,
          "min": null,
          "mirrors": "sentence.condition",
          "note": null,
          "options": [
            {
              "availability": {
                "reason": null,
                "state": "available"
              },
              "id": "any",
              "label": "In any conditions",
              "note": null
            },
            {
              "availability": {
                "reason": "This market condition is not built yet.",
                "state": "not_yet"
              },
              "id": "falling",
              "label": "When the market is falling",
              "note": null
            },
            {
              "availability": {
                "reason": "This market condition is not built yet.",
                "state": "not_yet"
              },
              "id": "rising",
              "label": "When the market is rising",
              "note": null
            },
            {
              "availability": {
                "reason": "This market condition is not built yet.",
                "state": "not_yet"
              },
              "id": "pullback",
              "label": "After a pullback",
              "note": null
            },
            {
              "availability": {
                "reason": null,
                "state": "available"
              },
              "id": "calm",
              "label": "In calm markets",
              "note": null
            },
            {
              "availability": {
                "reason": null,
                "state": "available"
              },
              "id": "volatile",
              "label": "When volatility is high",
              "note": null
            }
          ],
          "step": null,
          "sweep": false,
          "unit": null
        },
        {
          "applies_when": null,
          "availability": {
            "reason": null,
            "state": "available"
          },
          "default": [
            55
          ],
          "draft": "values.conf",
          "id": "conf",
          "kind": "number",
          "label": "How sure before acting",
          "max": 95,
          "max_values": 8,
          "min": 50,
          "mirrors": null,
          "note": null,
          "options": null,
          "step": null,
          "sweep": true,
          "unit": "%"
        },
        {
          "applies_when": null,
          "availability": {
            "reason": null,
            "state": "available"
          },
          "default": [
            50
          ],
          "draft": "values.exitgap",
          "id": "exitgap",
          "kind": "number",
          "label": "Stay in until confidence falls below",
          "max": 90,
          "max_values": 8,
          "min": 40,
          "mirrors": null,
          "note": null,
          "options": null,
          "step": null,
          "sweep": true,
          "unit": "%"
        },
        {
          "applies_when": null,
          "availability": {
            "reason": null,
            "state": "available"
          },
          "default": [
            5
          ],
          "draft": "values.smooth",
          "id": "smooth",
          "kind": "number",
          "label": "Smooth the signal over",
          "max": 60,
          "max_values": 8,
          "min": 1,
          "mirrors": null,
          "note": null,
          "options": null,
          "step": null,
          "sweep": true,
          "unit": "days"
        },
        {
          "applies_when": null,
          "availability": {
            "reason": null,
            "state": "available"
          },
          "default": [
            0
          ],
          "draft": "values.minhold",
          "id": "minhold",
          "kind": "number",
          "label": "Minimum days to hold",
          "max": 60,
          "max_values": 8,
          "min": 0,
          "mirrors": null,
          "note": null,
          "options": null,
          "step": null,
          "sweep": true,
          "unit": "days"
        },
        {
          "applies_when": null,
          "availability": {
            "reason": null,
            "state": "available"
          },
          "default": [
            0
          ],
          "draft": "values.cool",
          "id": "cool",
          "kind": "number",
          "label": "Cool-off after selling",
          "max": 30,
          "max_values": 8,
          "min": 0,
          "mirrors": null,
          "note": null,
          "options": null,
          "step": null,
          "sweep": true,
          "unit": "days"
        },
        {
          "applies_when": null,
          "availability": {
            "reason": null,
            "state": "available"
          },
          "default": [
            "ignore"
          ],
          "draft": "values.decay",
          "id": "decay",
          "kind": "choice",
          "label": "If the model is fading",
          "max": null,
          "max_values": 8,
          "min": null,
          "mirrors": null,
          "note": null,
          "options": [
            {
              "availability": {
                "reason": null,
                "state": "available"
              },
              "id": "ignore",
              "label": "Ignore it",
              "note": null
            },
            {
              "availability": {
                "reason": null,
                "state": "available"
              },
              "id": "reduce",
              "label": "Halve the position",
              "note": null
            },
            {
              "availability": {
                "reason": null,
                "state": "available"
              },
              "id": "suppress",
              "label": "Stand aside",
              "note": null
            }
          ],
          "step": null,
          "sweep": true,
          "unit": null
        },
        {
          "applies_when": null,
          "availability": {
            "reason": null,
            "state": "available"
          },
          "default": [
            "long_only"
          ],
          "draft": "values.direction",
          "id": "direction",
          "kind": "choice",
          "label": "Direction",
          "max": null,
          "max_values": 8,
          "min": null,
          "mirrors": null,
          "note": null,
          "options": [
            {
              "availability": {
                "reason": null,
                "state": "available"
              },
              "id": "long_only",
              "label": "Long only",
              "note": null
            },
            {
              "availability": {
                "reason": "The research worker does not run this setting yet.",
                "state": "not_yet"
              },
              "id": "long_short",
              "label": "Long and short",
              "note": null
            }
          ],
          "step": null,
          "sweep": true,
          "unit": null
        },
        {
          "applies_when": null,
          "availability": {
            "reason": null,
            "state": "available"
          },
          "default": [
            "every_signal"
          ],
          "draft": "values.portfolio",
          "id": "portfolio",
          "kind": "choice",
          "label": "Portfolio",
          "max": null,
          "max_values": 8,
          "min": null,
          "mirrors": null,
          "note": null,
          "options": [
            {
              "availability": {
                "reason": null,
                "state": "available"
              },
              "id": "every_signal",
              "label": "Every signal",
              "note": null
            },
            {
              "availability": {
                "reason": null,
                "state": "available"
              },
              "id": "top_n",
              "label": "The best few",
              "note": null
            }
          ],
          "step": null,
          "sweep": true,
          "unit": null
        },
        {
          "applies_when": [
            {
              "portfolio": [
                "top_n"
              ]
            }
          ],
          "availability": {
            "reason": null,
            "state": "available"
          },
          "default": [
            5
          ],
          "draft": "values.topn",
          "id": "topn",
          "kind": "number",
          "label": "How many to hold",
          "max": 99,
          "max_values": 8,
          "min": 1,
          "mirrors": null,
          "note": null,
          "options": null,
          "step": null,
          "sweep": true,
          "unit": ""
        },
        {
          "applies_when": null,
          "availability": {
            "reason": null,
            "state": "available"
          },
          "default": [
            "constant"
          ],
          "draft": "values.sizing",
          "id": "sizing",
          "kind": "choice",
          "label": "Position size",
          "max": null,
          "max_values": 1,
          "min": null,
          "mirrors": null,
          "note": null,
          "options": [
            {
              "availability": {
                "reason": null,
                "state": "available"
              },
              "id": "constant",
              "label": "Fixed",
              "note": null
            },
            {
              "availability": {
                "reason": null,
                "state": "available"
              },
              "id": "conviction",
              "label": "Scale with confidence",
              "note": null
            }
          ],
          "step": null,
          "sweep": false,
          "unit": null
        },
        {
          "applies_when": null,
          "availability": {
            "reason": null,
            "state": "available"
          },
          "default": [
            100
          ],
          "draft": "values.maxexp",
          "id": "maxexp",
          "kind": "number",
          "label": "Maximum gross exposure",
          "max": 100,
          "max_values": 8,
          "min": 10,
          "mirrors": null,
          "note": null,
          "options": null,
          "step": null,
          "sweep": true,
          "unit": "%"
        },
        {
          "applies_when": null,
          "availability": {
            "reason": null,
            "state": "available"
          },
          "default": [
            "target"
          ],
          "draft": "values.pmode",
          "id": "pmode",
          "kind": "choice",
          "label": "How stocks share the portfolio",
          "max": null,
          "max_values": 8,
          "min": null,
          "mirrors": null,
          "note": null,
          "options": [
            {
              "availability": {
                "reason": null,
                "state": "available"
              },
              "id": "target",
              "label": "Follow signal sizes",
              "note": null
            },
            {
              "availability": {
                "reason": null,
                "state": "available"
              },
              "id": "equal",
              "label": "Equal weight",
              "note": null
            }
          ],
          "step": null,
          "sweep": true,
          "unit": null
        },
        {
          "applies_when": null,
          "availability": {
            "reason": null,
            "state": "available"
          },
          "default": [
            5
          ],
          "draft": "values.cost",
          "id": "cost",
          "kind": "number",
          "label": "Trading cost",
          "max": 100,
          "max_values": 8,
          "min": 0,
          "mirrors": null,
          "note": null,
          "options": null,
          "step": null,
          "sweep": true,
          "unit": "bps"
        },
        {
          "applies_when": null,
          "availability": {
            "reason": null,
            "state": "available"
          },
          "default": [
            2
          ],
          "draft": "values.slip",
          "id": "slip",
          "kind": "number",
          "label": "Slippage",
          "max": 100,
          "max_values": 8,
          "min": 0,
          "mirrors": null,
          "note": null,
          "options": null,
          "step": null,
          "sweep": true,
          "unit": "bps"
        },
        {
          "applies_when": null,
          "availability": {
            "reason": null,
            "state": "available"
          },
          "default": [
            "next_close"
          ],
          "draft": "values.exec",
          "id": "exec",
          "kind": "choice",
          "label": "When trades happen",
          "max": null,
          "max_values": 8,
          "min": null,
          "mirrors": null,
          "note": null,
          "options": [
            {
              "availability": {
                "reason": null,
                "state": "available"
              },
              "id": "signal_close",
              "label": "Same close",
              "note": null
            },
            {
              "availability": {
                "reason": null,
                "state": "available"
              },
              "id": "next_close",
              "label": "Next close",
              "note": null
            },
            {
              "availability": {
                "reason": null,
                "state": "available"
              },
              "id": "next_open",
              "label": "Next open",
              "note": null
            }
          ],
          "step": null,
          "sweep": true,
          "unit": null
        },
        {
          "applies_when": null,
          "availability": {
            "reason": null,
            "state": "available"
          },
          "default": [
            "scale"
          ],
          "draft": "values.cash",
          "id": "cash",
          "kind": "choice",
          "label": "If cash runs short",
          "max": null,
          "max_values": 1,
          "min": null,
          "mirrors": null,
          "note": null,
          "options": [
            {
              "availability": {
                "reason": null,
                "state": "available"
              },
              "id": "scale",
              "label": "Scale positions down",
              "note": null
            },
            {
              "availability": {
                "reason": null,
                "state": "available"
              },
              "id": "reject",
              "label": "Fail the test",
              "note": null
            },
            {
              "availability": {
                "reason": null,
                "state": "available"
              },
              "id": "margin",
              "label": "Allow margin",
              "note": null
            }
          ],
          "step": null,
          "sweep": false,
          "unit": null
        }
      ]
    },
    {
      "availability": {
        "reason": null,
        "state": "available"
      },
      "id": "review",
      "label": "Review",
      "settings": [
        {
          "applies_when": null,
          "availability": {
            "reason": null,
            "state": "available"
          },
          "default": null,
          "draft": "rigor",
          "id": "rigor",
          "kind": "choice",
          "label": null,
          "max": null,
          "max_values": 1,
          "min": null,
          "mirrors": null,
          "note": null,
          "options": [
            {
              "availability": {
                "reason": null,
                "state": "available"
              },
              "id": "quick",
              "label": null,
              "note": null
            },
            {
              "availability": {
                "reason": null,
                "state": "available"
              },
              "id": "standard",
              "label": null,
              "note": null
            },
            {
              "availability": {
                "reason": null,
                "state": "available"
              },
              "id": "thorough",
              "label": null,
              "note": null
            }
          ],
          "step": null,
          "sweep": false,
          "unit": null
        },
        {
          "applies_when": null,
          "availability": {
            "reason": null,
            "state": "available"
          },
          "default": null,
          "draft": "holdout.months",
          "id": "holdout",
          "kind": "number",
          "label": null,
          "max": 36,
          "max_values": 1,
          "min": 12,
          "mirrors": null,
          "note": null,
          "options": null,
          "step": null,
          "sweep": false,
          "unit": "months"
        },
        {
          "applies_when": null,
          "availability": {
            "reason": null,
            "state": "available"
          },
          "default": null,
          "draft": "diagnostics",
          "id": "diagnostics",
          "kind": "flags",
          "label": null,
          "max": null,
          "max_values": 1,
          "min": null,
          "mirrors": null,
          "note": null,
          "options": [
            {
              "availability": {
                "reason": null,
                "state": "available"
              },
              "id": "scout",
              "label": null,
              "note": null
            },
            {
              "availability": {
                "reason": null,
                "state": "available"
              },
              "id": "decay",
              "label": null,
              "note": null
            },
            {
              "availability": {
                "reason": null,
                "state": "available"
              },
              "id": "robust",
              "label": null,
              "note": null
            },
            {
              "availability": {
                "reason": null,
                "state": "available"
              },
              "id": "lookahead",
              "label": null,
              "note": null
            }
          ],
          "step": null,
          "sweep": false,
          "unit": null
        },
        {
          "applies_when": null,
          "availability": {
            "reason": "Reusing an earlier trained model is not available yet.",
            "state": "not_yet"
          },
          "default": null,
          "draft": "reuse_test_id",
          "id": "reuse_test_id",
          "kind": "reference",
          "label": null,
          "max": null,
          "max_values": 1,
          "min": null,
          "mirrors": null,
          "note": null,
          "options": null,
          "step": null,
          "sweep": false,
          "unit": null
        },
        {
          "applies_when": null,
          "availability": {
            "reason": "Selecting candidates is not available yet.",
            "state": "not_yet"
          },
          "default": false,
          "draft": "register_candidate",
          "id": "register_candidate",
          "kind": "boolean",
          "label": null,
          "max": null,
          "max_values": 1,
          "min": null,
          "mirrors": null,
          "note": null,
          "options": null,
          "step": null,
          "sweep": false,
          "unit": null
        }
      ]
    }
  ],
  "settings_catalogue": {
    "enabled": true,
    "route": "/v1/model-lab/settings",
    "sha256": "703977efafd62d1e39ac5aef4286cc0878c01daa4db165773b4135950a597ffa",
    "version": 1
  },
  "universes": [
    {
      "availability": {
        "reason": null,
        "state": "available"
      },
      "draft_universe": "picks",
      "kind": "one",
      "limit": null,
      "max_assets": 1,
      "membership": "chosen"
    },
    {
      "availability": {
        "reason": null,
        "state": "available"
      },
      "draft_universe": "picks",
      "kind": "list",
      "limit": null,
      "max_assets": 100,
      "membership": "chosen"
    },
    {
      "availability": {
        "reason": null,
        "state": "available"
      },
      "draft_universe": "picks",
      "kind": "watchlist",
      "limit": null,
      "max_assets": 100,
      "membership": "chosen"
    },
    {
      "availability": {
        "reason": null,
        "state": "available"
      },
      "draft_universe": "picks",
      "kind": "sector",
      "limit": {
        "id": "current_members",
        "text": "Today's members only. Stocks that left or were delisted are missing."
      },
      "max_assets": 100,
      "membership": "current"
    },
    {
      "availability": {
        "reason": null,
        "state": "available"
      },
      "draft_universe": "picks",
      "kind": "etf",
      "limit": {
        "id": "current_members",
        "text": "Today's members only. Stocks that left or were delisted are missing."
      },
      "max_assets": 100,
      "membership": "current"
    },
    {
      "availability": {
        "reason": null,
        "state": "available"
      },
      "draft_universe": "picks",
      "kind": "country",
      "limit": {
        "id": "current_members",
        "text": "Today's members only. Stocks that left or were delisted are missing."
      },
      "max_assets": 100,
      "membership": "current"
    },
    {
      "availability": {
        "reason": "Every stock at once needs higher run limits, dated membership and a ranking job.",
        "state": "needs_decision"
      },
      "draft_universe": "picks",
      "kind": "platform",
      "limit": {
        "id": "current_members",
        "text": "Today's members only. Stocks that left or were delisted are missing."
      },
      "max_assets": 100,
      "membership": "current"
    }
  ],
  "version": 1,
  "viewer": {
    "plan": "internal"
  },
  "vocabulary": {
    "availability": [
      "available",
      "not_yet",
      "needs_data",
      "needs_decision",
      "locked_plan"
    ]
  }
}
