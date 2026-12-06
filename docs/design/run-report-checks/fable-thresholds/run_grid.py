"""Runs a grid of simulated runs through the engine, 4 at a time. Appends JSON lines; resumable.
Besides the engine's rows it records, for the delayed-input refits, what the engine does not
compute today: the synchronized null of the delayed score and a paired date-block bootstrap of
the retention ratio (both from the frames the engine's own `_refit` returned)."""
from __future__ import annotations

import json
import os
import sys
from multiprocessing import Pool

import numpy as np
import pandas as pd


def fast_auc(y, p):
    from scipy.stats import rankdata
    pos = y > 0.5
    n1 = int(pos.sum()); n0 = len(y) - n1
    if n1 == 0 or n0 == 0:
        return np.nan
    return (rankdata(p)[pos].sum() - n1 * (n1 + 1) / 2) / (n1 * n0)


def bootstrap(base: pd.DataFrame, delayed: pd.DataFrame, *, block: int, centre: float, rng, n: int = 300):
    """Paired block bootstrap over dates of the retention ratio (delayed - c)/(base - c)."""
    dates = np.sort(np.intersect1d(base["timestamp"].unique(), delayed["timestamp"].unique()))
    index = {d: i for i, d in enumerate(dates)}
    def by_date(frame):
        frame = frame.loc[frame["timestamp"].isin(dates)]
        codes = frame["timestamp"].map(index).to_numpy()
        order = np.argsort(codes, kind="stable")
        codes = codes[order]
        y = frame["y"].to_numpy()[order]; p = frame["prediction_value"].to_numpy()[order]
        bounds = np.searchsorted(codes, np.arange(len(dates) + 1))
        return y, p, bounds
    yb, pb, bb = by_date(base); yd, pd_, bd = by_date(delayed)
    starts = np.arange(0, len(dates), block)
    out0, outc = [], []
    for _ in range(n):
        pick = rng.integers(0, len(starts), size=len(starts))
        ib, idd = [], []
        for s in starts[pick]:
            e = min(s + block, len(dates))
            ib.append(np.arange(bb[s], bb[e])); idd.append(np.arange(bd[s], bd[e]))
        ib = np.concatenate(ib); idd = np.concatenate(idd)
        a_b = fast_auc(yb[ib], pb[ib]); a_d = fast_auc(yd[idd], pd_[idd])
        out0.append((a_d - 0.5) / (a_b - 0.5) if a_b != 0.5 else np.nan)
        outc.append((a_d - centre) / (a_b - centre) if a_b != centre else np.nan)
    q = lambda v: [float(x) for x in np.nanquantile(np.asarray(v), [0.05, 0.25, 0.5, 0.75, 0.95])]
    return q(out0), q(outc)


def one(task: dict) -> dict:
    import harness
    from ml_lab.research import placebo_suite as ps

    captured = []
    original = ps._refit

    def spy(*args, **kwargs):
        scored, fitted = original(*args, **kwargs)
        captured.append(scored)
        return scored, fitted

    ps._refit = spy
    panels_seen = {}
    original_scores = ps._panel_scores

    def spy_scores(panels, prepared):
        frame = original_scores(panels, prepared)
        panels_seen["base"] = frame
        return frame

    ps._panel_scores = spy_scores
    try:
        out = harness.run(**task)
    except Exception as exc:  # recorded, never dropped silently
        ps._refit = original; ps._panel_scores = original_scores
        return {**task, "error": repr(exc)[:300]}
    ps._refit = original; ps._panel_scores = original_scores
    h = task["h"]
    block = out["block"]
    delays = sorted({1, h})
    frames = dict(zip(["shuffled", "shift"] + [f"delay_{d}" for d in delays], captured))
    base = panels_seen.get("base")
    rng = np.random.default_rng(task["seed"] + 7919)
    for d in delays:
        key = "delay_h" if d == h else f"delay_{d}"
        frame = frames.get(f"delay_{d}")
        if frame is None or base is None or base.empty:
            continue
        try:
            values, reason, _ = ps._null_test(frame, metric="roc_auc", n=100, seed=42 + 10 + d, block_size=block,
                                              min_rows=30, max_draws=200)
            out[f"{key}.p_value"] = values.get("p_value")
            out[f"{key}.null_mean"] = values.get("null_mean")
            out[f"{key}.null_std"] = values.get("null_std")
            out[f"{key}.null_reason"] = reason
            centre = out.get("permutation.null_mean")
            q0, qc = bootstrap(base, frame, block=block, centre=centre if centre is not None else 0.5, rng=rng)
            out[f"{key}.boot_chance"] = q0
            out[f"{key}.boot_null"] = qc
        except Exception as exc:
            out[f"{key}.extra_error"] = repr(exc)[:200]
    return out


def main():
    grid_file, out_file = sys.argv[1], sys.argv[2]
    workers = int(sys.argv[3]) if len(sys.argv) > 3 else 4
    tasks = [json.loads(line) for line in open(grid_file)]
    done = set()
    if os.path.exists(out_file):
        for line in open(out_file):
            r = json.loads(line)
            done.add(r.get("task_id"))
    todo = [t for t in tasks if t["task_id"] not in done]
    print(len(tasks), "tasks,", len(todo), "to do", flush=True)
    with Pool(workers, maxtasksperchild=40) as pool, open(out_file, "a") as sink:
        for k, res in enumerate(pool.imap_unordered(wrapped, todo, chunksize=1)):
            sink.write(json.dumps(res, default=str) + "\n"); sink.flush()
            if k % 100 == 0:
                print(k, flush=True)


def wrapped(task):
    tid = task.pop("task_id")
    res = one(task)
    res["task_id"] = tid
    return res


if __name__ == "__main__":
    main()
