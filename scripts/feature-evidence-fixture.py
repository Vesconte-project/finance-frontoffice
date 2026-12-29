"""Writes the Feature Lab fixtures the engine itself writes: lib/model-lab/fixtures/feature-evidence.ts (a feature
evidence artifact, job "evidence", the default) and lib/model-lab/fixtures/feature-map.ts (the label-free map, job "map").

Run with finance-ml-lab importable (its dependencies installed, PYTHONPATH at a finance-ml-lab checkout):

    PYTHONPATH=<finance-ml-lab> python scripts/feature-evidence-fixture.py <finance-ml-lab commit> > lib/model-lab/fixtures/feature-evidence.ts
    PYTHONPATH=<finance-ml-lab> python scripts/feature-evidence-fixture.py <finance-ml-lab commit> map > lib/model-lab/fixtures/feature-map.ts

Both read the same synthetic panel (seed 583) and lens, with the platform's family rows and its column for the size of
a stock; every number is made up: the fixtures show the shape the platform serves.
"""
import json
import sys

import numpy as np
import pandas as pd
from ml_lab.research.feature_evidence import (PanelColumns, load_preset, resolve_lens,
                                              run_feature_evidence_with_daily_series, run_feature_map)

TARGET = "forward_total_return"
# The stocks of a date in the order of their traded value: the column of the liquidity cut, and an input too.
RANK = "cs_rank_traded_value_20"
COLUMNS = PanelColumns(traded_value=RANK)
# The inputs of a new run, by family (finance-backend `model_lab_compiler`, table version 2).
FAMILIES = [
    {"family": "Momentum", "features": ["ret_5d", "ret_10d", "ret_20d", "dist_sma_200", "slope_sma_200_20_pct", "rsi_14"]},
    {"family": "Volatility", "features": ["rolling_vol_20", "rolling_vol_60", "atr_norm_14", "bb_width_20_2"]},
    {"family": "Liquidity", "features": ["relative_volume_20", RANK]},
]

rng = np.random.default_rng(583)
n_dates, n_stocks = 900, 60
market = rng.normal(0.0, 0.01, n_dates)
beta = rng.uniform(0.5, 1.5, n_stocks)
signal = rng.normal(size=(n_dates, n_stocks))
log_ret = market[:, None] * beta + rng.normal(0.0, 0.02, (n_dates, n_stocks))
log_ret[1:] += 0.002 * signal[:-1]
close = 50.0 * np.exp(np.cumsum(log_ret, axis=0))
volume = rng.lognormal(12.0, 0.3, (n_dates, n_stocks)) * rng.lognormal(0.0, 1.0, n_stocks)
dates = pd.bdate_range("2016-01-04", periods=n_dates)
frame = pd.DataFrame({
    "date": np.repeat(dates, n_stocks),
    "entity": np.tile([f"S{i:03d}" for i in range(n_stocks)], n_dates),
    "close": close.ravel(), "volume": volume.ravel(),
})
c = pd.DataFrame(close)
r = c.pct_change()
frame["ret_10d"] = (c / c.shift(10) - 1).to_numpy().ravel()
frame["ret_20d"] = (c / c.shift(20) - 1).to_numpy().ravel()
frame["rolling_vol_20"] = r.rolling(20).std().to_numpy().ravel()
frame["rolling_vol_60"] = r.rolling(60).std().to_numpy().ravel()
frame["relative_volume_20"] = (pd.DataFrame(volume) / pd.DataFrame(volume).rolling(20).mean()).to_numpy().ravel()
frame["rsi_14"] = signal.ravel()
frame[RANK] = pd.DataFrame(close * volume).rolling(20).mean().rank(axis=1, pct=True).to_numpy().ravel()
vix = 18 + np.cumsum(rng.normal(0, 0.5, n_dates)).clip(-8, 30)
frame["vix"] = np.repeat(vix, n_stocks)
# The market entity (SPY) for the market-removed target and the 12-month condition.
spy = pd.DataFrame({"date": dates, "entity": "SPY", "close": 100 * np.exp(np.cumsum(market)), "volume": 1e8})
frame = pd.concat([frame, spy], ignore_index=True).sort_values(["date", "entity"], ignore_index=True)

overrides = {
    "target": TARGET,
    "dark_window_months": 6,
    "groups": {"families": FAMILIES},
    "horizons": [5, 21],
    "horizon_curve": {"steps": 6, "windows": [{"first": 1, "last": 5}, {"first": 6, "last": 6}]},
    "pipeline_check": {"count": 2},
    "reference_model": {"models": [{"model": "ridge", "penalty": 1.0}], "first_window_periods": 6, "refit_every_periods": 6, "min_test_periods": 4},
}
lens = resolve_lens(load_preset(), overrides)
features = ["ret_10d", "ret_20d", "rolling_vol_20", "relative_volume_20", "rsi_14", RANK, "vix"]
commit = sys.argv[1]
job = sys.argv[2] if len(sys.argv) > 2 else "evidence"
if job == "map":
    # The publication declares its label columns and the map never reads them as inputs: one declared label column,
    # the 21-session forward return, so `feature_selection` shows an explicit list beside a declared label.
    labelled = frame.assign(fwd_ret_21d=frame.groupby("entity")["close"].transform(lambda s: s.shift(-21) / s - 1))
    artifact = run_feature_map(labelled, lens=lens, dataset_id="sha256:" + "0" * 64, feature_columns=features,
                               label_columns=["fwd_ret_21d"], columns=COLUMNS)
    print(f"""/*
 * The label-free map as the engine writes it: finance-ml-lab main {commit}, `run_feature_map`, schema
 * `{artifact["schema"]}` {artifact["schema_version"]} (kind "{artifact["kind"]}"), on the synthetic panel of the evidence
 * fixture (seed 583: 60 stocks, 900 sessions, a market entity SPY, the same seven inputs and lens) with one declared label
 * column, `fwd_ret_21d`, that the map never reads. Not edited by hand: `scripts/feature-evidence-fixture.py` writes it.
 * Every number is made up: it shows the shape the platform serves, never what the real data holds.
 */

export const FEATURE_MAP_SYNTHETIC: unknown = {json.dumps(artifact, separators=(",", ":"))}""")
    sys.exit(0)
if job != "evidence":
    sys.exit(f"unknown job {job!r}: evidence or map")
artifact, _daily = run_feature_evidence_with_daily_series(frame, lens=lens, dataset_id="sha256:" + "0" * 64,
                                                          feature_columns=features, columns=COLUMNS)
print(f"""/*
 * A feature evidence artifact as the engine writes it: finance-ml-lab main {commit},
 * `run_feature_evidence_with_daily_series`, schema `{artifact["schema"]}` {artifact["schema_version"]}, run on a synthetic
 * panel (seed 583: 60 stocks, 900 sessions, a market entity SPY, six cross-sectional inputs named
 * after catalogue features plus the VIX level as a market series; dark window 6 months, horizons 5 and 21,
 * the ridge reference model only). Not edited by hand: `scripts/feature-evidence-fixture.py` writes it.
 * Every number is made up: it shows the shape the platform serves, never what the real data holds.
 */

export const FEATURE_EVIDENCE_SYNTHETIC: unknown = {json.dumps(artifact, separators=(",", ":"))}""")
