import json, itertools
def emit(name, cells, reps, seed0):
    rows=[]
    for ci,cell in enumerate(cells):
        for r in range(reps):
            rows.append({**cell, "seed": seed0+ci*1000+r, "task_id": f"{name}-{ci}-{r}"})
    # interleave so that partial results cover every cell
    rows.sort(key=lambda t:(int(t["task_id"].split("-")[-1]), t["task_id"]))
    open(f"grid_{name}.jsonl","w").write("\n".join(json.dumps(r) for r in rows)+"\n"); print(name,len(rows))
honest=["reversal_1d","reversal_5d","momentum_20d","trend_200d","volatility","liquidity","slow_state","entity_drift"]
base=dict(n_entities=5, years=3)
g1=[]
for h in (1,5,10):
    g1.append(dict(profile="none",h=h,rho=0.0,**base))
    for p in honest:
        for rho in (0.05,0.10):
            g1.append(dict(profile=p,h=h,rho=rho,**base))
emit("g1",g1,50,100000)
g2=[]
for h in (1,5,10):
    for noise in (1.5,4.0,10.0):
        g2.append(dict(profile="none",h=h,rho=0.0,leak="full",leak_noise=noise,**base))
    g2.append(dict(profile="none",h=h,rho=0.0,leak="off_by_one",**base))
    g2.append(dict(profile="none",h=h,rho=0.0,leak="long",leak_noise=4.0,**base))
    g2.append(dict(profile="trend_200d",h=h,rho=0.10,leak="full",leak_noise=4.0,**base))
    g2.append(dict(profile="trend_200d",h=h,rho=0.10,leak="full",leak_noise=10.0,**base))
    g2.append(dict(profile="volatility",h=h,rho=0.10,leak="off_by_one",**base))
    g2.append(dict(profile="entity_drift",h=h,rho=0.10,leak="full",leak_noise=4.0,**base))
emit("g2",g2,50,500000)
