"""Closed-form tables: p-value resolution by draw count, trial hurdles, null coverage by horizon."""
from math import comb, floor
def binom_cdf(k, n, p): return sum(comb(n, i) * p**i * (1 - p)**(n - i) for i in range(k + 1))
print("p = (k+1)/(n+1). Largest k that still gives p <= alpha:")
for n in (100, 200, 500, 1000, 2000):
    print(f"  n={n}: min p={1/(n+1):.5f}; " + "; ".join(f"alpha {a}: k<={floor(a*(n+1))-1}" for a in (0.05, 0.02, 0.01, 0.005)))
print("\nChance that a test whose exact p-value is pi is called at p <= alpha (draw lottery):")
for n, a in ((100, 0.05), (100, 0.01), (500, 0.01), (200, 0.05), (2000, 0.05)):
    k = floor(a * (n + 1)) - 1
    print(f"  n={n}, alpha={a} (k<={k}): " + ", ".join(f"pi={pi}: {binom_cdf(k, n, pi):.2f}" for pi in (0.001, 0.005, 0.01, 0.02, 0.03, 0.05, 0.08)))
print("\nBonferroni hurdle 0.05/N and the draws that can resolve it (n >= N/0.05 - 1):")
for N in (1, 2, 5, 10, 11, 13, 25, 50, 64, 100, 101, 200):
    print(f"  N={N}: hurdle={0.05/N:.5f}; needs n>={int(N/0.05)-1}; with 200 draws {'ok' if 1/201 <= 0.05/N else 'cannot hold'}; with 2000 {'ok' if 1/2001 <= 0.05/N else 'cannot hold'}")
print("\nNull coverage: test sessions per entity and the longest horizon with 7 date blocks of max(5, 3h)")
for years in (1, 2, 3, 5, 7, 10):
    for train, test in ((504, 63), (252, 63), (756, 63)):
        cal = round(365.25 * years); folds = max(0, (cal - train) // test); sessions = int(folds * test * 252 / 365.25)
        hmax = max(h for h in range(0, 121) if h == 0 or sessions // max(5, 3 * h) >= 7) if sessions // 5 >= 7 else 0
        print(f"  history {years}y, train {train}d, test {test}d: folds {folds}, test sessions ~{sessions}, longest horizon with a p-value: {hmax}")
