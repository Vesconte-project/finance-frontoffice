import numpy as np, pandas as pd
rng=np.random.default_rng(7)
def run(h, n_ent=6, T=750, noise=1.5):
    rows=[]
    for e in range(n_ent):
        r=rng.normal(size=T+h)
        lab=np.array([r[t+1:t+1+h].sum() for t in range(T)])
        rows.append(pd.DataFrame({"e":e,"t":range(T),"y":lab}))
    d=pd.concat(rows,ignore_index=True)
    z=(d.y-d.y.mean())/d.y.std()
    d["x"]=z+noise*rng.normal(size=len(d))
    out={}
    for lag in [0,1,2,3,h,2*h]:
        s=d.groupby("e").x.shift(lag); v=s.notna()
        out[lag]=s[v].rank().corr(d.y[v].rank())
    return out
for h in [1,2,5,8,10,15,20]:
    o=run(h); best=max(abs(o[1]),abs(o[2]),abs(o[3]))
    print(f"h={h:2d} lag0={o[0]:.3f} lag1={o[1]:.3f} lag3={o[3]:.3f} drop_vs_best(1..3)={abs(o[0])-best:.3f} caught={abs(o[0])-best>=0.05}  lag_h={o[h]:.3f} drop_vs_lag_h={abs(o[0])-abs(o[h]):.3f}")
