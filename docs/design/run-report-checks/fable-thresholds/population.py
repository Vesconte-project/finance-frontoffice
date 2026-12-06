"""Large-sample retention of each honest profile: what share of the skill is left when the
inputs are delayed by one horizon, with almost no estimation noise (40 entities x 6,000 sessions,
least squares on the Lab inputs, fitted on the first half, scored on the second)."""
import sys, numpy as np, pandas as pd
import harness
out = []
for profile in harness.HONEST[1:]:
    for h in (1, 5, 10, 20, 60):
        ready, cols = harness.world(profile, h=h, n_entities=40, sessions=6000, rho=0.1, seed=11)
        cols = [c for c in cols if not c.startswith("entity_")] if profile != "entity_drift" else cols
        ready = ready.sort_values(["entity_id", "timestamp"]).reset_index(drop=True)
        cut = ready["timestamp"].quantile(0.5)
        def ic(delay):
            f = ready.copy()
            if delay:
                f[cols] = f.groupby("entity_id")[cols].shift(delay)
                f = f.dropna(subset=cols)
            tr, te = f[f.timestamp <= cut], f[f.timestamp > cut + pd.Timedelta(days=3 * h)]
            X = tr[cols].to_numpy(); mu, sd = X.mean(0), X.std(0) + 1e-12
            A = np.c_[np.ones(len(tr)), (X - mu) / sd]
            beta = np.linalg.lstsq(A, tr["label_value"].to_numpy(), rcond=None)[0]
            pred = np.c_[np.ones(len(te)), (te[cols].to_numpy() - mu) / sd] @ beta
            return float(pd.Series(pred).corr(te["label_value"].reset_index(drop=True), method="spearman"))
        base = ic(0)
        row = {"profile": profile, "h": h, "ic": round(base, 4)}
        for d in sorted({1, h}):
            row[f"kept_delay_{'h' if d == h else 1}"] = round(ic(d) / base, 3)
        if h == 1: row["kept_delay_1"] = row["kept_delay_h"]
        out.append(row); print(row, flush=True)
pd.DataFrame(out).to_csv("population_retention.csv", index=False)
