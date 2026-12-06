"""Tables from the simulated runs. Usage: analyze.py out_g1.jsonl out_g2.jsonl ..."""
import json, sys
import numpy as np, pandas as pd
pd.set_option("display.width", 250); pd.set_option("display.max_columns", 40); pd.set_option("display.max_rows", 400)
rows = []
for f in sys.argv[1:]:
    for line in open(f):
        r = json.loads(line)
        if "error" in r: continue
        rows.append(r)
d = pd.DataFrame(rows)
for c in ("leak",): d[c] = d[c].fillna("none")
d["leak_noise"] = d["leak_noise"].fillna(0.0)
d["cell"] = d["profile"] + np.where(d["leak"] != "none", "+" + d["leak"] + d["leak_noise"].map(lambda v: f"({v:g})" if v else ""), "")
d["sound"] = d["leak"] == "none"
pp = d["permutation.p_value"]
d["gate"] = (d["permutation.status"] == "ok") & (pp <= 0.05)
B = d["delay_h.baseline"]; O = d["delay_h.observed"]
d["R0"] = (O - 0.5) / (B - 0.5)
d["Rn"] = (O - d["delay_h.null_mean"]) / (d["permutation.observed"] - d["permutation.null_mean"])
d["z"] = (d["permutation.observed"] - d["permutation.null_mean"]) / d["permutation.null_std"]
d["zd"] = (O - d["delay_h.null_mean"]) / d["delay_h.null_std"]
d["pd"] = d["delay_h.p_value"]
for k in ("boot_chance", "boot_null"):
    col = d[f"delay_h.{k}"]
    d[f"{k}_lo"] = col.map(lambda v: v[0] if isinstance(v, list) else np.nan)
    d[f"{k}_hi"] = col.map(lambda v: v[4] if isinstance(v, list) else np.nan)
d.to_pickle("runs.pkl")
keys = ["n_entities", "years", "model", "h", "cell", "rho"]
def share(s): return float(np.mean(s)) if len(s) else np.nan
def cell_table(g):
    q = g[g["gate"]]
    return pd.Series({
        "n": len(g), "auc": g["permutation.observed"].median(), "nullmean": g["permutation.null_mean"].median(),
        "gate": share(g["gate"]), "z_med": q["z"].median(),
        "R0_med": q["R0"].median(), "Rn_med": q["Rn"].median(),
        "R0>=.25": share(q["R0"] >= .25), "R0>=.5": share(q["R0"] >= .5), "R0>=.75": share(q["R0"] >= .75),
        "Rn>=.25": share(q["Rn"] >= .25), "Rn>=.5": share(q["Rn"] >= .5),
        "pd<=.05": share(q["pd"] <= .05), "shift<=.05|gate": share(q["label_shift.p_value"] <= .05),
        "shift<=.05": share(g["label_shift.p_value"] <= .05), "shuf<=.05": share(g["shuffled_labels.p_value"] <= .05),
        "shuf<=.01": share(g["shuffled_labels.p_value"] <= .011), "planted": share(g["planted_future_input.caught"] == True),
    })
t1 = d.groupby(keys).apply(cell_table).round(3)
print("=== T1 per cell ==="); print(t1.to_string())
t1.to_csv("t1_cells.csv")

print("\n=== T4 p-value sizes on sound runs (no leak) ===")
s = d[d["sound"]]
def sizes(g, col):
    p = g[col].dropna()
    return pd.Series({"n": len(p), "<=.01": share(p <= .011), "<=.02": share(p <= .0199), "<=.05": share(p <= .05), "<=.10": share(p <= .10)})
print("shuffled, all sound:", sizes(s, "shuffled_labels.p_value").round(4).to_dict())
print(s.groupby("h").apply(lambda g: sizes(g, "shuffled_labels.p_value")).round(4))
print("permutation on no-signal runs:", sizes(s[s.profile == "none"], "permutation.p_value").round(4).to_dict())
print("permutation p<=0.01 (k<=1 of 200) on none:", share(s[s.profile == "none"]["permutation.p_value"] <= 0.01))
print("label_shift on no-signal runs:", sizes(s[s.profile == "none"], "label_shift.p_value").round(4).to_dict())
print("label_shift by profile (sound):"); print(s.groupby(["profile", "h"]).apply(lambda g: sizes(g, "label_shift.p_value")).round(3))
both = s.dropna(subset=["shuffled_labels.p_value", "label_shift.p_value"])
for a in (.011, .0199, .05):
    print(f"alpha {a}: any of shuffled/shift on none:", share(((both["shuffled_labels.p_value"] <= a) | (both["label_shift.p_value"] <= a))[both.profile == "none"]),
          " on all sound:", share((both["shuffled_labels.p_value"] <= a) | (both["label_shift.p_value"] <= a)))

print("\n=== T2 threshold sweep among gated runs ===")
g = d[d["gate"]].copy()
fast = {"reversal_1d", "reversal_5d", "liquidity"}
def kind(r):
    if r["leak"] != "none":
        return "leak_mixed" if r["profile"] != "none" else ("leak_long" if r["leak"] == "long" else "leak_pure")
    if r["profile"] == "none": return "no_signal(lucky gate)"
    return "honest"
g["kind"] = g.apply(kind, axis=1)
taus = [0.1, 0.25, 0.33, 0.5, 0.67, 0.75]
for name in ("R0", "Rn"):
    out = g.groupby(["kind", "h"]).apply(lambda q: pd.Series({"n": len(q), **{f">={t}": share(q[name] >= t) for t in taus}})).round(3)
    print(f"-- share with {name} at or above tau"); print(out.to_string())
    out = g[g.kind == "honest"].groupby(["profile", "h"]).apply(lambda q: pd.Series({"n": len(q), **{f">={t}": share(q[name] >= t) for t in taus}})).round(3)
    print(f"-- honest by profile, {name}"); print(out.to_string())

print("\n=== T3 rules among gated runs: holds share ===")
rules = {
    "A point R0>=.5": g["R0"] >= .5,
    "B point Rn>=.5": g["Rn"] >= .5,
    "C pd<=.05": g["pd"] <= .05,
    "D pd<=.05 & Rn>=.5": (g["pd"] <= .05) & (g["Rn"] >= .5),
    "D2 pd<=.05 & Rn>=.33": (g["pd"] <= .05) & (g["Rn"] >= .33),
    "E boot_null lo>=.25": g["boot_null_lo"] >= .25,
    "E2 boot_null lo>=.33": g["boot_null_lo"] >= .33,
    "F boot_null lo>0": g["boot_null_lo"] > 0,
    "G boot_chance lo>=.25": g["boot_chance_lo"] >= .25,
    "X boot_null hi<.25 (lost)": g["boot_null_hi"] < .25,
    "X2 boot_null hi<.5 (lost)": g["boot_null_hi"] < .5,
}
tab = pd.DataFrame({k: v for k, v in rules.items()})
tab["kind"] = g["kind"]; tab["h"] = g["h"]
print(tab.groupby(["kind"]).mean(numeric_only=True).drop(columns="h").round(3).T.to_string())
print(tab.groupby(["kind", "h"]).mean(numeric_only=True).round(3).to_string())
tab["profile"] = g["profile"]
print(tab[tab.kind == "honest"].groupby(["profile"]).mean(numeric_only=True).drop(columns="h").round(3).T.to_string())
print("\nretention noise: sd of R0 and Rn by z bucket for pure leaks (true retention 0)")
q = g[g.kind == "leak_pure"].copy(); q["zb"] = pd.cut(q["z"], [0, 2.5, 4, 6, 10, 100])
print(q.groupby("zb").agg(n=("R0", "size"), R0_sd=("R0", "std"), Rn_sd=("Rn", "std"), R0_mean=("R0", "mean"), Rn_mean=("Rn", "mean"), R0_ge5=("R0", lambda v: share(v >= .5)), Rn_ge5=("Rn", lambda v: share(v >= .5))).round(3))
