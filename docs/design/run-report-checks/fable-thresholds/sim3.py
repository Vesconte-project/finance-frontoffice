"""The placebo test's own panel (tests/test_research_placebo_suite.horizon_panel, seed 7; planted seed 45,
noise 1.5): what `caught` reads under the current rule and under the proposed one."""
import numpy as np, pandas as pd
DAYS = int(__import__("sys").argv[1])
def horizon_panel(horizon, seed=7):
    rng = np.random.default_rng(seed); dates = pd.bdate_range("2021-01-04", periods=DAYS); frames = []
    for entity in ("AAA", "BBB", "CCC"):
        signal = np.zeros(DAYS)
        for t in range(1, DAYS): signal[t] = 0.8 * signal[t - 1] + rng.normal()
        label = pd.Series(0.2 * signal + rng.normal(size=DAYS)).rolling(horizon).sum().shift(-(horizon - 1))
        frames.append(pd.DataFrame({"entity_id": entity, "timestamp": dates, "x": signal, "label": label}))
    return pd.concat(frames, ignore_index=True).dropna().reset_index(drop=True)
for h in (1, 2, 5, 10, 20, 60):
    d = horizon_panel(h); v = d.label
    planted = (v - v.mean()) / (v.std(ddof=0) or 1.0) + 1.5 * np.random.default_rng(45).normal(size=len(d))
    g = planted.groupby(d.entity_id, sort=False)
    c = {}
    for lag in sorted({0, 1, 2, 3, h, h + 1, h + 2}):
        s = g.shift(lag); ok = s.notna(); c[lag] = (s[ok].rank().corr(d.label[ok].rank()), int(ok.sum()))
    old = max(abs(c[k][0]) for k in (1, 2, 3)); new = max(abs(c[k][0]) for k in (h, h + 1, h + 2))
    l0 = abs(c[0][0])
    print(f"h={h:2d} rows={len(d)} lag0={l0:.3f} old drop={l0-old:.3f} caught={l0>=.2 and l0-old>=.05} | new drop={l0-new:.3f} caught={l0>=.2 and l0-new>=.05} n@lag(h+2)={c[h+2][1]}")
