"""Simulated Model Lab runs put through the real placebo engine (finance-ml-lab, branch
wt/guard-horizon, read-only via PYTHONPATH). One call = one thorough single-variant run.

World: daily log returns of N entities with a shared market factor and stochastic volatility.
The model reads the Lab's own technical inputs, computed from the simulated closes and volumes
with a one-session lag (the row at t holds data through close t, the label starts at t+1), plus
entity one-hot columns (the template's `entity_identity: one_hot`).
Label: `binary_forward_return` over h sessions (1 if the h-session log return is above 0).
Honest profiles put a small predictable drift in the returns, driven by what one of those inputs
measures; leak profiles add or shift inputs so that they read the future.
"""
from __future__ import annotations

import os
import sys
import warnings
from datetime import date, timedelta

import numpy as np
import pandas as pd

sys.path.insert(0, os.environ.get("ML_LAB_PATH", "/home/user/wt/guard-horizon"))
warnings.filterwarnings("ignore")

from ml_lab.config import ModelConfig, SplitConfig, load_experiment_config  # noqa: E402
from ml_lab.config import PurgeConfig  # noqa: E402
from ml_lab.research.placebo_suite import run_placebo_suite  # noqa: E402
from ml_lab.splits.walk_forward import generate_walk_forward_folds  # noqa: E402
from ml_lab.training.fitting import fit_for_date_window  # noqa: E402
from ml_lab.training.types import PreparedDataset  # noqa: E402

CONFIG = os.path.join(os.environ.get("ML_LAB_PATH", "/home/user/wt/guard-horizon"),
                      "configs/adapters/finance/candidates/binary_hysteresis_candidate_v1_ml.yml")
BURN = 320            # sessions before the first row (SMA 200, slope, vol 60 warm up)
SIGMA = 0.02          # daily idiosyncratic volatility
BETA_M = 0.01         # daily market-factor volatility
FEATURES = ["daily_return", "ret_5d", "ret_10d", "ret_20d", "dist_sma_200", "rsi_14",
            "rolling_vol_20", "rolling_vol_60", "relative_volume_20"]
HONEST = ("none", "reversal_1d", "reversal_5d", "momentum_20d", "trend_200d", "volatility",
          "liquidity", "slow_state", "entity_drift")


def _ar(rng, n, phi, shape):
    x = np.zeros((n,) + shape)
    x[0] = rng.normal(size=shape)
    s = np.sqrt(1 - phi * phi)
    for t in range(1, n):
        x[t] = phi * x[t - 1] + s * rng.normal(size=shape)
    return x


def world(profile: str, *, h: int, n_entities: int, sessions: int, rho: float, seed: int,
          leak: str = "none", leak_noise: float = 1.5):
    """(ready frame, feature columns). `rho`: the driver's daily information coefficient."""
    rng = np.random.default_rng(seed)
    T = BURN + sessions + h + 2
    N = n_entities
    market = BETA_M * rng.normal(size=T)
    vol_state = _ar(rng, T, 0.98, (N,))                    # log-volatility state, half-life 34 sessions
    sigma = SIGMA * np.exp(0.4 * vol_state - 0.08)
    liq_state = _ar(rng, T, 0.80, (N,))                    # volume shock, half-life 3 sessions
    slow = _ar(rng, T, 0.995, (N,))                        # a slow state, half-life 138 sessions
    entity_mu = rng.normal(size=N)
    eps = rng.normal(size=(T, N))
    r = np.zeros((T, N))
    logp = np.zeros((T, N))
    csum = np.zeros((T + 1, N))
    for t in range(T):
        if t == 0:
            drive = np.zeros(N)
        elif profile == "reversal_1d":
            drive = -(r[t - 1] - market[t - 1]) / SIGMA
        elif profile == "reversal_5d":
            drive = -(csum[t] - csum[max(t - 5, 0)]) / (SIGMA * np.sqrt(5) * 1.12)
        elif profile == "momentum_20d":
            drive = (csum[t] - csum[max(t - 20, 0)]) / (SIGMA * np.sqrt(20) * 1.12)
        elif profile == "trend_200d":
            lo = max(t - 200, 0)
            drive = (logp[t - 1] - logp[lo:t].mean(axis=0)) / (SIGMA * 8.16 * 1.12)
        elif profile == "volatility":
            drive = -vol_state[t - 1]
        elif profile == "liquidity":
            drive = liq_state[t - 1]
        elif profile == "slow_state":
            drive = slow[t - 1]
        elif profile == "entity_drift":
            drive = entity_mu
        else:
            drive = np.zeros(N)
        r[t] = market[t] + rho * SIGMA * np.clip(drive, -4, 4) + sigma[t] * eps[t]
        csum[t + 1] = csum[t] + r[t]
        logp[t] = csum[t + 1]
    volume = np.exp(0.6 * liq_state + 0.3 * np.abs(eps) + 0.2 * _ar(rng, T, 0.99, (N,)))

    R = pd.DataFrame(r)
    P = pd.DataFrame(logp)
    feats = {
        "daily_return": np.expm1(R),
        "ret_5d": np.expm1(R.rolling(5).sum()),
        "ret_10d": np.expm1(R.rolling(10).sum()),
        "ret_20d": np.expm1(R.rolling(20).sum()),
        "dist_sma_200": np.exp(P) / np.exp(P).rolling(200).mean() - 1,
        "rolling_vol_20": R.rolling(20).std() * np.sqrt(252),
        "rolling_vol_60": R.rolling(60).std() * np.sqrt(252),
        "relative_volume_20": pd.DataFrame(volume) / pd.DataFrame(volume).rolling(20).mean(),
    }
    gain = R.clip(lower=0).ewm(alpha=1 / 14, adjust=False).mean()
    loss = (-R.clip(upper=0)).ewm(alpha=1 / 14, adjust=False).mean()
    feats["rsi_14"] = 100 - 100 / (1 + gain / loss)
    extra: list[str] = []
    if profile == "slow_state":
        feats["slow_state"] = pd.DataFrame(slow)
        extra.append("slow_state")
    fwd = R.rolling(h).sum().shift(-h)                      # log return over t+1 .. t+h
    if leak == "off_by_one":                                # every price input read one session early
        for name in list(feats):
            feats[name] = feats[name].shift(-1)
    elif leak == "full":                                    # a column that is the label plus noise
        z = (fwd - np.nanmean(fwd.to_numpy())) / np.nanstd(fwd.to_numpy())
        feats["leak"] = z + leak_noise * pd.DataFrame(rng.normal(size=(T, N)))
        extra.append("leak")
    elif leak == "long":                                    # reads 2h sessions ahead: longer than the delay
        fwd2 = R.rolling(2 * h).sum().shift(-2 * h)
        z = (fwd2 - np.nanmean(fwd2.to_numpy())) / np.nanstd(fwd2.to_numpy())
        feats["leak"] = z + leak_noise * pd.DataFrame(rng.normal(size=(T, N)))
        extra.append("leak")
    dates = pd.bdate_range("2012-01-02", periods=T)
    columns = FEATURES + extra
    frames = []
    for e in range(N):
        frame = pd.DataFrame({name: feats[name][e].to_numpy() for name in columns})
        frame.insert(0, "timestamp", dates)
        frame.insert(0, "entity_id", f"E{e:03d}")
        frame["label_value"] = fwd[e].to_numpy()
        for k in range(N if N > 1 else 0):
            frame[f"entity_{k:03d}"] = float(k == e)
        frames.append(frame.iloc[BURN:])
    ready = pd.concat(frames, ignore_index=True).dropna().reset_index(drop=True)
    ready["label"] = (ready["label_value"] > 0).astype(int)
    identity = [f"entity_{k:03d}" for k in range(N if N > 1 else 0)]
    return ready, columns + identity


def run(profile: str, *, h: int, n_entities: int, years: float, rho: float, seed: int, leak: str = "none",
        leak_noise: float = 1.5, model: str = "logistic_regression", train_days: int = 504, test_days: int = 63,
        embargo: int = 5, parameters: dict | None = None) -> dict:
    """One thorough run: walk-forward as the compiler writes it, then the placebo suite."""
    calendar_days = int(round(365 * years))
    sessions = int(calendar_days * 252 / 365) + 5
    ready, columns = world(profile, h=h, n_entities=n_entities, sessions=sessions, rho=rho, seed=seed, leak=leak,
                           leak_noise=leak_noise)
    start = ready["timestamp"].min().date()
    end = start + timedelta(days=calendar_days)
    ready = ready.loc[ready["timestamp"].dt.date <= end].reset_index(drop=True)
    prepared = PreparedDataset(timed=ready, ready=ready, final_feature_columns=columns,
                               base_diagnostics={"label_horizon_days": h}, objective="binary_classification",
                               class_order=["negative", "positive"], sample_weight_column=None,
                               label_type="binary_forward_return")
    cfg = load_experiment_config(CONFIG)
    cfg.split = SplitConfig(type="walk_forward", start_date=start, end_date=end, train_window_days=train_days,
                            test_window_days=test_days, step_days=test_days,
                            purge=PurgeConfig(enabled=embargo > 0, embargo_pct=embargo / max(1, calendar_days)))
    if model == "xgboost_classifier":
        cfg.model = ModelConfig(type=model, params={"n_estimators": 300, "random_state": 42})
    else:
        cfg.model = ModelConfig(type=model, c=1.0, max_iter=1000)
    cfg.random_seed = 42
    folds = generate_walk_forward_folds(cfg.split)
    panels = []
    for fold in folds:
        try:
            fit = fit_for_date_window(prepared, fold.train_start, fold.train_end, fold.test_start, fold.test_end,
                                      model_type=cfg.model.type, model_alpha=cfg.model.alpha, model_c=cfg.model.c,
                                      model_max_iter=cfg.model.max_iter, model_params=cfg.resolved_model_params(),
                                      preprocessing_config=cfg.preprocessing,
                                      calibration_config=cfg.model.calibration, purge_config=cfg.split.purge)
        except Exception:
            continue
        test = fit.test_df.reset_index(drop=True)
        panels.append(pd.DataFrame({"entity_id": test["entity_id"], "timestamp": test["timestamp"],
                                    "target_class": test["label"], "target_value": test["label_value"],
                                    "split": "walk_forward_test",
                                    "prediction_value": fit.test_predictions["prediction_value"].to_numpy()}))
    params = {"n_permutations": 200, "placebo_permutations": 100, "max_refits": 4, "max_rows": 300000,
              **(parameters or {})}
    report = run_placebo_suite(cfg=cfg, prepared=prepared, prediction_panels=panels, parameters=params, folds=folds)
    out = {"profile": profile, "leak": leak, "leak_noise": leak_noise if leak != "none" else None, "h": h,
           "n_entities": n_entities, "years": years, "rho": rho, "seed": seed, "model": model,
           "folds": len(panels), "block": report["effective_block_size"]}
    for row in report["table"]:
        key = row["test"]
        if key == "input_delay":
            key = "delay_h" if row["shift_days"] == h else f"delay_{row['shift_days']}"
            if h == 1:
                key = "delay_h"
        for field in ("observed", "baseline", "p_value", "null_mean", "null_std", "n_rows", "n_draws", "caught",
                      "status", "reason"):
            out[f"{key}.{field}"] = row[field]
    out["date_blocks"] = (report["parameters"]["null_panels"].get("permutation") or {}).get("date_blocks")
    return out


if __name__ == "__main__":
    import json
    import time

    t0 = time.time()
    res = run(sys.argv[1], h=int(sys.argv[2]), n_entities=int(sys.argv[3]), years=float(sys.argv[4]),
              rho=float(sys.argv[5]), seed=1, leak=sys.argv[6] if len(sys.argv) > 6 else "none",
              model=sys.argv[7] if len(sys.argv) > 7 else "logistic_regression")
    print(json.dumps({k: v for k, v in res.items() if v is not None}, indent=0, default=str))
    print("seconds", round(time.time() - t0, 1))
