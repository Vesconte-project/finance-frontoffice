# R1: `close` against `adj_close` in the Model Lab (2026-12-02)

Read-only code research. No production data read. Commits read: ml-lab 6c27ea2, feature-store 334ac6b, orchestrator c5b3b38, data-ops 036b5b4, backtest a825759; backend and infra at their local `main`.

## Verdict

1. **The suspected mismatch inside the `outperform` label is refuted.** Both legs of the label are on the dividend- and split-adjusted basis. The survey read the feature-store `close` as raw. It is not.
2. **A different mismatch is real, and it is larger in what it touches.** The label (what the model learns) is on a *total-return* basis. The backtest that produces every figure the user sees (net return, equity, drawdown, Sharpe, the benchmark line, `benchmark_total_return`) reads **raw `close`**, so it is on a *price-return* basis, dividends excluded, for the strategy and for the benchmark.
3. **Canary e9cba75a.** Per the survey it is label `rise` (absolute, not `outperform`), horizon 10, one variant, single asset (the survey says the third canary's exact tickers and model are assumed from the first two). So the label question does not touch it. The price-basis question does: its return, its equity curve and its excess over SPY are price returns, and its figure called `benchmark_total_return` is SPY's price return. **That changes what the canary's numbers mean.** They are not wrong arithmetic, but they are not "total return", and the benchmark gap carries a small dividend bias (below).

## The chain, link by link

### A. The `outperform` label: both legs adjusted (refutes the survey)

| # | Link | Evidence |
|---|---|---|
| 1 | The compiler asks for the label on column `close` and adds a reference column | `finance-backend/app/model_lab_compiler.py:505-513` (`price_column: 'close'`, `reference_price_column = 'reference_close'`, `feature_store.reference_price = {symbol, column}`); `REFERENCE_COLUMN` at `:94` |
| 2 | The feature-store export selects `close` from `feature_store.technical_features_daily` (alias `t`) | `finance-feature-store/feature_store/snapshots/load.py:76` (`("t","close","close")`), join at `:161` |
| 3 | That table's `close` **is the adjusted close**: the builder sets `frame["close"] = adjusted` before computing anything, and persists it | `feature_store/features/technicals.py:350-355` (`factor = adjusted / close`; open/high/low scaled by the factor; `frame["close"] = adjusted`), output columns `:443`, upsert `:108,146`, build marker `price_basis: adj_close_total_return` at `:549` |
| 4 | Documented as such | `finance-feature-store/docs/operations/adjusted-price-features.md:20-24` ("`technical_features_daily.close` is now the adjusted analytical close ... total-return adjustment: it covers splits and dividends"); `README.md:761` ("Analytical price series use `adj_close`; quoted prices stay raw") |
| 5 | The orchestrator adds the benchmark column from `adj_close` of the attempt's scratch database | `finance-research-orchestrator/finance_research_orchestrator/reference_price.py:24` (`SELECT price_date, adj_close ...`), `:4-6` (docstring: "the price basis of the stocks' `close` column"), `:132-136` (`derived_columns.source = ...adj_close`) |
| 6 | ml-lab: stock leg forward return on `close`, benchmark leg forward return on `reference_close`, label = difference | `finance-ml-lab/ml_lab/training/dataset.py:513-522` (reference return via `compute_entry_anchored_forward_return`, `ml_lab/timing/label_timing.py:52`; subtraction at `:522`); `binary_forward_return` is `return > threshold` (`ml_lab/labels/forward_returns.py:30-41`) |
| 7 | Backend doc agrees: "the same price basis as the stocks' `close` column" | `finance-backend/docs/model-lab-translation.md:68-69`; `PLATFORM_NATIVE_WORKER.md:179-181` |

So label = (stock total return over h days) − (benchmark total return over h days). Consistent.

Two small leftovers on the label (not mismatches):
- **Vintage.** The stock side is read from `technical_features_daily` (built earlier), the benchmark side from `source_cache.market_price_daily` in the same published dataset. Data-ops rewrites `adj_close` retroactively when a dividend or split lands (`adjusted-price-features.md:56-62`; `technicals.py:686-700` stale check). If the feature rows lag a repair, a window that spans a not-yet-repaired ex-date differs by that one dividend. Effect: at most one dividend (about 0.3-1%) on affected windows, no systematic direction. The publisher reads both in one transaction, so the gap is whatever the repair queue had not yet cleared at the cutoff.
- **Future-dividend scaling.** Adjusted levels of old rows depend on dividends paid later. Ratios (returns, `dist_sma_*`) are unaffected; absolute-level features (ATR in price units, if any reach the model) carry a tiny look-ahead scale. Not a label issue. Noted for the leakage guards (B4.1).

### B. The backtest side: raw `close`

| # | Link | Evidence |
|---|---|---|
| 1 | The deployed Model Lab template pins the backtest to `close` | `finance-infra/deploy/research-datasets/market-template.json:18-22` (`market_data.price_column: "close"`, `price_source: source_cache.market_price_daily`). The backend compiler never overrides `market_data` (no match in `model_lab_compiler.py`); `configure_market_template.py` does not touch it. The template is loaded by path and pinned by sha (`research_worker_routing.py:31-40`), so what runs in production is the server's copy: **not verified here** |
| 2 | The backtest loads that column for the strategy symbols and the benchmark symbol alike | `finance-backtest/backtest/market_data/prices.py:38-55` (`{px_col}::double precision AS close`); `backtest/cli.py:950` (strategy prices), `:987` (benchmark, same `cfg.market_data.price_column`) |
| 3 | `close` in `source_cache.market_price_daily` is Yahoo's `Close` with `auto_adjust=False`: split-adjusted, **not** dividend-adjusted. `adj_close` is the separate dividend-adjusted column | `finance-data-ops/src/finance_data_ops/providers/market.py:108` (`auto_adjust=False`), `:386-397` (`close` and `adj_close` stored separately); feature-store doc `adjusted-price-features.md:20-28` ("Provider-specific split normalization can already be present in raw close") |
| 4 | The loader and tests already support `adj_close` | `prices.py` (any identifier); `finance-backtest/tests/test_market_data_prices.py:55-69` |
| 5 | Nothing in the served result says the basis | The metric is named `total_return` / `benchmark_total_return` (whitelist in the survey, hop 7) and is price-only |

## Effect on the meaning of canary e9cba75a

Notation: `y_s` = dividend yield of the stock, `y_m` = yield of the benchmark (SPY), `f` = fraction of time the strategy is invested.

| What | Direction | Size |
|---|---|---|
| Strategy net return | Understated | `f · y_s` per year (zero for a non-payer; about 0.5%/yr x f for AAPL; about 3%/yr x f for a 3% payer) |
| Benchmark (SPY buy-and-hold) return | Understated | `y_m`, about 1.2-1.4% per year in recent years *(general knowledge, not checked tonight)*. Over a 3-year default history, about 4 points cumulative |
| **Excess over benchmark** (the headline) | Measured excess = true excess + `y_m − f · y_s` | Low-yield or non-paying stock: **flatters** the strategy by about `y_m − f·y_s`, up to about +1.3 points/yr. High payer fully invested: slightly **hurts** it (3% payer, f = 1: −1.7 points/yr). Typical case (f about 0.5-0.6, yield 2-3%): between −0.5 and +0.5 points/yr, so near zero but not nothing |
| Drawdown, Sharpe, volatility | Small, same sign as the return gap | Second order |
| Label (training target) | Not biased in itself; it is the total-return target | A 10-day window holds an ex-date about 16% of the time (10/63 for quarterly payers) and the shift is `y/4` (0.6-0.75% for a 2.5-3% payer), against a 10-day return spread of 4-6%. A few percent of labels near zero can disagree in sign with the price move the backtest then books. Small, no direction |

For the canary (one stock, two-week label, absolute): the headline numbers are price returns. If the ticker is a low payer such as AAPL, the strategy's net return is off by well under 1 point per year, and its excess over SPY is flattered by about 0.8-1.3 points per year. Against the whisker the plan expects (±20-30 points on about 250 out-of-sample days, plan risk 1), **the bias does not change whether the claim reads "unclear"**. It does change what the label on the number must say: "price return, dividends excluded", on both lines.

## Fix, with owners

| Step | Owner repo | Size | Note |
|---|---|---|---|
| 0. Now, no code: state the basis. Record `price_basis: price` on every run (the survey already planned this as decision 7 / row "Benchmark type") and name the metrics "price return" in the contract | backend (envelope), frontoffice (copy) | S | Honest until the real fix ships |
| 1. Backtest reads the adjusted series: `market_data.price_column: adj_close` in the template. For `exec = next_open` the loader must also scale `open` by `adj_close/close`, or the run mixes a raw open with an adjusted close (the feature-store already does this scaling, `technicals.py:352-354`) | **finance-backtest** (loader: adjusted open; test) then **finance-infra** (template `market-template.json:20` and the pinned template sha, a gated install) | M | Without the open fix, set only `signal_close`/`next_close` or block `next_open` |
| 2. Guard so it cannot drift: `_check_compiled` asserts the backtest `price_column` equals what the label side uses | **finance-backend** `app/model_lab_compiler.py` (near `:592-599`) | S | |
| 3. Rename or add the metric: `benchmark_total_return` and `total_return` are named for what they will then be | backend whitelist (`platform_artifacts.py`), frontoffice | S | After step 1 the names become true |
| 4. Docs: `model-lab-translation.md` gets one sentence on the basis, both legs | backend | S | |

Cheapest test (dev only): run SPY buy-and-hold on the dev fixture with `close` and with `adj_close`; the first must equal the raw price ratio, the second the adjusted ratio; the gap over three years is the dividend yield. If the gap is not close to 4 points on real SPY data, the assumption about Yahoo's `Close` is wrong and this note needs revising.

## What I did not verify

- The production template and the installed `runtime-lock` (server-side files; reading them was out of scope).
- Whether the canary's actual label was `rise` (the survey infers it from Linear comments).
- Real dividend yields; the figures above are rounded general knowledge and the formula is what matters.
