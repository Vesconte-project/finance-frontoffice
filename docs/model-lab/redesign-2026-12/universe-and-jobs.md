# M — Universe and jobs: what exists today (read-only, 2026-12-05)

All nine named repositories are present locally (plus finance-infra). Nothing was edited, run against production, or created in Linear/Notion. Heads read: ml-lab 66940f6, strategy-lab 9465716, backtest 3a8c189, model-registry 678b85c, orchestrator c89db1f. BE = finance-backend, FO = finance-frontoffice, ORCH = finance-research-orchestrator, ML = finance-ml-lab, SL = finance-strategy-lab, BT = finance-backtest, DO = finance-data-ops, FS = finance-feature-store.

No live database was queried. Counts come from repository docs and are marked as such.

---

## 1. Universe today

### 1.1 What the Model Lab draft compiler accepts
- `Universe = Literal['picks', 'watchlist', 'covered', 'us', 'eu', 'apac']` (BE `app/model_lab_compiler.py:35`). The field is `Sentence.universe` (`:214`).
- The tickers are a separate field: `Draft.assets: list[str] = Field(max_length=100)` (`:267`), each matching `[A-Z0-9.^=-]{1,32}` and distinct (`:290-296`).
- Only `picks` runs. The preflight blocks every other value with `needs_data`: "Only a list of chosen stocks can be tested for now." (`:542-549`). For `picks` it blocks an empty list (`:543-544`) and any ticker missing from the research dataset (`:545-547`).
- The worker's policy is stricter still. It requires `sentence['universe'] == 'picks'`, `1 <= len(assets) <= 100`, and `does` in `rise|outperform|barrier` (ORCH `model_lab_policy.py:227, 236-238`).
- The signal test (K1) has the same 100-asset cap: `MAX_ASSETS = 100` (BE `app/model_lab_signal_compiler.py:55`; ORCH `model_lab_signal_policy.py:30,50`). It is switched off: `SIGNAL_TEST_ENABLED = False` (BE `model_lab_signal_compiler.py:43`).
- FO offers all six universe options in the sentence builder (FO `lib/model-lab/thesis-sentence.ts:21-28`). The default is `picks` (`:83`). The picker caps at `MAX_STOCKS = 100` (FO `components/model-lab/StockPicker.tsx:12`), and `assetsOf` rejects more than 100 (FO `lib/model-lab/validate.ts:74-75`). Outside fixtures, FO sets no minimum. The "Choose at least two stocks" block exists only in the fixture quote (`lib/model-lab/fixtures/quote.ts:106-107`).

**Answer:** "picks" is a fixed, hand-typed list of 1 to 100 tickers. It is not a rule such as "every tech stock", and it is not re-evaluated over time. It is resolved once, at compile time, against the frozen dataset.

### 1.2 Run-size limits, which matter more than the 100 cap
- Per-run limits: `RUN_LIMITS = {'compressed_bytes': 512 MiB, 'rows': 10_000_000, 'shards': 2000}` (BE `app/platform_datasets.py:58`). The run fails with `too_large` above them (`:320-323`; compiler `:976-977`: "choose fewer stocks or years").
- Shards are counted per (table, symbol, year) for three per-symbol tables: prices, technical features and cross-sectional features (`platform_datasets.py:41-48`, shard loop `:226-245`).
- So one run holds at most about 2000 / 3 ≈ 660 symbol-years. Examples: 100 stocks × 4 calendar years ≈ 1,200 shards (fits); 100 × 10 years ≈ 3,000 (too large); about 686 stocks × 1 year ≈ 2,060 (too large).
- **The whole platform does not fit in one run under today's limits, even for a single year.** This is arithmetic from the code, not a measurement.

### 1.3 What the engines accept
- ML takes `entities: list[str] | None` plus a panel keyed by `entity_id` and `timestamp` (ML `ml_lab/config.py:602`, `:31`). It has no notion of a universe rule.
- The feature-store snapshot request gets `entities=sorted(assets)` and `calendar_symbol=entities[0]` (BE `model_lab_compiler.py:803-806`). In a list that mixes exchanges, the trading calendar therefore follows the alphabetically first ticker. Whether the snapshot aligns other calendars to it is unverified. This is a risk for mixed US and EU lists.
- The start date is the latest first price day among the needed symbols (`_first_day`, `:358`; used at `:808`). The shortest history in the list sets the start for all of them.
- An admin-only path exists outside the Model Lab: a fixed 96/119-line preset with `task: ranking` and `label: cross_sectional_rank` (BE `app/presets/cross_sectional_global/ml_lab.yml:13-15, 118-121`; `app/research_cross_sectional.py`).

### 1.4 How a universe is stored on a run or bundle
- **Run (job metadata):** `universe_sha256` = sha256 of the canonical JSON of the sorted tickers (BE `platform_datasets.py:327`), written into the job metadata with `public_request`, which holds the full draft including `assets` and `sentence.universe` (`model_lab_compiler.py:1027-1030`). Also `metadata.symbols` (`:807`) and `dataset` = the publication name `'global'`.
- **Orchestrator payload:** `universe == metadata['dataset']` (that is `'global'`, not the list), `symbols == sorted(assets)`, and `strategy_family == 'model_lab.' + route` (ORCH `model_lab_policy.py:550-553`).
- **Candidate registry (finance-model-registry):** `strategy_family`, `universe: str` and `symbols: tuple[str, ...]` (`src/finance_model_registry/contracts.py:131-139`). Active pointers are keyed by family, universe and environment (`postgres.py:432-433, 469`).
- **Registry V3 (BE domain):** `Compatibility.universe` is either `sha256:<hex>` of the dataset's `universe_sha256` or `preset:<name>` (BE `app/registry_domain/domain/model.py:40-43, 62-79, 190-207`). Only one preset is real: `us-large-30`, 30 US large caps, flagged as survivorship-biased (BE `configs/research-market-presets.json:4-9`).
- **Gap for the redesign:** no stored field records *how* a list was chosen (by hand, sector, country or watchlist). Only the resolved tickers and their hash are kept.

---

## 2. Coverage

### 2.1 How many stocks have data
- The research dataset includes every symbol in `source_cache.market_price_daily` with at least 252 price rows and a valid symbol, minus symbols excluded by the lifecycle (BE `platform_datasets.py:203-208`). It has **no instrument-type filter**, so ETFs and funds enter if they have prices.
- Documented size: **686 symbols**, of which **about 125 are international** (FO `docs/model-lab/research/r6-events-sessions-timing.md:255, 400`; from Linear on 03/11). The tracked universe pointer is named `tracked-675` (DO `docs/operations.md:164`).
- Entity metadata rows: 1,738. 1,038 of them have no registry match and no prices since 1 October (DO `docs/listing-lifecycle.md:27-29`).
- Ratings and scorecards cover about 676-686 symbols (FS `docs/scorecard.md:227, 263`). Capital financials cover 672 symbols (DO `docs/frontend-data-plan.md:136`).
- **The founder's "about 1000 stocks" is not supported by the repository evidence. About 686 have research-grade prices.**
- Features in the dataset: technical, cross-sectional and macro tables (BE `platform_datasets.py:41-48`). The Value and Growth families are not in the dataset (`model_lab_compiler.py:203-204`, preflight `:553-557`).

### 2.2 Sector, industry and country metadata
- `feature_store.entity_attributes_static` has `country`, `region`, `sector`, `industry`, `exchange`, `exchange_mic`, `currency`, `home_country`, `home_region` and `market_cap` (FS `sql/migrations/feature_store/V1__production_baseline.sql:247-264`).
- Sector and industry coverage after the 2026-08-08 backfill: 99.1% across the 669 symbols in the relationship map and 90% across all 1,738 entities. ETFs such as SPY, GLD and TLT are blank by design (DO `docs/thematic-sources-and-relationship-map.md:171-174`).
- `/v1/screener/rankings` already returns `sector` from that table (BE `app/scorecard_rankings.py:118, 197`).
- **The research dataset manifest keeps only `currency` and `mic` per symbol** (BE `platform_datasets.py:119-138, 267`). It has no sector, industry, country or instrument type.
- The FO ticker index item has only `symbol`, `name`, `exchange` and `hasSignals`, plus entity fields (BE `app/models.py:692-708`).
- Result: a sector or country universe cannot be resolved inside the compiler or the picker today. The data exists upstream. These attributes are current values, not point-in-time (BE `docs/model-lab-translation.md:91-97`).

### 2.3 ETFs, gold and other non-stocks
- Instrument types in the registry are `equity`, `adr`, `etf`, `country_fund`, `index_proxy` and `unknown` (DO `src/finance_data_ops/validation/ticker_validation.py:37-44`). Index proxies are SPY, QQQ, DIA, IWM, VOO and VTI; 21 country funds are listed, including VGK, EWJ and EWZ (`:46-78`; DO `providers/symbols.py:25-55`).
- **GLD has prices:** it carries a momentum-only scorecard grade (FS `feature_store/scorecard.py:517-519`). TLT is ranked in the income reading (BE `scorecard_rankings.py:15-17`). Both are among the entities with no sector (DO doc `:172`). Theme ETFs such as GDX are configured (DO `theme_etfs/config.py:165`).
- Gold spot is not among the macro series: VIX, VIX3M, VVIX, the 10Y and 2Y yields, HY spread, TED spread, CPI headline and core, UNRATE, U6RATE, ICSA, CIVPART, WTI, gasoline, natural gas and DBC (DO `providers/macro.py`).
- Whether GLD passes the dataset's 252-row and lifecycle filter is inferred, not checked against a live manifest. SPY, QQQ, VTI and IWM must be in it, because the benchmark checks require `symbol in symbols` (BE `model_lab_compiler.py:580-583`).

### 2.4 Portuguese and European listings
- Lisbon is supported in symbology: `".LS": "PT"` and `"LIS": ".LS"` (DO `src/finance_data_ops/symbology.py:15, 52`). The EU region exchanges include LIS (DO `providers/symbols.py:57-60`).
- Six Lisbon listings appear in production incident notes: COR.LS, EDP.LS, EGL.LS, JMT.LS, RENE.LS and SON.LS. The same note puts EDP.LS among the long-history listings (DO `docs/eng172-ohlc-publication.md:29-30, 120`). GALP.LS, BCP.LS and NVG.LS appear in tests and fixtures. **A Portuguese universe would be roughly 6 to 9 names.** That is thin, and the live count is unverified.
- Non-USD stocks are blocked from `outperform` against SPY, QQQ, VTI or IWM: "not quoted in US dollars" (BE `model_lab_compiler.py:519-528`). `rise` and `barrier` are not blocked by currency.

---

## 3. Pooled vs one-stock models; rotation

- **Pooled.** One model is fit per walk-forward window on every row of every entity in the window (ML `ml_lab/training/fitting.py:157-195`: `split_by_date` over the whole `ready` panel). Metrics are then reported per entity (ML `training/runner.py:822-867`, `per_entity_metrics`).
- No code path trains one model per stock. Many single-stock models means many runs.
- **A single-stock model can run today.** The compiler and the worker both accept one asset (`model_lab_compiler.py:543`; ORCH `model_lab_policy.py:227`). The K1 compiler even names the shape `single_asset_timing` (BE `model_lab_signal_compiler.py:259`).
- **Rotation (choose between assets each period): engine partly, Model Lab not at all.**
  - SL has `allocation.mode: 'top_k'` with `max_positions`, `score_column`, hysteresis, and per-asset and turnover limits (SL `strategy_lab/config.py:559-604`). Top-1 over {AAPL, GLD} is "hold whichever scores higher". The compiler never sets `allocation`, so nothing reaches it.
  - BT has only `target_exposure` and `equal_weight_active` (BT `backtest/config.py:109-113`). The compiler maps `pmode` to these (BE `model_lab_compiler.py:914-915`). With `equal_weight_active`, picks [AAPL, GLD] give independent long/flat timing per asset, splitting capital when both are on. That is not a choice between them.
  - A pooled model over a stock and gold trains one classifier on both series. Whether that is meaningful is a product and research decision.

---

## 4. Jobs (task / target kinds)

### 4.1 Engine support (ML `ml_lab/config.py:62-85`, validation `:126-272`; tasks `ml_lab/tasks.py:7-31`)
| Kind | Engine | Reachable from FO today |
|---|---|---|
| Binary up/down (`binary_forward_return`, threshold 0) | yes | **yes**, "go up" (BE compiler `:841-844`) |
| Relative binary vs benchmark (beat the S&P) | yes (`reference_price_column`) | **yes**, "outperform" vs SPY, QQQ, VTI or IWM (`:846-850`) |
| Return regression (`forward_return`) | yes | **implicitly yes**, by choosing the ridge model (`:830-834`) |
| Triple barrier, fixed % (gain before loss) | yes | **yes**, "reach a gain before a loss" (`:835-840`) |
| "Falls less" | n/a | offered, blocked `needs_decision` (`:567`) |
| 3-class neutral band `fixed_horizon_3class` | yes (`:206-215`) | no |
| Triple barrier ATR | yes (`:230-243`) | no |
| Risk events: `future_max_drawdown_event`, `future_drawdown_event`, `future_realized_vol_event`, `future_volatility_event` (severe crashes, risk-only) | yes (`config.py:156-176, 245-264`; `labels/forward_returns.py:69,112`; `labels/generic.py:389,432`) | **no** |
| Threshold / bucket / event-within-horizon / `barrier_event` | yes | no |
| Cross-sectional rank (ranking) | yes, trained as regression; `task.ranking` is "defined_not_implemented" (`tasks.py:17-18`) | no (admin-only preset) |
| Meta-label `meta_outcome_proxy` | yes | no |
| Signal / factor test K1 (no model) | ML `research/signal_test.py` | **no**, `SIGNAL_TEST_ENABLED = False`; FO has fixtures and views only |
| Rating / scorecard validation | **none anywhere** (see prior note D, §"Score validation") | no |
| Fair value (under- or overvalued) | **none**: no `fair_value` or intrinsic code in BE app, ML, SL, FS, ORCH or the registry | no |
| Rebound catcher | no dedicated label. Could be "go up" with a "pullback" condition, but `pullback` is blocked `not_available` (`model_lab_compiler.py:585-587`) | no |

### 4.2 Is there a field that names the job?
- **Registry V3:** `TaskType` = `ranking`, `direction`, `expected_return`, `risk_event`, `regime` and `portfolio`, on both `ModelFamily` and `ModelVersion` (BE `app/registry_domain/domain/enums.py:21-27`; `model.py:147, 221`). A version must share its family's task type (`model.py:286`). Composite members must share task type, horizon and universe (`composites.py:21-26, 104-106`).
  - This is the closest thing to a "job", but it applies only to registered models. A Model Lab run never registers (`model_lab_compiler.py:945`: "a Model Lab run never registers a model"), and `register_candidate` is blocked.
- **Runs:** the job is only implicit, as `public_request.sentence.does` (rise, outperform, fall-less or barrier) plus `values.label` and `bench`. There are also `strategy_family = 'model_lab.<route>'` (ORCH `:552`), the signal draft's `kind: 'signal_test'` (BE `model_lab_signal_compiler.py:110`), and `metadata.horizon`.
- **Compare does not restrict by job.** Comparability is four facts: period, snapshot, benchmark and costs (BE `app/model_lab_compare.py:1-6, 28, 209-229`; FO `lib/model-lab/compare.ts:34`). The label, the universe and `does` appear only in `config_diff`. Two runs with the same facts but different jobs (for example "go up" vs "gain before loss") are marked `comparable` and given a paired difference. Only signal tests are refused (BE `model_lab_api.py:1212`).
- **Decision needed:** a closed "job" (question) field on the draft and the run, stored at accept time. Compare, run lists and leaderboards would require the same job, and should probably also require the same universe and horizon. The registry `TaskType` enum is a starting vocabulary, but it has no "beat a benchmark", "fair value" or "rebound" kind.

---

## 5. Classification per universe

| Universe | Status | Evidence |
|---|---|---|
| **Single stock (e.g. AAPL)** | **Available now** | One asset passes the compiler and the worker (`model_lab_compiler.py:542-547`; ORCH `model_lab_policy.py:227`). No FO minimum outside fixtures. The model is still "pooled" over one series. "Outperform" works for a USD and US-calendar stock. |
| **Hand-picked list** | **Available now**, 1 to 100 tickers | `Draft.assets max_length=100` (`:267`); `MAX_STOCKS = 100` (FO). Bounded further by the shard limit: about 660 symbol-years (`platform_datasets.py:58`). Mixed currencies are blocked only for `outperform` (`:519-528`). The mixed-calendar risk comes from `calendar_symbol=entities[0]` (`:805`). |
| **Sector (e.g. tech)** | **Not yet wired** (the data exists) plus **Needs a decision** | `sector` and `industry` exist (FS `V1__production_baseline.sql:251, 260`; 99%/90% coverage). They are not in the dataset manifest (`platform_datasets.py:267`), not in the ticker index (`models.py:692-708`), and not a `Universe` value (`:35`). A user can hand-pick tech names today if there are 100 or fewer. Decisions: current or point-in-time membership, taxonomy (provider `sector` vs `industry`), and survivorship labelling. |
| **Country (e.g. Portugal)** | **Not yet wired** plus **Needs data** for depth | `country` and `home_country` exist, and MIC/currency are in the manifest. Only about 6 to 9 Lisbon names are known (DO `eng172-ohlc-publication.md:29-30`). Hand-picking `EDP.LS`-style tickers works today for `rise` and `barrier`, but `outperform` vs SPY is blocked (non-USD). A local benchmark (PSI index) is not in the data: the benchmark enum is US ETFs only (`model_lab_compiler.py:37, 90`). |
| **ETF(s)** | **Available now (by hand), with caveats** | ETFs with 252 or more price rows enter the dataset (no type filter, `platform_datasets.py:207`). A user can pick e.g. QQQ or GLD. Caveats: an ETF cannot be both the asset and the benchmark (`:504-505`); FO wording says "stocks"; instrument type is not in the manifest, so an "ETFs only" universe is **not yet wired**. Fund features (holdings, flows) are not inputs. |
| **Stock-vs-gold rotation** | **Not yet wired** (engine partly supports it) plus **Needs a decision** | SL `top_k` with `max_positions` (`strategy_lab/config.py:559-604`) is never emitted by the compiler. BT portfolio modes are only target or equal (`backtest/config.py:112`). Today [AAPL, GLD] gives two independent timing positions, not a switch. Gold is available only as GLD (or similar ETFs), not spot (macro list). Decisions: pooled model vs one model per asset vs a relative "A minus B" target (ML supports `reference_price_column`, but the compiler restricts the reference to US index ETFs, `:90, 846-850`), and cash as a third leg (blocked: "needs an interest rate", `:499`). |
| **Whole platform (about 686)** | **Needs a decision** plus a **platform limit** | The `covered`, `us`, `eu` and `apac` values exist but are blocked (`:548-549`, ORCH `:236`). The shard cap of 2000 blocks even one year of all symbols (`platform_datasets.py:58`). The current-constituent universe is survivorship-biased (presets note ENG-82, `research-market-presets.json:5`). Needs: higher run limits or a different shard grain, point-in-time membership (or a named limit), and the ranking/top-K job wired. |
| **Watchlist** | **Not yet wired** | Offered in FO (`thesis-sentence.ts:23`), blocked in the compiler (`:548-549`). It could resolve to tickers at accept time (≤100). |

---

## 6. Points to carry into the design

1. Separate the universe *rule* (single, list, sector, country, ETF set, pair or rotation, platform) from the resolved tickers. Store both. Today only the tickers and their hash are stored.
2. The hard ceiling is the shard and row budget, not the 100 cap. The UI should show symbol-years, or block early.
3. Add a closed job field before building any run list or compare. Today's compare would put "go up" next to "gain before loss".
4. Without new engine work, the following jobs are wireable from ML labels: crash and risk events, 3-class, ATR barrier, ranking. These have nothing in any repo: fair value, rating validation, a real rebound label.
5. Unverified: the live symbol count (686 is from a 03/11 doc), whether GLD and the Lisbon names are in the current manifest, and how the snapshot aligns calendars for mixed-exchange lists.
