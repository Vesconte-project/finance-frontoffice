import numpy as np, pandas as pd
pd.set_option("display.width", 250); pd.set_option("display.max_rows", 400)
d = pd.read_pickle("runs.pkl")
g = d[d.gate & (d["permutation.observed"] > d["permutation.null_mean"])].copy()
slow = {"momentum_20d": (1, 5, 10), "trend_200d": (1, 5, 10, 20, 60), "volatility": (1, 5, 10, 20), "slow_state": (1, 5, 10, 20, 60), "entity_drift": (1, 5, 10, 20, 60), "reversal_5d": (1,), "liquidity": (1,)}
def kind(r):
    if r["leak"] != "none":
        return "leak+honest" if r["profile"] != "none" else ("leak>h" if r["leak"] == "long" else "leak<=h")
    if r["profile"] == "none": return "none"
    return "honest lasting (true kept >= 0.58)" if r["h"] in slow.get(r["profile"], ()) else "honest fading (true kept < 0.5)"
g["kind"] = g.apply(kind, axis=1)
g["zb"] = pd.cut(g["z"], [0, 2.5, 4, 8, 100], labels=["z<=2.5", "2.5-4", "4-8", ">8"])
rules = {"A R0>=.5 (Decision 2)": g.R0 >= .5, "B Rn>=.5": g.Rn >= .5, "D Rn>=.5 & pd<=.05": (g.Rn >= .5) & (g.pd <= .05),
         "D10 Rn>=.5 & pd<=.10": (g.Rn >= .5) & (g.pd <= .10), "D33 Rn>=.33 & pd<=.05": (g.Rn >= .33) & (g.pd <= .05),
         "D67 Rn>=.67 & pd<=.05": (g.Rn >= .67) & (g.pd <= .05), "S shift-row fallback": ((g["label_shift.observed"] - g["label_shift.null_mean"]) / (g["permutation.observed"] - g["permutation.null_mean"]) >= .5) & (g["label_shift.p_value"] <= .05)}
t = pd.DataFrame(rules); t["kind"] = g.kind; t["zb"] = g.zb; t["n"] = 1
print(t.groupby("kind").agg({**{k: "mean" for k in rules}, "n": "sum"}).round(3).T.to_string())
print(t.groupby(["kind", "zb"], observed=True).agg({**{k: "mean" for k in rules}, "n": "sum"}).round(3).to_string())
