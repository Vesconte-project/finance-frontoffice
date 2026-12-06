"""The proposed rules applied to every simulated run (reads runs.pkl from analyze.py)."""
import sys, numpy as np, pandas as pd
pd.set_option("display.width", 250); pd.set_option("display.max_rows", 400); pd.set_option("display.max_columns", 40)
d = pd.read_pickle("runs.pkl")
TAU = float(sys.argv[1]) if len(sys.argv) > 1 else 0.5
def kind(r):
    if r["leak"] != "none":
        return "leak+honest" if r["profile"] != "none" else ("leak longer than h" if r["leak"] == "long" else "leak within h")
    if r["profile"] == "none": return "no signal"
    return "honest"
d["kind"] = d.apply(kind, axis=1)
pp, ps = d["permutation.p_value"], d["shuffled_labels.p_value"]
d["c1"] = np.where(d["permutation.status"] != "ok", "not_evaluated", np.where(pp <= 0.05, "holds", "does_not_hold"))
d["c2"] = np.where(ps.isna(), "not_evaluated", np.where(ps > 0.05, "holds", np.where(ps <= 0.011, "does_not_hold", "unclear")))
d["c2_old"] = np.where(ps.isna(), "not_evaluated", np.where(ps > 0.05, "holds", "does_not_hold"))
sh = d["label_shift.p_value"]
d["c3_old"] = np.where(sh.isna(), "not_evaluated", np.where(sh > 0.05, "holds", "does_not_hold"))
gate = d["gate"] & (d["permutation.observed"] > d["permutation.null_mean"])
d["c4"] = np.where(~gate, "not_evaluated", np.where((d["pd"] <= 0.05) & (d["Rn"] >= TAU), "holds", "unclear"))
d["c4_old"] = np.where(~(d["gate"] & (d["delay_h.baseline"] > 0.5)), "not_evaluated", np.where(d["R0"] >= 0.5, "holds", "unclear"))
d["c5"] = np.where(d["planted_future_input.caught"] == True, "holds", "does_not_hold")
def dist(g, col):
    return g[col].value_counts(normalize=True).reindex(["holds", "unclear", "does_not_hold", "not_evaluated"]).fillna(0).round(3)
for col in ("c1", "c2", "c2_old", "c3_old", "c4", "c4_old", "c5"):
    print(f"--- {col} by kind"); print(d.groupby("kind").apply(lambda g: dist(g, col)).to_string())
print("--- c4 new vs old among gated runs, by kind and h")
g = d[gate]
print(g.groupby(["kind", "h"]).apply(lambda q: pd.Series({"n": len(q), "new_holds": (q.c4 == "holds").mean(), "old_holds": (q.c4_old == "holds").mean()})).round(3).to_string())
print("--- honest gated runs by profile and h: new and old holds")
print(g[g.kind == "honest"].groupby(["profile", "h"]).apply(lambda q: pd.Series({"n": len(q), "new_holds": (q.c4 == "holds").mean(), "old_holds": (q.c4_old == "holds").mean(), "Rn_med": q.Rn.median(), "R0_med": q.R0.median()})).round(3).to_string())
print("--- leak gated runs by cell and h")
print(g[g.kind != "honest"].groupby(["cell", "h"]).apply(lambda q: pd.Series({"n": len(q), "new_holds": (q.c4 == "holds").mean(), "old_holds": (q.c4_old == "holds").mean(), "Rn_med": q.Rn.median(), "R0_med": q.R0.median(), "z_med": q.z.median()})).round(3).to_string())
# family outcomes for a sound run with real skill
s = d[(d.kind == "honest")]
print("--- sound runs: any does_not_hold in the family (new: c1,c2,c5 ; old: c1,c2_old,c3_old,c5), given skill found (c1 holds)")
q = s[s.c1 == "holds"]
new_any = (q.c2 == "does_not_hold") | (q.c5 == "does_not_hold")
old_any = (q.c2_old == "does_not_hold") | (q.c3_old == "does_not_hold") | (q.c5 == "does_not_hold")
print("n", len(q), "new", round(new_any.mean(), 3), "old", round(old_any.mean(), 3))
print(q.assign(new=new_any, old=old_any).groupby("profile")[["new", "old"]].mean().round(3))
print("all four hold (new) / all five hold (old), honest runs with skill found:")
allnew = (q.c2 == "holds") & (q.c4 == "holds") & (q.c5 == "holds")
allold = (q.c2_old == "holds") & (q.c3_old == "holds") & (q.c4_old == "holds") & (q.c5 == "holds")
print(q.assign(new=allnew, old=allold).groupby("profile")[["new", "old"]].mean().round(3))
