"""Grid g3 (one entity, 20 entities, gradient boosting, 10 years at h = 20 and 60, purge off) under
the proposed rules. Reads out_g3.jsonl and out_g3r.jsonl (the same grid run from both ends)."""
import json, numpy as np, pandas as pd
pd.set_option("display.width", 250); pd.set_option("display.max_rows", 400); pd.set_option("display.max_columns", 40)
rows = {}
for f in ("out_g3.jsonl", "out_g3r.jsonl"):
    for line in open(f):
        r = json.loads(line)
        if "error" not in r: rows[r["task_id"]] = r
d = pd.DataFrame(rows.values())
d["group"] = d.task_id.str.split("-").str[0]
d["leak"] = d["leak"].fillna("none"); d["leak_noise"] = d["leak_noise"].fillna(0)
d["embargo"] = d.get("embargo", pd.Series(np.nan, index=d.index))
d["cell"] = d.profile + np.where(d.leak != "none", "+" + d.leak + d.leak_noise.map(lambda v: f"({v:g})" if v else ""), "")
ok = d["permutation.status"] == "ok"
d["gate"] = ok & (d["permutation.p_value"] <= .05) & (d["permutation.observed"] > d["permutation.null_mean"])
d["Rn"] = (d["delay_h.observed"] - d["delay_h.null_mean"]) / (d["permutation.observed"] - d["permutation.null_mean"])
d["R0"] = (d["delay_h.observed"] - .5) / (d["delay_h.baseline"] - .5)
d["z"] = (d["permutation.observed"] - d["permutation.null_mean"]) / d["permutation.null_std"]
d["new"] = d.gate & (d.Rn >= .5) & (d["delay_h.p_value"] <= .05)
d["old"] = d.gate & (d.R0 >= .5)
d.to_pickle("runs_g3.pkl")
print(len(d), d.group.value_counts().to_dict())
def table(g):
    q = g[g.gate]
    return pd.Series({"n": len(g), "perm_ok": (g["permutation.status"] == "ok").mean(), "auc": g["permutation.observed"].median(),
                      "null_mean": g["permutation.null_mean"].median(), "skill_found": g.gate.mean(), "z_med": q.z.median(),
                      "Rn_med": q.Rn.median(), "R0_med": q.R0.median(), "new_holds|skill": q.new.mean(), "old_holds|skill": q.old.mean(),
                      "shuf<=.05": (g["shuffled_labels.p_value"] <= .05).mean(), "shuf<=.01": (g["shuffled_labels.p_value"] <= .011).mean(),
                      "shift<=.05": (g["label_shift.p_value"] <= .05).mean(), "planted": (g["planted_future_input.caught"] == True).mean(),
                      "blocks": g["date_blocks"].median()})
for name, g in d.groupby("group"):
    keys = ["h", "cell", "rho"] + (["embargo"] if name == "pw" else [])
    print(f"\n=== {name}: entities {g.n_entities.iloc[0]}, years {g.years.iloc[0]}, model {g.model.iloc[0]}")
    print(g.groupby(keys, dropna=False).apply(table).round(3).to_string())
    print("reasons:", g["permutation.reason"].value_counts(dropna=False).to_dict(), "| shuffled:", g["shuffled_labels.reason"].value_counts(dropna=False).to_dict())
s = d[(d.leak == "none") & (d.group != "pw")]
sp = s["shuffled_labels.p_value"].dropna()
print("\nshuffled on sound g3 runs: <=.05", int((sp <= .05).sum()), "of", len(sp), "; <=.01", int((sp <= .011).sum()))
pw = d[d.group == "pw"]
if len(pw):
    p = pw.assign(rep=pw.task_id.str.split("-").str[2]).pivot_table(index="rep", columns="embargo", values="permutation.observed")
    if 0 in p and 5 in p:
        diff = (p[0] - p[5]).dropna(); print("gradient boosting, purge off minus on, paired AUC:", diff.mean().round(4), "se", (diff.std() / np.sqrt(len(diff))).round(4), "n", len(diff))
