/**
 * finance-backend `docs/model-lab-capabilities.v1.json` at commit c201cd1f (`start` and the reasons of a refused link), copied as served:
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
        "description": "Slope of SMA 200 over 20 sessions as a share of SMA 200: slope_sma_200_20 / sma_200 of the same day. Unit: ratio per session (0.001 is 0.1% of the average per session). Calculated when the matrix is exported, not stored. Null when either column is null.",
        "group": "Momentum",
        "id": "slope_sma_200_20_pct",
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
        "description": "Percentile rank, across the research population of the day, of the mean raw close x volume of the last 20 stored sessions (at least 10 usable), in US dollars at the newest rate dated at or before the day minus 10 business days. Unit: percentile, above 0 and up to 1; 1 is the most traded. Null outside the population, with too few usable sessions, or without a currency or rate. A rate its provider revises changes the ranks when the day is next ranked.",
        "group": "Liquidity",
        "id": "cs_rank_traded_value_20",
        "in_runs": true,
        "lookback_days": 20,
        "minimum_lag_days": 1,
        "source": "cross_sectional",
        "table": "feature_store.cross_sectional_features_daily"
      },
      {
        "asof_timing": "close_t",
        "availability": {
          "reason": "Runs pool stocks, and this measure is a share count, so it is not comparable across them.",
          "state": "not_yet"
        },
        "description": "20-day average daily volume with half-window warmup availability, matching the original Finance builder.",
        "group": "outside",
        "id": "adv_20",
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
        "description": "Change of the core CPI since the same month one year before, as a fraction (0.03 is 3%). Null when the series is unavailable or the figure of that month was never published.",
        "group": "outside",
        "id": "corecpi_yoy",
        "in_runs": false,
        "lookback_days": 262,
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
        "description": "Change of the headline CPI since the month three months before, at a yearly rate, as a fraction. Null when the series is unavailable or the figure of that month was never published.",
        "group": "outside",
        "id": "cpi_3m_annualized",
        "in_runs": false,
        "lookback_days": 66,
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
        "description": "Change of the headline CPI since the same month one year before, as a fraction (0.03 is 3%). Null when the series is unavailable or the figure of that month was never published.",
        "group": "outside",
        "id": "cpi_yoy",
        "in_runs": false,
        "lookback_days": 262,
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
        "description": "Change of initial jobless claims since the same week one year before, as a fraction. Null when the series is unavailable or the figure of that week was never shown.",
        "group": "outside",
        "id": "icsa_yoy",
        "in_runs": false,
        "lookback_days": 262,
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
        "description": "10-year Treasury yield minus year-over-year CPI inflation, in percentage points.",
        "group": "outside",
        "id": "realrate_10y_minus_cpi",
        "in_runs": false,
        "lookback_days": 262,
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
        "asof_timing": "close_t",
        "availability": {
          "reason": "Runs pool stocks, and this measure is in price units, so it is not comparable across them.",
          "state": "not_yet"
        },
        "description": "20-day rolling linear-regression slope of SMA 200, as it is stored. Unit: price per session, in the currency of the listing; slope_sma_200_20_pct is the same slope as a share of SMA 200.",
        "group": "outside",
        "id": "slope_sma_200_20",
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
        "definitions": 46,
        "id": "technical",
        "in_runs": 13
      },
      {
        "definitions": 11,
        "id": "cross_sectional",
        "in_runs": 1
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
      },
      {
        "definitions": 2,
        "id": "entity_attribute",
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
          "slope_sma_200_20_pct",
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
          "cs_rank_traded_value_20"
        ],
        "id": "Liquidity",
        "table": null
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
      "slope_sma_200_20_pct",
      "rsi_14",
      "rolling_vol_20",
      "rolling_vol_60",
      "atr_norm_14",
      "bb_width_20_2",
      "relative_volume_20",
      "cs_rank_traded_value_20"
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
        "context.comparisons",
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
        "context.comparisons",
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
        "context.comparisons",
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
      "name": "Predict the return",
      "question": "What return will it make?",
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
        "reason": "Its run, its checks and its report are not built yet.",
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
        "reason": "Its run, its checks and its report are not built yet.",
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
        "reason": "Its run, its checks and its report are not built yet. Holding only the top stocks is already a setting of the other jobs.",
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
        "reason": "Built, but not open yet.",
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
        "reason": "It will test our scores as one signal, once they are in the research data with their dates.",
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
        "reason": "It will be a ready-made setup of Gain before loss. It is not built yet.",
        "state": "not_yet"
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
        "reason": "The research data does not have the companies' accounts with their dates yet.",
        "state": "needs_data"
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
        "wins_losses"
      ],
      "id": "outcome.wins_losses",
      "plan": null,
      "surface": "variant"
    },
    {
      "availability": {
        "reason": null,
        "state": "available"
      },
      "fields": [
        "time_to_outcome"
      ],
      "id": "outcome.time_to_outcome",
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
        "run",
        "lines",
        "official"
      ],
      "id": "context.comparisons",
      "plan": null,
      "surface": "view"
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
        "reason": "Built, but not open yet.",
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
                "reason": "Long and short is built, but not open yet.",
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
  "start": {
    "diagnostics": {
      "decay": true,
      "lookahead": true,
      "robust": true,
      "scout": false
    },
    "families": [
      "Momentum",
      "Volatility",
      "Liquidity"
    ],
    "hyper": {
      "catalogue": 1,
      "preset": "prudent",
      "values": {}
    },
    "rigor": "standard",
    "values": {
      "alpha": [
        1
      ],
      "bench": [
        "market"
      ],
      "calib": [
        "none"
      ],
      "cash": [
        "scale"
      ],
      "conf": [
        55
      ],
      "cool": [
        0
      ],
      "cost": [
        5
      ],
      "decay": [
        "ignore"
      ],
      "direction": [
        "long_only"
      ],
      "embargo": [
        5
      ],
      "exec": [
        "next_close"
      ],
      "exitgap": [
        50
      ],
      "gain": [
        5
      ],
      "history": [
        3
      ],
      "horizon": [
        10
      ],
      "label": [
        "outperform"
      ],
      "lag": [
        1
      ],
      "loss": [
        3
      ],
      "margin": [
        0
      ],
      "maxexp": [
        100
      ],
      "minhold": [
        0
      ],
      "model": [
        "gbm"
      ],
      "pmode": [
        "target"
      ],
      "portfolio": [
        "every_signal"
      ],
      "regime": [
        "any"
      ],
      "sizing": [
        "constant"
      ],
      "slip": [
        2
      ],
      "smooth": [
        5
      ],
      "test": [
        63
      ],
      "topn": [
        5
      ],
      "train": [
        504
      ],
      "trees": [
        300
      ],
      "window": [
        "rolling"
      ]
    }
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
    ],
    "reasons": {
      "audit": [
        "audit_not_available",
        "engine_error",
        "label_not_shiftable",
        "label_rebuilt_by_fitter",
        "metric_undefined",
        "no_fold_fitted",
        "no_prediction_rows",
        "not_walk_forward",
        "over_compute_budget",
        "refit_limit",
        "too_few_rows"
      ],
      "dropped": [
        "market_cap_unknown",
        "market_unknown",
        "not_a_company",
        "not_in_dataset",
        "other_market",
        "over_cap",
        "over_cap_by_total_assets",
        "thin_history",
        "total_assets_unknown",
        "unclassified"
      ],
      "missing": [
        "admin_required",
        "artifact_store_not_bound",
        "audit_counts_incomplete",
        "audit_counts_not_recorded",
        "audits_not_validated",
        "availability_not_exported",
        "backoffice_decision_not_built",
        "backtest_not_rerun_per_seed",
        "base_variant_failed",
        "benchmark_completeness_unknown",
        "benchmark_daily_returns_invalid",
        "benchmark_day_count_unverified",
        "benchmark_days_missing",
        "benchmark_incomplete",
        "benchmark_is_cash",
        "benchmark_is_hypothesis",
        "benchmark_series_invalid",
        "benchmark_series_unavailable",
        "beyond_grid",
        "bundle_not_published",
        "bundle_read_deadline",
        "bundle_unavailable",
        "bundle_unreadable",
        "bundle_v1",
        "calendar_not_versioned",
        "chance_line_not_served",
        "changed_while_read",
        "check_policy_invalid",
        "check_policy_unreadable",
        "check_policy_version_unknown",
        "choice_not_recorded",
        "comparability_not_recorded",
        "completed_trial_count_unknown",
        "constant_return",
        "constant_signal",
        "cost_assumptions_not_recorded",
        "counts_inconsistent",
        "coverage_mismatch",
        "currency_choice_needed",
        "currency_unknown",
        "cutoff_not_recorded",
        "daily_cost_reconciliation_not_exported",
        "daily_costs_unavailable",
        "daily_gross_unavailable",
        "daily_inference_not_available",
        "daily_returns_invalid",
        "daily_returns_unavailable",
        "daily_series_incomplete",
        "daily_series_invalid",
        "daily_series_not_exported",
        "daily_series_not_recorded",
        "data_end",
        "dataset_bars_unreadable",
        "dataset_not_published",
        "dataset_unreadable",
        "dates_invalid",
        "dates_repeat",
        "days_not_recorded",
        "days_or_horizon_not_recorded",
        "deflated_sharpe_variance_undefined",
        "distinct_dates_not_exported",
        "draft_blocked",
        "durable_record_missing",
        "durable_result_not_recorded",
        "engine_default_not_recorded",
        "entities_not_recorded",
        "entity_not_in_run",
        "equity_not_positive",
        "excess_negative_at_zero_cost",
        "exchange_sessions_unavailable",
        "export_invalid",
        "family_ingredients_not_recorded",
        "feature_lag_not_recorded",
        "first_day_not_recorded",
        "folds_not_served",
        "fx_rates_unavailable",
        "gross_series_invalid",
        "group_not_found",
        "guard_does_not_hold",
        "guard_not_evaluated",
        "guards_incomplete",
        "historical_outcome_not_recorded",
        "hold_out_cut",
        "holdout_not_kept",
        "horizon_not_whole_days",
        "hurdle_rose_with_trials",
        "importance_all_zero",
        "importance_negative",
        "importance_sources_differ",
        "importance_unsigned",
        "in_sample_not_recorded",
        "insufficient_observations",
        "internal_budget_not_configured",
        "internal_plan_required",
        "internal_research_permission_required",
        "intervals_not_built",
        "intervals_not_served",
        "job_not_built",
        "job_purged",
        "label_horizon_not_recorded",
        "label_horizon_unknown",
        "labels_not_matured",
        "long_short_not_comparable",
        "map_not_served",
        "measure_not_named",
        "missing_feature_label_or_lag",
        "model_has_no_seed",
        "model_seed_has_no_effect",
        "needs_history",
        "net_series_invalid",
        "no_active_model",
        "no_active_positions",
        "no_activity",
        "no_assets",
        "no_assumed_cost",
        "no_benchmark",
        "no_completed_test",
        "no_eligible_oos_sessions",
        "no_event_inputs",
        "no_folds",
        "no_importance",
        "no_interval",
        "no_kept_variant",
        "no_market_context",
        "no_model_audit",
        "no_model_trained",
        "no_model_trained_no_positions_simulated",
        "no_observations",
        "no_positions_simulated",
        "no_price_shard",
        "no_rate",
        "no_research_permission",
        "no_rows",
        "no_runs",
        "no_shared_dates",
        "no_skill_to_retain",
        "no_symbol_summary",
        "no_turnover",
        "nonfinite_estimate",
        "not_a_training_failure",
        "not_applied",
        "not_binary",
        "not_built",
        "not_comparable",
        "not_compiled",
        "not_completed",
        "not_described",
        "not_enough_history",
        "not_exported",
        "not_finished",
        "not_for_this_draft",
        "not_in_a_completed_test_window",
        "not_in_dataset",
        "not_in_durable_record",
        "not_in_run",
        "not_in_sealed_numbers",
        "not_judged_on_hold_out",
        "not_opened",
        "not_produced",
        "not_put_forward",
        "not_read_in_list",
        "not_recorded",
        "not_reported",
        "not_requested",
        "not_stated",
        "not_this_job",
        "nothing_kept",
        "null_degenerate",
        "one_class",
        "one_class_in_fold",
        "one_distinct_result",
        "one_trial_null",
        "oof_predictions_not_exported",
        "opened_once",
        "other_run_expired",
        "outcomes_not_exported",
        "period_boundaries_not_recorded",
        "period_schedule_not_recorded",
        "picked_after_results",
        "policy_rate_has_a_gap",
        "policy_rate_not_held",
        "policy_rate_not_known_yet",
        "policy_rate_starts_after_run",
        "policy_rate_unavailable",
        "predictions_busy",
        "prices_do_not_match",
        "prices_end_before_run",
        "prices_have_a_gap",
        "prices_start_after_run",
        "pro_plan_required",
        "probabilities_not_reported",
        "read_budget_exhausted",
        "resamples_degenerate",
        "research_data_unavailable",
        "research_plan_required",
        "results_expired",
        "results_not_configured",
        "results_temporarily_unavailable",
        "results_unreadable",
        "return_days_not_recorded",
        "rigor_not_recorded",
        "run_not_completed",
        "sealed_numbers_missing",
        "seed_variance_off",
        "series_invalid",
        "served_by_run_route",
        "several_benchmarks_compared",
        "several_model_roles",
        "signal_execution_invalid",
        "signal_execution_timestamps_not_exported",
        "simulation_failed",
        "single_variant",
        "snapshot_hash_not_recorded",
        "storage_unavailable",
        "stored_config_unreadable",
        "stored_results_invalid",
        "submit_to_live_not_built",
        "symbol_not_in_run",
        "symbol_summary_invalid",
        "test_calls_not_served",
        "test_expired",
        "test_is_a_set",
        "test_purged",
        "test_window_past_run_end",
        "time_budget",
        "timestamps_not_exported",
        "too_few_days",
        "too_few_folds",
        "too_few_seeds",
        "too_few_trading_days",
        "too_few_trading_days_for_blocks",
        "too_few_windows",
        "trading_day_limit_exceeded",
        "trading_days_not_recorded",
        "trial_index_not_recorded",
        "trial_sharpe_variance_unavailable",
        "undefined_bootstrap_resamples",
        "undefined_no_volatility",
        "usage_policy_unavailable",
        "variant_dates_differ",
        "variant_failed",
        "variants_use_different_benchmarks_or_periods",
        "variants_use_different_periods"
      ],
      "refused_again": [
        "draft_not_resubmittable"
      ],
      "refused_deletion": [
        "erasing",
        "parent_deleted",
        "read_only_role",
        "run_active",
        "run_model_proposed",
        "thesis_model_proposed",
        "thesis_run_active"
      ],
      "refused_hold_out": [
        "holdout_not_kept",
        "holdout_results_missing",
        "holdout_running",
        "internal_plan_required",
        "price_not_confirmed",
        "read_only_role",
        "results_expired",
        "run_not_completed",
        "run_not_repeatable",
        "variant_not_kept"
      ],
      "refused_keep": [
        "guard_does_not_hold",
        "guard_not_evaluated",
        "guards_incomplete",
        "internal_plan_required",
        "read_only_role",
        "results_expired",
        "run_not_completed"
      ],
      "refused_link": [
        "link_damaged",
        "link_out_of_date",
        "too_many_tests",
        "unknown_symbol"
      ],
      "refused_proposal": [
        "check_policy_unreadable",
        "consent_text_outdated",
        "durable_record_missing",
        "holdout_claim_not_judged",
        "holdout_not_kept",
        "holdout_not_opened",
        "holdout_results_missing",
        "not_proposed",
        "proposal_withdrawn",
        "read_only_role"
      ],
      "refused_run": [
        "draft_blocked",
        "draft_invalid",
        "duplicate_variants",
        "internal_cap_exhausted",
        "internal_research_permission_required",
        "quota_exhausted",
        "research_plan_required",
        "run_exceeds_storage",
        "storage_held_by_runs",
        "storage_quota_exhausted",
        "too_many_variants"
      ],
      "refused_view": [
        "benchmark_is_hypothesis",
        "unsupported_idle_rate"
      ],
      "stopped": [
        "another_manifest",
        "another_name",
        "backtest_failed",
        "broken_block",
        "broken_header",
        "cancelled",
        "dataset_download_failed",
        "dataset_verification_failed",
        "disk_floor",
        "evidence_memory_limit",
        "evidence_prices_unmatched",
        "evidence_time_limit",
        "features_failed",
        "file_of_no_publication",
        "internal_error",
        "look_ahead_check_failed",
        "machine_ran_out",
        "model_fit_failed",
        "no_learning_days",
        "no_outcomes_yet",
        "no_periods_planned",
        "no_test_days",
        "no_usable_inputs",
        "not_complete",
        "not_enough_time",
        "not_recorded",
        "not_your_forecast",
        "other_error",
        "outcome_missing_in_learning",
        "outcome_seen_once",
        "periods_differ",
        "policy_rejected",
        "question_memory_limit",
        "question_refused",
        "question_time_limit",
        "request_refused",
        "results_invalid",
        "scratch_unavailable",
        "settings_search_failed",
        "step_after_learning_failed",
        "strategy_failed",
        "timeout",
        "training_failed",
        "unknown",
        "unknown_definition"
      ]
    }
  }
}
