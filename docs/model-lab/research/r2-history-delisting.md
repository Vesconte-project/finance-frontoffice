# R2: price history in the shards, and sources for delisting data (2026-12-02)

Read-only. Code and configs only: no production data, no manifest read. Web sources are dated where the page showed a date.

## Part 1. How many years of history per asset

### What the code says

| Fact | Evidence |
|---|---|
| Nothing in the code caps stored depth. A new ticker is onboarded with a **full-history** request from `1900-01-01`, so the stored depth is the provider's whole history, from IPO | `finance-data-ops/flows/prefect_dataops_daily.py:80` (`DEFAULT_TICKER_BACKFILL_START_DATE = "1900-01-01"`), `:222-233`; deployments `ticker-onboarding`, `ticker-backfill` in `prefect.yaml:265-292` (`start: null`) |
| The daily flow only extends it: window `lookback_days` 400 (`DATA_OPS_LOOKBACK_DAYS`), and a full-history re-fetch from the stored minimum when a revision is detected | `settings.py:71`, `prefect.yaml:121-123`, `refresh/market_daily.py:160-170` |
| The provider is Yahoo through `yfinance`, `auto_adjust=False` | `providers/market.py:108` |
| Publication takes every symbol with at least **252 price rows** (one year) and stores one shard per table × symbol × year; the manifest records `rows` and `first` (first price date) per symbol | `finance-backend/app/platform_datasets.py:50,196-205,261` |
| The feature tables are the limit: the documented full rebuild is "680 companies × 2,520 sessions" (10 years), and the repair commands use `start=2017-01-03` | `finance-feature-store/docs/operations/adjusted-price-features.md:88-99,148` |
| The Model Lab asks for 1 to 10 years (`history`, default 3) and then uses the **common** history: the first day on which every chosen symbol *and the benchmark* has prices. One short-lived ticker shortens the whole run, with the warning "Only N years of history are available; the test uses all of it." | `finance-backend/app/model_lab_compiler.py:55,215-219,399-404`; same rule at `platform_datasets.py:273-277` |
| Older docs mention a preset start of 2016-01-04 (`us-large-30`), about 10.7 years to the 2026-09-29 test cutoff | `configs/research-market-presets.json`, `docs/model-lab-translation.md:156`, `tests/dataset_fixtures.py:21` |
| Benchmarks are old ETFs (SPY 1993, QQQ 1999, IWM 2000, VTI 2001, *general knowledge*), so they never bind | `model_lab_compiler.py:86` |

### The numbers, with the unknown named

- **Price shards: from the first Yahoo price, per asset.** An established large cap: 10 years or more. A recent IPO: only since its listing. A symbol under one year is not published at all.
- **Feature (technical) shards: about 10 years at most** (2,520 sessions, rebuild start 2017 in the documented commands), and the compiler cap is 10.
- **Warm-up costs the first year.** `sma_200`, the 252-day z-scores and `dist_sma_200` are null for the first 200-252 sessions of each symbol (`features/technicals.py:362-365`, `rolling(200)`; z-scores at the `z_ret_*_252` columns). Count on **about 1 year less than the history** for model rows.
- **Not known from code:** the actual `first` date per symbol in the latest published manifest, and whether the feature tables were really rebuilt from 2017. These are the one read plan risk 2 asks for. I did not run it (no production read). It needs: from the manifest, `symbols[s].first` for the Model Lab universe, aggregated as a count by years of history (0-1, 1-3, 3-6, 6-8, 8-10, 10+). Counts only, no values.

### What this means for decision 3 (hold-out, 6 years)

| Chosen assets' common history | After ~1 year warm-up | Default train 504 days (2 years) | Left for tuning folds + hold-out |
|---|---|---|---|
| 3 years (today's default) | 2 | 2 | **0**. No hold-out is possible, as the survey says |
| 6 years (decision 3 floor) | 5 | 2 | **3 years** (e.g. 2 tuning, 1 hold-out) |
| 8 years | 7 | 2 | 5 years |
| 10 years (cap) | 9 | 2 | 7 years |

- **6 years works, with little room.** One year of hold-out and two of tuning folds. If the user picks a train window of 4-5 years (the parameter allows 2,520 days), 6 years is not enough. The quote or the compiler should compute "years needed" from the draft, not use a fixed 6.
- **The binding symbol matters more than the rule.** Any chosen ticker listed under about 7 years ago (post-2019 IPO) makes the hold-out impossible for that run. Plan the message "AAA has 4 years of data, so a hold-out is not possible; remove it or accept a run without one", from the manifest's `first`, shown in the composer before the quote. This is already the `_first_day` logic; it needs to be surfaced per symbol, not only as a total.
- Survivors only: tickers that have 10 years today are survivors by definition (survey ENG-82 note). Long history and survivorship are the same limitation here.
- Test (falsifiable): from the manifest counts, if fewer than about half of the symbols users are likely to pick (large and mid caps) have 7+ years, decision 3's default needs a different design than "6 years".

## Part 2. Delisting dates and terminal returns (B4.5)

### What we have today

| Source (data-ops) | What it gives | Delisting use |
|---|---|---|
| Yahoo Finance via yfinance (prices, `close` and `adj_close`) | Daily prices for symbols that Yahoo still serves | Delisted tickers are often not served; no delisting event or reason. The community notes this: "When Yahoo Finance doesn't have de-listed tickers needed" (R-bloggers, 2021). Our engine drops a name with no forward price and records no terminal return (survey, `returns.py:89`) |
| Tiingo (key held; used only for fund distributions and an EOD check) | EOD prices; its docs say delisted data is supported "for tickers that have not yet been recycled" and symbology for delisted tickers is still being expanded (api.tiingo.com docs, undated) | Possible, partial, not tested by us |
| FMP (earnings shadow only) | A "delisted companies" list with symbol, exchange, IPO date, delisted date; no reason in the standard endpoint (FMP docs, undated). Whether its price endpoints cover delisted symbols was not shown | Dates only |
| SEC EDGAR, FRED | Filings, fundamentals, macro | Form 25 filings carry exchange delisting notices (general knowledge, not verified tonight) |
| Own lifecycle registry | Suspensions, with reasons (`provider_unavailable`, etc.) | **No delisting date, last session or listing date exists** (`finance-backend/docs/listing-lifecycle-publication.md`, "Dates", gap 3 deferred) |

### External options

All figures from the vendor's own page unless marked. Read 2026-12-02.

| Source | Delisted coverage | Delisting dates and reasons | Terminal return | Price | **Licence for a company that shows results to paying users** |
|---|---|---|---|---|---|
| **Sharadar** (Nasdaq Data Link): Core US Equities Bundle | Active and delisted US securities; prices since Dec 1997, actions since Jan 1998, tickers since Jun 1990 (sharadar.com/bundle, ©2026) | ACTIONS table: "delisting dates, delist reasons, acquisition counterparties"; TICKERS has `lastpricedate` and an `isdelisted` flag | **No** return field. Last price is read from the price table on `lastpricedate` | Prices full history $39/month or $299/year; bundle full history $69/month or $499/year (sharadar.com/llms.txt) | **Personal, non-professional use only; company use excluded; commercial users email for other terms** (sharadar.com/terms). Price of the commercial terms: unknown |
| **Norgate Data** | Platinum (daily to 1990) and Diamond (to 1950) include delisted securities | Not stated on the page | No | Not stated on the pages read (a 12-month figure of USD 787.50 appears on the packages page but its tier is unclear) | **"No commercial use"; one individual licensee; no redistribution** (EULA dated 2026-11-29). Not usable |
| **EODHD** | 12,000+ delisted US tickers from Jan 2000. Delisted after 2018: EOD, fundamentals, dividends and splits; before 2018: EOD only | `delisted=1` in the exchange list; a `delisted` date | No | EOD plan EUR 19.99/month (pricing page; a promotion on it had ended) | Packages are "personal use only"; commercial needs a quote; display rights not stated |
| **Massive (ex-Polygon)** | Delisted tickers kept, marked inactive (`active=false`); history kept as published | `delisted_utc` on the ticker record; no delisting event | No ("nothing after the last trading day") | Not stated on the page read | Not stated |
| **CRSP** (via WRDS) | The reference US dataset | Delisting codes and dates (`DLSTCD`, `DLSTDT`) | **Yes: `DLRET`**, with gaps. CRSP leaves many performance-related delisting returns missing; the literature imputes them: -30% (Shumway 1997, J. Finance, NYSE/AMEX) and -55% for Nasdaq performance delistings (Shumway and Warther 1999, J. Finance) | Not found | Access is by institutional licence for research and teaching ("commercial use is prohibited" at a university library page). A commercial route may exist; no price found |
| **SEC EDGAR Form 25** (free) | Notices of removal from listing, per filer | Date, exchange; no reason that is clean | No | Free | Public data. Needs mapping tickers to filers. I did not verify field coverage tonight |

Sources: [Sharadar llms.txt](https://sharadar.com/llms.txt), [Sharadar bundle](https://sharadar.com/bundle), [Sharadar terms](https://sharadar.com/terms), [Norgate subscribe](https://norgatedata.com/subscribe), [Norgate EULA](https://norgatedata.com/subscribe/eula.php), [EODHD delisted](https://eodhd.com/financial-apis/delisted-stock-companies-data), [EODHD pricing](https://eodhd.com/pricing), [Massive on delisted tickers](https://massive.com/knowledge-base/article/what-does-polygon-do-with-delisted-tickers), [Tiingo symbology appendix](https://api.tiingo.com/documentation/appendix/symbology), [FMP delisted companies](https://site.financialmodelingprep.com/developer/docs/delisted-companies-api), [Shumway 1997](https://ideas.repec.org/a/bla/jfinan/v52y1997i1p327-40.html), [Shumway and Warther 1999](https://ideas.repec.org/a/bla/jfinan/v54y1999i6p2361-2379.html), [R-bloggers 2021 on Yahoo](https://www.r-bloggers.com/2021/08/when-yahoo-finance-doesnt-have-de-listed-tickers-needed/amp/).

### The finding that decides

**Almost every low-cost source is licensed for personal use only.** Vesconte is a company showing derived results to paying users, so the first action is a commercial licence, not an integration. This is also true of the source we run today: Yahoo's data via yfinance is a consumer data service whose terms limit commercial use (general knowledge, **not checked tonight**). It goes in the counsel list (R3).

### Recommendation

1. **Source: Sharadar (Nasdaq Data Link), under a commercial licence.** Reasons: it is the only low-cost option whose documentation names delisting dates, reasons and acquirers; it is a bundle with prices from 1997 (enough for the 6-10 year histories above), a tickers table with `lastpricedate`, and its retail list price is $499/year for full history (the commercial price is not known and may be many times that). It is US only, which matches the one universe the Model Lab can use first (`us`). The licence price is unknown, so this is a recommendation to ask, not to buy.
2. **Fallback: EODHD commercial quote** (delisted flag, EOD back to 2000, dividends and splits after 2018); decide when both quotes are in.
3. **Terminal return: build it, label it, never default it to zero.** No vendor gives it except CRSP. Rule for data-ops gap 3:
   - Acquired (cash or stock deal): the last close is within a few percent of the deal value; terminal return after the last close = 0, recorded as `observed`.
   - Performance-related (bankruptcy, liquidation, failed listing standards): impute -30% (NYSE/AMEX) or -55% (Nasdaq) after the last close, recorded as `imputed` with the cited source, as in Shumway; shown as an assumption in the data block.
   - Unknown reason: treat as performance-related for the bias test, and say so.
   - Stored per symbol: `delisted_at`, `delist_reason`, `last_price_date`, `terminal_return`, `terminal_return_basis ∈ {observed, imputed}`, `source`. Point-in-time membership of an index stays out: no source today.
4. **Scope (B4.5):** S now = write the licence enquiry to Sharadar and EODHD, and the schema above in data-ops (no code beyond a migration proposal). L later, after a licence and after decision 5 on legal. Cross-sectional work (Phase 6) waits for it.
5. **Cheapest check before paying:** with a trial or sample, take 20 known delisted tickers (acquisitions, bankruptcies, a Nasdaq failure) and test that dates, reasons and the last price match EDGAR Form 25. If more than 2 of 20 mismatch, the source is not good enough to build on.

## What I did not do

- No manifest or production read; no query run.
- No vendor trial or call; every figure above is from a vendor page or a search snippet and can change (dates in the cell notes).
- CRSP commercial pricing: not found.
