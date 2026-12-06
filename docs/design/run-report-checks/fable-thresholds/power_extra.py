"""Power of the shuffled-label test on two label leaks, with a model that can memorise (k nearest
neighbours, a Lab model): (a) the label purge off at h = 10 (what the compiler writes at embargo 0
without a `hyper` block); (b) a gross split error, the fit reading the test rows (positive control).
The fitter is passed to the engine's public `fitter` argument; the engine is not modified."""
import json, sys, warnings
from datetime import timedelta
import numpy as np, pandas as pd
import harness
from harness import *  # noqa
warnings.filterwarnings("ignore")

def run(kind, seed, h=10, model="knn_classifier"):
    calendar_days = 1095; sessions = int(calendar_days * 252 / 365) + 5
    ready, columns = harness.world("none", h=h, n_entities=5, sessions=sessions, rho=0.0, seed=seed)
    start = ready["timestamp"].min().date(); end = start + timedelta(days=calendar_days)
    ready = ready.loc[ready["timestamp"].dt.date <= end].reset_index(drop=True)
    prepared = PreparedDataset(timed=ready, ready=ready, final_feature_columns=columns,
                               base_diagnostics={"label_horizon_days": h}, objective="binary_classification",
                               class_order=["negative", "positive"], sample_weight_column=None, label_type="binary_forward_return")
    cfg = load_experiment_config(harness.CONFIG)
    purge_on = kind == "purge_on"
    cfg.split = SplitConfig(type="walk_forward", start_date=start, end_date=end, train_window_days=504, test_window_days=63,
                            step_days=63, purge=PurgeConfig(enabled=purge_on, embargo_pct=5 / calendar_days if purge_on else 0.0))
    cfg.model = ModelConfig(type=model, c=1.0, max_iter=1000) if model != "xgboost_classifier" else ModelConfig(type=model, params={"n_estimators": 300, "random_state": 42})
    cfg.random_seed = 42
    folds = generate_walk_forward_folds(cfg.split)
    def fitter(prepared, train_start, train_end, test_start, test_end, **kw):
        if kind == "train_reads_test":      # the fit window runs to the end of the test window
            import ml_lab.training.fitting as F
            original = F.split_by_date
            def leaky(frame, date_column, train_start, train_end, test_start, test_end):
                tr, te = original(frame, date_column=date_column, train_start=train_start, train_end=test_end, test_start=test_start, test_end=test_end)
                return tr, te
            F.split_by_date = leaky
            try:
                return fit_for_date_window(prepared, train_start, train_end, test_start, test_end, **kw)
            finally:
                F.split_by_date = original
        return fit_for_date_window(prepared, train_start, train_end, test_start, test_end, **kw)
    panels = []
    for fold in folds:
        fit = fitter(prepared, fold.train_start, fold.train_end, fold.test_start, fold.test_end, model_type=cfg.model.type,
                     model_alpha=cfg.model.alpha, model_c=cfg.model.c, model_max_iter=cfg.model.max_iter,
                     model_params=cfg.resolved_model_params(), preprocessing_config=cfg.preprocessing,
                     calibration_config=cfg.model.calibration, purge_config=cfg.split.purge)
        test = fit.test_df.reset_index(drop=True)
        panels.append(pd.DataFrame({"entity_id": test["entity_id"], "timestamp": test["timestamp"], "target_class": test["label"],
                                    "target_value": test["label_value"], "split": "walk_forward_test",
                                    "prediction_value": fit.test_predictions["prediction_value"].to_numpy()}))
    report = run_placebo_suite(cfg=cfg, prepared=prepared, prediction_panels=panels, folds=folds, fitter=fitter,
                               parameters={"n_permutations": 200, "placebo_permutations": 100, "max_refits": 1})
    rows = {r["test"]: r for r in report["table"]}
    return {"kind": kind, "model": model, "seed": seed, "auc": rows["permutation"]["observed"], "perm_p": rows["permutation"]["p_value"],
            "shuf_auc": rows["shuffled_labels"]["observed"], "shuf_null_mean": rows["shuffled_labels"]["null_mean"], "shuf_p": rows["shuffled_labels"]["p_value"]}

if __name__ == "__main__":
    model = sys.argv[1]; reps = int(sys.argv[2]); out = open(f"out_power_{model}.jsonl", "a")
    for seed in range(reps):
        for kind in ("purge_on", "purge_off", "train_reads_test"):
            try:
                r = run(kind, 2000 + seed, model=model)
            except Exception as exc:
                r = {"kind": kind, "seed": seed, "error": repr(exc)[:300]}
            out.write(json.dumps(r) + "\n"); out.flush(); print(r, flush=True)
