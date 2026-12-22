/*
 * finance-backend BE-40 (ENG-353): the capabilities `features.catalogue` and
 * `features.catalogue_sources` exactly as `build()` serves them with `FEATURE_CATALOGUE_ENABLED`
 * on (151 active definitions, each with its `source` and `in_runs`). Copied byte for byte from the
 * backend unit's real output; the frontoffice fixture swaps it into the v1 payload when the preview
 * state says `catalogue=on`, so the same parser reads it. Off (the fixture default) the payload has
 * `catalogue: null` and no `catalogue_sources`, the backend's shape with the flag off. The served
 * export (`capabilities-v1.ts`) carries the same two fields since the flag went on (a test pins it).
 */

export const BE40_CATALOGUE = [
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
] as const

export const BE40_CATALOGUE_SOURCES = [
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
] as const
