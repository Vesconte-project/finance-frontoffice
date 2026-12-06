"""Proposed rule (compare lag 0 with lags h..h+max_lag-1) vs current (lags 1..max_lag),
using the real run_lead_lag_audit for the correlations."""
import sys, warnings
warnings.filterwarnings("ignore")
import numpy as np, pandas as pd
# ml_lab is not importable here (pydantic_settings missing): same computation as
# run_lead_lag_audit (per-entity shift, pooled Spearman = Pearson of ranks).

def corrs(df, feats, h, max_lag=3):
    out = {}
    for f in feats:
        g = df.groupby("e", sort=False)[f]
        for lag in [0, *range(1, max_lag + 1), *range(h, h + max_lag)]:
            s = g.shift(lag); v = s.notna() & df["y"].notna()
            out.setdefault(f, {})[lag] = s[v].rank().corr(df["y"][v].rank())
    return out

def verdict(c, h, max_lag=3, thr=0.2, delta=0.05):
    lag0 = abs(c[0])
    old = max(abs(c[k]) for k in range(1, max_lag + 1))
    new = max(abs(c[k]) for k in range(h, h + max_lag))
    return lag0, lag0 - old, (lag0 >= thr and lag0 - old >= delta), lag0 - new, (lag0 >= thr and lag0 - new >= delta)

def panel(rng, h, n_ent=6, T=750, kind="iid"):
    frames = []
    dates = pd.bdate_range("2018-01-01", periods=T + 200)
    for e in range(n_ent):
        n = T + 200
        if kind == "garch":
            s2 = np.empty(n); r = np.empty(n); s2[0] = 1
            for t in range(n):
                if t: s2[t] = 0.03 + 0.10 * r[t-1]**2 + 0.87 * s2[t-1]
                r[t] = np.sqrt(s2[t]) * rng.normal()
        else:
            r = rng.normal(size=n)
        rs = pd.Series(r)
        fwd = rs.rolling(h).sum().shift(-h)            # sum of r[t+1..t+h]
        fvol = rs.abs().rolling(h).mean().shift(-h)    # future realised |r| over t+1..t+h
        slow = pd.Series(rng.normal(size=n)).ewm(alpha=0.02).mean()   # AR ~0.98 state
        fast = pd.Series(rng.normal(size=n)).ewm(alpha=0.30).mean()   # AR ~0.70 state
        f = pd.DataFrame({"e": e, "t": dates, "r": r,
            "mom_20": rs.rolling(20).sum(), "mom_5": rs.rolling(5).sum(), "daily_return": rs,
            "vol_20": rs.abs().rolling(20).mean(), "vol_5": rs.abs().rolling(5).mean(),
            "slow": slow / slow.std(), "fast": fast / fast.std(), "fwd": fwd, "fvol": fvol})
        frames.append(f.iloc[100:])
    return pd.concat(frames, ignore_index=True)

def run(label, kind, feats, hs, reps=20, noise=1.5, ic=None):
    print(f"\n== label={label} returns={kind} ic={ic}")
    for h in hs:
        acc = {f: [] for f in feats + ["planted"]}
        for s in range(reps):
            rng = np.random.default_rng(1000 * h + s)
            d = panel(rng, h, kind=kind)
            if label == "fwd":
                y = d["fwd"]
                if ic:  # legit predictable part: the states at t drive the NEXT h returns
                    y = y + ic[0] * np.sqrt(h) * d["slow"] + ic[1] * np.sqrt(h) * d["fast"]
            else:
                y = d["fvol"]
            d = d.assign(y=y).dropna(subset=["y"] + feats).reset_index(drop=True)
            z = (d.y - d.y.mean()) / d.y.std()
            d["planted"] = z + noise * rng.normal(size=len(d))
            c = corrs(d, feats + ["planted"], h)
            for f in acc: acc[f].append(verdict(c[f], h))
        for f, v in acc.items():
            a = np.array(v, dtype=float)
            print(f"h={h:3d} {f:13s} |lag0|={a[:,0].mean():.3f}  old: drop={a[:,1].mean():+.3f} flagged={a[:,2].mean():4.0%}   new: drop={a[:,3].mean():+.3f} (min {a[:,3].min():+.3f}) flagged={a[:,4].mean():4.0%}")

which = sys.argv[1]
if which == "planted":
    run("fwd", "iid", ["mom_20", "mom_5", "daily_return"], [1, 2, 5, 10, 20, 60, 120], reps=10)
if which == "legit":
    run("fwd", "iid", ["slow", "fast", "mom_20"], [1, 5, 10, 20, 60], reps=10, ic=(0.35, 0.35))
if which == "vol":
    run("fvol", "garch", ["vol_20", "vol_5", "mom_20"], [1, 5, 10, 20, 60], reps=10)
