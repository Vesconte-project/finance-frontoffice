import json
rows=[]
def emit(tag, cells, reps, seed0):
    for ci,cell in enumerate(cells):
        for r in range(reps):
            rows.append({**cell,"seed":seed0+ci*1000+r,"task_id":f"{tag}-{ci}-{r}"})
# shuffled-label power: the label purge off (embargo 0 compiles purge.enabled false), flexible model
emit("pw",[dict(profile="none",h=10,rho=0.0,n_entities=5,years=3,model="xgboost_classifier",embargo=e) for e in (0,5)]
        +[dict(profile="none",h=5,rho=0.0,n_entities=5,years=3,model="xgboost_classifier",embargo=0)],30,700000)
# one entity
one=dict(n_entities=1,years=3)
emit("n1",[dict(profile=p,h=h,rho=r,**one,**k) for h in (1,10) for (p,r,k) in
     [("none",0.0,{}),("momentum_20d",0.1,{}),("volatility",0.1,{}),("none",0.0,dict(leak="full",leak_noise=4.0)),("none",0.0,dict(leak="off_by_one"))]],40,800000)
# gradient boosting, the Lab's default model
emit("xg",[dict(profile=p,h=h,rho=r,n_entities=5,years=3,model="xgboost_classifier",**k) for h in (1,10) for (p,r,k) in
     [("none",0.0,{}),("volatility",0.1,{}),("trend_200d",0.1,{}),("none",0.0,dict(leak="full",leak_noise=4.0))]],14,900000)
# twenty entities
emit("n20",[dict(profile=p,h=h,rho=r,n_entities=20,years=3,**k) for h in (1,10) for (p,r,k) in
     [("none",0.0,{}),("trend_200d",0.05,{}),("volatility",0.05,{}),("reversal_1d",0.05,{}),("entity_drift",0.05,{}),
      ("none",0.0,dict(leak="full",leak_noise=10.0)),("trend_200d",0.05,dict(leak="full",leak_noise=10.0))]],20,1000000)
# long horizons need a long history for the null (7 blocks of 3h dates)
emit("y10",[dict(profile=p,h=h,rho=r,n_entities=5,years=10,**k) for h in (20,60) for (p,r,k) in
     [("none",0.0,{}),("trend_200d",0.05,{}),("momentum_20d",0.1,{}),("volatility",0.05,{}),("slow_state",0.05,{}),
      ("none",0.0,dict(leak="full",leak_noise=4.0)),("trend_200d",0.05,dict(leak="full",leak_noise=10.0))]],14,1100000)
order={"pw":0,"n1":1,"xg":2,"n20":3,"y10":4}
rows.sort(key=lambda t:(int(t["task_id"].split("-")[-1]), order[t["task_id"].split("-")[0]], t["task_id"]))
open("grid_g3.jsonl","w").write("\n".join(json.dumps(r) for r in rows)+"\n"); print(len(rows))
