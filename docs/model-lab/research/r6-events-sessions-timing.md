# R6: events, sessions and timing. When information arrives, when a person can act, and whether it is still worth it

Written 2026-12-04 by a research sub-agent (Fable 5.2, high effort) for ENG-259 and ENG-339, unit `eng259/r6-events-sessions/r1`. Follows [`r5-reuse-without-overfitting.md`](r5-reuse-without-overfitting.md). Research and framing only. No code changed.

**The question.** The founder (04/12, paraphrased by the coordinator): the platform trains and judges on daily bars only, and a lot happens inside a day. An earnings release after the close, a dividend, dramatic news, a gap at the open, a move before or after the regular session. A model can judge stocks well and still be useless if its alert comes too late. The model cannot know what a release will say. It can help a person decide, after the move, whether the stock is still worth buying or selling. He wants this designed now, while the Model Lab is being built.

**What this note is not about.** Minute-by-minute trading models. Full intraday bars are one staged option in §6, with its cost. They are not the goal.

**The answer in one paragraph.** Every fact has two times: when it became public, and the first moment a person could act on it. Today the chain stores only dates, so it cannot tell a release at 07:00 from one at 16:05, and its default settings trade two sessions after a value is measured. The fix is not more bars. It is three small things: an instant and a "known at" on every event, a calendar that knows the parts of a day, and returns split at the open. With those, the daily data we already hold answers most of the founder's question, including "is it still worth it after the move". The data that is missing is narrow: release times, and a few prices around events outside the regular session. Each step adds trials and new ways to look ahead, so each ships behind a guard, and the truncation proof of R5 (G0) is extended from days to instants.

## 0. Coverage

| Read | What |
|---|---|
| In full | `README.md`, `plan.md`, `frame.md`, R4 and R5 in this folder. Linear ENG-222 with its comment and its project description. ENG-339: the description and the 13 newest comments (03/12 23:44 to 04/12 00:50 UTC). ENG-259: every comment of 03/11 from 11:43 to 17:56 UTC (server answers, shards, execution architecture, model types, composition, reuse). finance-feature-store `contracts/feature_timing.py`, `features/earnings_model_inputs.py`. finance-ml-lab `timing/decision_time.py`, `timing/events.py` |
| In part | ENG-339: the other 41 comments were searched for timing, events and the Phase 4 decisions, not read. ENG-259: the later 03/11 comments (sliders, investigation (f) to (n), hold-out on submit, live places, the server agent's answers of 19:43) were searched and the matching passages read; nothing after 03/11 was read. finance-backend `model_lab_timing.py` (all but the row-count half), `model_lab_compiler.py`, `platform_datasets.py`, `configs/research-market-template.json` (timing, calendar, execution and label parts). finance-backtest `engine/returns.py`, `market_data/prices.py`, `config.py`. finance-ml-lab `timing/pit.py`, `timing/release_calendar.py`, `labels/` (signatures). finance-feature-store `features/availability.py`, `contracts/feature_availability.py`, `features/earnings_events.py`, `snapshots/availability.py`. finance-data-ops `providers/earnings.py`, `providers/market.py`, `exchange_calendar.py`, `release_calendar.py`, `publish/trading_calendar.py`, the `shadow/` modules for SEC filings, FMP earnings, investor events, dividends and corporate actions, `prefect.yaml`, the `source_cache` baseline migration. Team Skills selected `prior-art-before-design` and `topic-investigation-depth`; I applied their rules from the selector's descriptions and did not open their files in this session |
| Not read | Notion. finance-strategy-lab beyond one search. The orchestrator beyond one search. `ia-and-checks.md`, `repo-survey.md`, `old-frontend-lessons.md`, R1 to R3. `CALENDAR_CADENCE_PLAN.md` in data-ops. Production state: every count below comes from Linear comments, not from a query |

**How claims are marked.** *(read)*: I read the code. *(Linear)*: a measurement recorded in an issue. *(searched)*: checked by web search today; the source is in §7. *(memory)*: from memory, not checked today. *(judgment)*: my reasoning. Nothing was run.

## 1. What we have

### 1.1 Prices and the unit of time

| Fact | Detail | Mark |
|---|---|---|
| Bar | One row per stock and day: `open`, `high`, `low`, `close`, `adj_close`, `volume`. Fetched from Yahoo with `interval="1d"`. Yahoo's daily bar covers the regular session *(memory)*. No bar is finer than a day | read |
| Opens are stored | The backtest can already trade at the open, and it scales the raw open onto the adjusted series. So the return of a day can be split at the open today, with no new data | read |
| Unit of time | The engines shift features and trades by rows of the stock, never by calendar days. The backend's timing block already calls them sessions | read |
| Execution modes | The compiler offers `signal_close`, `next_close` and `next_open`. The default is `next_close`. The backtest also knows `signal_open` and counts it as a look-ahead, because a date cannot prove a value was known before that day's open | read |
| Decision time | ml-lab turns a date into an instant with three fixed clocks in New York time: 00:00 (`observation_timestamp`, the template's value), 09:30 (`bar_open`), 16:00 (anything else). The clocks ignore half days, when the close is at 13:00 | read |
| "Available at" | The feature store stamps every price-derived feature with `<feature>__available_at`. The stamp is the row's date, not a time. The policy name is `same_day_after_close` | read |

**Finding A: the strict availability check cannot see inside a day.** The stamp is a date and the decision instant is 00:00 of the same date. So a value that exists only after the close passes a check that asks "was it known by the decision?". What really protects a run today is the feature lag of at least one row, not the stamp *(read, judgment; not run)*.

**Finding B: by default, the chain acts two sessions after it measures.** The compiler forces `lag ≥ 1`, and the default execution is `next_close`. A value measured at the close of day 0 is used at the decision of day 1 and traded at the close of day 2. With `next_open` it trades at the open of day 2. The feature store's own contract says a close-derived value needs no lag for `next_open` or `next_close`. So one of the two sessions may be a safety margin that nobody chose on purpose *(read, judgment)*. This is the founder's "alerts too late" measured in our own settings. The test is in §7.2, idea I5.

### 1.2 Events

| Event | Source | Resolution of "when" | What is missing | Mark |
|---|---|---|---|---|
| Earnings (dates, EPS, revenue, surprise) | Yahoo through yfinance, into `source_cache.earnings`. History since 1998 in 667 symbols | A date. `earnings_time` is free text. The provider code takes the date and the clock from the instant converted to UTC | No time on 82% of the events of 2025 and 2026 (ENG-222). The server agent measured a time on about 4% of events in earlier years and on 19% in 2026. The zone is not stored. The local date can differ from the UTC date for Asian listings | read; Linear (ENG-222, 03/11) |
| Earnings, the same table as vintages | One row per collection day (`report_date`) for each event. ENG-222 calls these duplicates | The collection day | Nothing reads them as history. The canonical table keeps `known_at` as a date | read |
| Earnings, second provider | FMP, shadow only | A date. The module records "before/after market not provided by source" | No time either | read |
| SEC filings | EDGAR submissions, shadow only, run by hand | `acceptance_datetime`: the second at which EDGAR accepted the filing | Recent filings only. The item list (2.02 is the earnings release) is not kept. Not scheduled | read |
| Dividends and splits | Yahoo series through the fundamentals refresh, as provider observations. 46,133 events in 345 symbols since 1962 | `ex_date`. `declaration_date` in 357 events only. `known_at` is a date | The announcement moment. Currency in about half | read; Linear (03/11) |
| Macro releases | `release_calendar` with a scheduled release instant in UTC (08:30 New York by rule) | An instant | It is the one place where a time is already part of the contract. It is a scheduled time, not an observed one | read |
| News | None | n/a | No source of dated headlines exists | read |
| Guidance, investor events, capital events | Shadow modules; the investor-event source list is empty | Varies | Not in use | read |

### 1.3 The calendar

`source_cache.calendars` has one row per exchange and session with `is_trading_day` and `is_half_day`. It has no opening or closing time and no session outside regular hours. Nasdaq codes map to the New York calendar. A run takes its calendar from its first ticker in sorted order *(read)*.

### 1.4 What a Model Lab run can see

| Fact | Detail | Mark |
|---|---|---|
| Dataset tables | Daily prices, technical features, cross-sectional features, macro features. No event table and no calendar table reach the worker | read |
| Earnings as an input | The composer's "companies just after earnings" is blocked: "needs a column the data does not have yet" | read |
| Rule in force for earnings | Since 03/11: labels and inputs use a two-day reaction window (close of D−1 to close of D+1) and no input from day D itself, until ENG-222 is solved | Linear |
| Timing contract (B4.2, backend #149) | Per input: measured (a convention: the row's close), published (always null, `availability_not_exported`), used and traded in sessions | read |
| Labels | Forward returns already accept an entry price column different from the exit column. An event-relative entry needs no new arithmetic in ml-lab | read |
| Nightly cycle | Feature build ends about 01:30 to 01:50 UTC. The 03/11 proposal: shards at about 04:00, inference for watched models from 04:15 to 07:00 UTC, before the European and American opens | Linear (03/11) |
| Alerts | Not built. Planned in Phase 6, with "each prediction's inputs-known-at time" already on the record-now list | read (plan) |

### 1.5 What is missing, in one list

1. The instant of a release, with its zone, and how sure we are of it.
2. "Known at" as an instant, for events and for features.
3. The parts of a trading day in the calendar: opening and closing times, half days, the sessions before and after.
4. Events inside the research dataset.
5. Any price outside the regular session.
6. A declared bar frequency and session on the dataset and on the run.
7. News.

## 2. Sessions, with the data we already hold

### 2.1 Split each day at the open

For each stock and day, on the total-return series:

- **Overnight return** = open of D ÷ close of D−1 − 1. It holds everything that arrived between two regular sessions: releases after the close and before the open, and the weekend.
- **Session return** = close of D ÷ open of D − 1.
- They compound to the close-to-close return the engines use today.

The backtest already loads the scaled open when the execution mode needs it *(read)*. Exporting both parts for every day is an engine change with no change to the compiled job.

Three uses, in order of risk:

| Use | What it gives | Risk |
|---|---|---|
| **Analysis on the run page** | "Where did the return come from": overnight against session, as two bars per year and one line each on the equity chart | None if nothing can be picked (§4, guard GT9) |
| **Input** | Yesterday's gap and yesterday's session return as two features instead of one daily return | The gap of day D is known at the open of D. It is safe for a decision at the close of D or later, and a look-ahead for a trade at the open of D |
| **Label** | "Rises from the next open" instead of "from this close" | Changes what is traded; needs the entry anchor of §5 |

Known from the literature: for many strategies the two parts have opposite signs. Momentum earns overnight, most others during the session (Lou, Polk and Skouras, 2019) *(searched)*. A daily backtest hides this, and a result earned overnight is hard to capture, because it means buying at the close and selling at the open, twice the auction cost every day.

### 2.2 Weekly and monthly views

A weekly or monthly bar is built from daily rows. Its "known at" is the close of its **last session**, taken from the calendar, not the Friday or the month's last calendar day. A weekly decision trades at the next session's open or close, and the weekend sits in the overnight part. Horizon and lag are then counted in bars of that frequency. The anchor (week ending Friday, or any other day) is a setting, so each anchor tried is a trial (§4, GT10).

### 2.3 Event-relative windows

Number sessions relative to the **reaction session**: the first regular session whose open comes after the release.

| Window | Sessions | What it measures |
|---|---|---|
| Before | −10 to −2 | Run-up, positioning, leaks |
| Reaction | −1 close to 0 close, split into the gap (overnight part of session 0) and the first session | The move nobody could trade without being positioned before |
| Early after | +1 to +5 | Fast drift or reversal |
| After | +1 to +21 and +1 to +63 | Slow drift |

With a release time, session 0 is exact. Without one, the reaction is one of two sessions, and the 03/11 rule applies: a two-day reaction window, and "after" starts one session later.

The same numbering serves ex-dividend dates (session 0 is the ex-date, known in advance) and, later, news (session 0 from the headline's instant).

On the run page this is one more cut of "where did the return come from": the share of the strategy's return earned inside reaction windows, in the sessions after them, and on days with no event near. A strategy that earns everything inside reaction windows is a bet on being positioned before releases. That is a different thing from a strategy that earns after them, and today the two look the same.

## 3. Event-driven research done right

### 3.1 The first tradable moment

Times in New York. "Nightly" is today's cycle: one run after the close.

| Release | Example | Which daily bar holds the reaction | First tradable moment, regular hours only | With access outside regular hours | With today's nightly cycle |
|---|---|---|---|---|---|
| Before the open | 07:00 on D | The open of D already holds the gap | Open of D (auction) | Minutes after 07:00, in the pre-market | No alert can exist before the run after the close of D. First action: before or at the open of D+1, one full session late |
| During the session | 11:00 on D | Inside D | Minutes later | Same | Open of D+1 |
| After the close | 16:05 on D | D holds nothing. The open of D+1 holds the gap | Open of D+1 | Minutes after 16:05, in the post-market | The run after the close of D sees the release only if the event table was refreshed after 16:05. Then the alert can arrive before the pre-market of D+1. The post-market price is unknown to us |
| Unknown | n/a | D or D+1 | Open of D+1, assuming the worst | Not usable | Open of D+1 |

Two things follow.

- **The cycle, not the bar, sets the latency today.** One run per night means a before-the-open release is acted on a session late, whatever the bar size. An extra run after the close and one before the open would do more for timing than minute bars *(judgment)*.
- **After a release after the close, the alert can be on time but blind.** The person gets it before the next pre-market, but the model has not seen the post-market price. It cannot say how much of the move is already gone. That is the exact data gap: one or two prices outside the regular session per event (§6, stage 2).

### 3.2 "Is it still worth it after the move"

Stated as a research question with fixed parts:

- **Event** e, with release instant t and first tradable moment τ. τ depends on the release part, on the alert's latency and on the person's access (regular hours only, or extended).
- **The move** = price at τ ÷ last regular close before t − 1. Nobody who waited for the alert earns it.
- **What is left** = return from τ to τ + h sessions, less the benchmark over the same sessions.
- **The question:** given the move, the surprise and what was known before, what is the distribution of what is left? Positive after a rise is drift. Negative is reversal.

The label is "what is left", measured from τ. The move may be an input, under one rule that is easy to break:

> **An order sent into the opening auction does not know the opening price.** A rule that conditions on the gap can enter only after the open has printed. With daily bars the earliest honest entries are the close of the reaction session, or the next open. Entering "at the open, if the gap is above 5%" is a look-ahead unless a pre-open indication is stored.

So with daily data the question is answered one session part late, and the value of finer data is measurable before buying any: what share of what is left is earned in the first session after the gap (§7.2, idea I4).

What to expect. Post-earnings drift is one of the oldest results in the field (Ball and Brown 1968; Bernard and Thomas 1989) *(memory)*. Recent work finds prices now absorb the surprise on the announcement day, with no drift in large stocks since about 2006 (Martineau 2022) *(searched)*; other recent papers disagree, and the difference comes mostly from design choices such as dropping the smallest stocks *(searched, from a secondary summary)*. Our universe is large covered stocks chosen by the user. The honest prior is: little is left on average, and whatever is left is conditional. The screen must be built for "nothing left" as a normal answer.

### 3.3 The alert's latency is part of the evidence

A backtest may only assume an alert the platform could have sent. Three declared numbers, fixed in the definition hash like any assumption (R5 P2):

1. **Data latency:** when the fact was in our tables (its "known at"), not when it happened.
2. **Run latency:** when the run that uses it finishes. Today: the nightly cycle.
3. **Human latency:** zero, or "next session part". Never tuned.

τ is computed from these and from the calendar. The stress family gets one more scenario beside "one day late": one session part late (open to close, close to next open). The slope of the result against latency is the value of speed, and it is the number that says whether a faster cycle or finer data is worth paying for.

For the live path (Phase 6) each alert stores three instants: inputs known at, sent at, first tradable at. Live history cannot be restated, so these belong on the record-now list before the first alert is sent.

## 4. Overfitting and leakage

Extends R5's map. "M" is mechanical, "D" is disclosure.

| # | Path | Guard | Type | Today |
|---|---|---|---|---|
| T1 | **An event time is missing or wrong.** A release after the close dated D is used as known during D | **GT1.** Every event carries a release part (`before_open`, `during`, `after_close`, `unknown`) and a resolution (`instant`, `part`, `date`). `unknown` is treated as after the close: first use at the next open. No input from the reaction session without an instant. The run page counts events by resolution | M + D | The 03/11 rule (two-day window) covers earnings. Nothing enforces it in code, because no event reaches a run |
| T2 | **The day boundary.** The provider code takes the date from the UTC instant. For an Asian listing the UTC date and the exchange's date differ | **GT2.** Store the instant in UTC with its source zone. Derive the session from the exchange calendar, never from a date cast. Test with one Asian and one American symbol | M | Open *(read)* |
| T3 | **A date or time is revised and the new value overwrites the old.** A feature such as "days to next earnings" then knows a schedule that did not exist yet | **GT3.** Keep every vintage with a "known at" instant. Compute inputs as of the decision. The receipt carries the event data cutoff. Proof: G0-T below | M | The vintages exist by accident (one row per collection day). `known_at` is a date. Nothing reads them as of a day |
| T4 | **Actuals sit on the event's row and date,** though we collected them hours or days later. Backfilled history has no vintage at all | **GT4.** "Known at" is our collection instant. Rows with no vintage are marked `backfilled` and usable only from the session after the latest possible release | M | Open |
| T5 | **The estimate on the row is the last consensus,** not the one known before the release | Same vintage rule; a surprise computed from a backfilled estimate is marked | M + D | Open |
| T6 | **Clock assumptions.** 16:00 and 09:30 are wrong on half days and will be incomplete under 23-hour trading | **GT6.** Session times come from a versioned calendar. The calendar version is on the receipt | M | Open *(read)* |
| T7 | **Survivorship around events.** The universe is today's picks. Events of delisted or acquired companies are absent. A company that stops paying leaves no row: the event is the absence | Named limit on screen. A coverage series: events per symbol and year against the expected count. Event studies across a universe stay blocked until B4.5 (delisting data) | D | `picks` limit shown; no event coverage |
| T8 | **The timing of an event is itself news,** and a schedule revision is public. Used as of its vintage it is a legitimate input (§7.2, I1). Used from the final table it is T3 | GT3 | M | n/a |
| T9 | **Choosing the event window after seeing results** | **GT9.** Windows come from a fixed, versioned list (§2.3), drawn all together; no control makes one the headline (R5 G6). A custom window is a counted trial in the same family: the family key (assets, label, input family) does not hold the window, so it cannot reset the ledger *(read)*. A range view over the window is capped at 15 points and counted when served (R5 D3) | M | n/a |
| T10 | **More sessions and frequencies mean more trials.** Three execution modes, two or more session parts, three bar frequencies, several windows | **GT10.** Roles decide (R4 §5.3). Execution part and latency are assumptions: shown as a surface, the declared one is the headline. Bar frequency, entry anchor and window are hypothesis or decision settings: each distinct served result is a trial (R5 G1, D5), judged by the joint bar of G2. The base variant is declared before any result (G3) | M | G1 and G2 are not built yet |
| T11 | **Events cluster.** Earnings fall in the same weeks, so 400 events are far fewer than 400 independent observations | Effective n by release date; resampling in blocks of synchronised dates, as B4.1c already does | M | The synchronised null exists in ml-lab #21 and #25 |
| T12 | **The label starts before the alert could exist** | **GT12.** Label start ≥ τ, with τ computed from the declared latencies and the calendar. The stress "one part later" is always shown | M | n/a |
| T13 | **A release part inferred from the price reaction** (which session had the gap) is used as if it had been known | The inferred part is for analysis and for auditing a source only. It never feeds a timestamp a model reads (decision R6.7) | M | n/a |
| T14 | **The hold-out boundary cuts an event window.** The window's label reaches into sealed days | Purge by the window's end on the public side. The boundary is an instant: a session close | M | The hold-out is by date (#162) |
| T15 | **Prices outside the regular session are thin.** A last trade of 100 shares is not a fill | Results that execute outside regular hours are marked "indicative". A snapshot needs a minimum volume. The overnight session takes limit orders only *(searched)*, so a fill is an assumption to state | D | n/a |

### 4.1 G0 extended to instants (G0-T)

R5's G0: cut the data at day D; every public output up to D must be equal, byte for byte.

**G0-T:** cut every input at an instant T. Keep a price bar only if its close instant ≤ T. Keep an event vintage only if its "known at" ≤ T. Every public output stamped before T must equal the full run's.

| Choice of T | What it catches |
|---|---|
| A session close | Everything R5's G0 catches |
| Between a close and the next open (18:00) | A release after the close dated D that changes D's row (T1). This is the live case with daily bars |
| Before an open (08:00) | A before-the-open release, or the day's gap, used at that open |
| On a half day, after 13:00 | Clock assumptions (T6) |
| The instant before a vintage changes | Revisions read too early (T3, T4, T5) |

Two companions:

- **Planted event.** A synthetic release stamped after the close and dated D, with a large effect, is added in dev. D's prediction must not move. It extends the planted future input of Phase 4.
- **Vintage replay.** Build the event inputs as of each day, and again from the final table. Report the count of rows that differ. Zero is the pass. The old repo reported audits this way ("4,020 tests, 0 differences"), and it is cheap.

G0-T needs every row to carry a "known at" instant. That is why §5 comes before any event input.

## 5. Contracts: make them frequency- and session-aware now

Cheap now, expensive later. "Job" says whether the compiled job changes (the B0.4 rule: export the vectors, run the orchestrator's policy tests against them, worker first).

| # | Change | Repo | Job | Binding or migration | Note |
|---|---|---|---|---|---|
| C1 | **The dataset declares its bars.** Each dated table in the manifest gets `bar: {frequency: "1d", session: "regular", close: "official"}` and the calendar version | backend (`platform_datasets.py`); orchestrator reads it | No (manifest only), if the worker ignores unknown manifest fields: check first | A new publication; the dataset sha changes as on any publication | Then a second frequency is a second table, not a rewrite |
| C2 | **The run declares its unit.** `run_facts` gains `bar_frequency`, `session`, `time_unit: "session"` | backend, orchestrator | **Yes** | Worker binding | Ride R5 unit 7's contract round. One round, not two |
| C3 | **Horizon and lag are counted in bars, and say so.** Do not rename `horizon_days`, `feature_lag_days` or `signal_to_return_lag_days`: four repos and a binding for a name. Declare the unit beside them (C2) and serve `*_sessions`, as the timing block already does | none | No | None | A rename can wait for the first non-daily run |
| C4 | **Timing contract v2.** Each stop (measured, published, used, traded) carries a session offset, a session part (`pre`, `open`, `regular`, `close`, `post`, `night`), and an instant with its resolution when known. `published` is filled for event inputs from "known at". A new `alert` stop holds the three latencies of §3.3 | backend (`model_lab_timing.py`), frontoffice | No | Release only. The frontoffice must accept `version: 2` before the backend serves it (README rule 3) | Extends B4.2. Read-time only |
| C5 | **"Available at" becomes an instant.** For a close-derived feature it is the session's close from the calendar, so half days are right | feature-store, ml-lab (`timing/pit.py`) | No | Worker binding | Proof: every bundle member byte-identical before and after, then G0-T |
| C6 | **Decision time from the calendar.** Replace the fixed 09:30 and 16:00 with a lookup; add policies for the session parts | ml-lab | Only when the template's policy value changes; then **Yes** (new template sha) | Binding | First ship the lookup with the same answers on normal days |
| C7 | **The calendar has times and parts.** Per exchange and session: regular open and close instants, early close, and a small versioned table of the parts outside regular hours with the date each takes effect | data-ops; source_cache migration | No | **Migration** (finance-infra registration, server agent) | 23-hour trading makes a second version (§6.1) |
| C8 | **One event table in the dataset.** `symbol, event_type, event_id, session_date, released_at, release_part, time_resolution, known_at, source, supersedes` | data-ops, feature-store, backend (`TABLES`), orchestrator | **Yes** (dataset selection) | Migration and binding | The canonical earnings table already has most columns; `known_at` must become an instant. Same contract round as C2 |
| C9 | **The label has an entry anchor.** `entry: row_close`, `next_open` or `event_first_tradable`, with the price column | backend compiler, ml-lab | **Yes** | Binding | ml-lab already takes an entry price column |
| C10 | **The backtest exports both parts of each day** (overnight, session) and loads opens for every mode | backtest, orchestrator export | No | Binding | Additive bundle member. Proof: existing members byte-identical |
| C11 | **The durable record keeps the facts.** `bar_frequency`, `session`, timing version, calendar version, event data cutoff per variant | backend | No | **Migration.** Ride R5 unit 3's | Cannot be added later for old runs |
| C12 | **The ledger keeps the window out of the family key** and records the window, anchor and frequency per trial | backend | No | Same migration as C11 | Already true of the key; this fixes it as a rule |
| C13 | **Alerts store three instants** (inputs known at, sent at, first tradable at) | backend, Phase 6 | n/a | Phase 6 | Add to the plan's record-now list |

The cheap half, which closes no door and can start now: C1, C3, C4, C11, C12. The contract round (C2, C8, C9) should be the same round as R5 unit 7, which already carries the market-context column that B2.8 needs.

## 6. What extended hours and intraday would require

### 6.1 What Nasdaq actually announced

Checked today *(searched)*. Nasdaq filed with the SEC in December 2025 to trade 23 hours a day, five days a week. The SEC approved Nasdaq's proposal on 10 April 2026, and five exchanges have conditional approval. The launch is targeted for **Sunday 6 December 2026**, two days after this note, and depends on the consolidated data feeds being ready; a backstop date of 24 January 2027 was reported. The new overnight session runs from 21:00 to about 04:00 New York time and takes limit orders only. The regular open and close do not move. I could not confirm that the launch date still holds.

What it means for us: the 16:00 close stays the reference, so daily bars keep their meaning. What changes is that "overnight" becomes three traded parts (post-market, night, pre-market), and a release at 16:05 can be traded almost around the clock. The calendar must be versioned by date (C7), and a "first tradable moment" computed today will be wrong for dates after the launch unless it reads that version.

### 6.2 A staged path

| Stage | Data | What it answers | Cost |
|---|---|---|---|
| **1. Daily, used fully** | What we hold, plus release times (ENG-222) and the calendar parts | Overnight against session. Event windows. "Still worth it" one session part late. Latency stress | Engineering only. No licence |
| **2. Snapshots around events** | Per event, a handful of prices outside the regular session: last post-market trade, pre-market last, the opening auction print, with volume | "Still worth it" at the moment the person reads the alert. How much of the move is gone by then | Small data. A provider and its licence. One run after the close and one before the open |
| **3. Full intraday** | Minute bars, regular and extended | Entry minutes after the open. Intraday rules | Everything below. Only if stage 1's latency slope and stage 2 say speed pays |

### 6.3 Volume, storage and compute

Arithmetic, not measurement. The compressed size per row is taken from the daily price shards measured on 03/11 (0.024 MB per symbol for about 2,260 rows) *(Linear; judgment for minute rows)*.

| Quantity | Daily today | Stage 2 | Minute bars, regular | Minute bars, 16-hour day |
|---|---|---|---|---|
| Rows per symbol and year | 252 | about 80 (8 events × 10 prices) | 98,280 (390 × 252) | up to 241,920 (960 × 252; thin outside regular hours) |
| Rows per year, 686 symbols | 173 thousand | 55 thousand | 67 million | up to 166 million |
| Compressed size per year, 686 symbols | about 2 MB | under 1 MB | about 0.7 to 1 GB | about 1.5 to 2 GB |
| Ten years | about 20 MB | under 10 MB | 7 to 10 GB | 15 to 20 GB |

Against the server's limits *(Linear, 03/11)*: 7.3 GB of memory, the training worker capped at 2 GiB and 2 CPUs, one attempt at a time, and per run 512 MB of download, 10 million rows and 2,000 shards. Ten million rows are about 100 symbol-years of minute bars: 20 stocks over 5 years fills a run. Walk-forward training on minute rows will not fit the worker. Stage 3 means either aggregating to features before the worker, or a bigger worker. Five-minute bars cost a fifth; hourly bars under a fiftieth.

### 6.4 Providers and licences

A list only. Nobody was contacted, per the founder's parking of licence enquiries. Prices and terms are **not confirmed**: the searches returned third-party summaries.

| Provider | What it offers for this | What must be checked before use |
|---|---|---|
| SEC EDGAR | The acceptance instant of every filing; item 2.02 marks an earnings release. Free, public | The feed's time zone and item field *(not confirmed today)*. The press release often reaches the wire before the filing, so the instant is a late bound: safe against look-ahead, imprecise for the release part *(memory)* |
| Yahoo through yfinance (in use) | Intraday bars with a pre- and post-market flag. One-minute bars for about the last 30 days, hourly for about 730 days *(searched)* | No deep history, so no backtest. The commercial-use question is the one already parked (R2) |
| Massive (Polygon until October 2025) | Minute bars with extended hours; a daily summary endpoint that returns pre-market and after-hours prices *(searched)* | Business and redistribution terms are quoted separately from the individual plans *(searched, third party)* |
| Databento | Minute bars and auction prints for US equities, priced by use; states it holds redistribution rights as a licensed distributor *(searched, the vendor's own claim)* | Exchange fees for display to customers |
| Alpaca | Consolidated feed with extended hours, about 99 USD a month for the paid tier *(searched)* | A secondary source says its data may not be redistributed for business use *(not confirmed)* |
| Finnhub, FMP, EODHD | Earnings calendars with a before-open or after-close flag (Finnhub: `bmo`, `amc`, `dmh`) *(searched)*. Our FMP shadow endpoint gives no such flag *(read)* | History depth of the flag; whether the flag is as first published or as corrected (T3) |
| Wall Street Horizon | Earnings dates with their revision history; the data behind Johnson and So (2018) *(searched)* | Price; whether our own vintages are enough (§7.2, I1) |

Showing a price to a customer is display, and exchanges charge for display of real-time data *(memory)*. Stage 2 can avoid this if snapshot prices are model inputs and delayed evidence, never a live quote on screen.

### 6.5 Costs and slippage outside the daily close

The backtest charges a flat number of basis points on turnover *(read)*. That is one model for one moment. What each stage needs:

| Moment | What differs | What to declare |
|---|---|---|
| Closing auction | The deepest liquidity of the day | Today's figure |
| Opening auction | Wider effective cost, and the price is unknown when the order is sent | A separate figure for open execution |
| Pre- and post-market | Wider spreads, small sizes, quotes move before trades do (Grégoire and Martineau 2022) *(searched)* | A multiplier, and "indicative" on the result. Spreads several times the regular session's are reported (Barclay and Hendershott 2003) *(memory)* |
| Night session | Limit orders only *(searched)* | A fill assumption, stated |

### 6.6 Alert delivery

The alerts path does not exist. For stage 1 the nightly cycle is enough, and its latency is declared (§3.3). Stage 2 needs two more runs a day, one after the close and one before the open, each over the few stocks with an event. Inference per model takes seconds *(Linear, 03/11, an estimate)*, so compute is not the limit; detecting the event and fetching its snapshot are. Stage 3 needs a stream and is a different system.

## 7. Prior art and new ideas

### 7.1 Prior art

| Source | Use here | Mark |
|---|---|---|
| Berkman and Truong, "Event Day 0? After-Hours Earnings Announcements", Journal of Accounting Research 47(1), 2009 ([RePEc](https://ideas.repec.org/a/bla/joares/v47y2009i1p71-103.html)) | The reaction to an after-hours release shows one trading day after the database's date; more than 40% of releases are after hours. This is T1 and the reason for the release part | searched |
| Lou, Polk and Skouras, "A tug of war: Overnight versus intraday expected returns", Journal of Financial Economics 134(1), 2019 ([LSE](https://eprints.lse.ac.uk/87481)) | §2.1: the two parts of a day behave differently, by strategy | searched |
| Martineau, "Rest in Peace Post-Earnings Announcement Drift", Critical Finance Review 11(3-4), 2022 ([paper](https://nowpublishers.com/article/Details/CFR-0122)); and the reply summarised by [UCLA Anderson Review](https://anderson-review.ucla.edu/is-post-earnings-announcement-drift-a-thing-again) | §3.2: expect little drift in large stocks; the answer depends on design | searched (abstract and a secondary summary) |
| Grégoire and Martineau, "How is Earnings News Transmitted to Stock Prices?", Journal of Accounting Research 60(1), 2022 ([SSRN](https://papers.ssrn.com/abstract=3060094)) | After a release, quotes move before trades. A last-trade snapshot understates the move (T15) | searched (abstract) |
| Johnson and So, "Time Will Tell: Information in the Timing of Scheduled Earnings News", JFQA 53(6), 2018 ([DOI](https://www.doi.org/10.1017/S0022109018000492)) | A date moved later foreshadows worse news. So schedule vintages are both a leak (T3) and an input (I1) | searched (abstract) |
| Ball and Brown (1968); Bernard and Thomas (1989, 1990) | The drift itself | memory |
| MacKinlay, "Event Studies in Economics and Finance", Journal of Economic Literature, 1997 | The window design of §2.3: estimation, event and post-event windows fixed before looking | memory |
| Kolari and Pynnönen (2010) on event-date clustering | T11 | memory |
| deHaan, Shevlin and Thornock (2015); Michaely, Rubin and Vedrashko (2014) | Firms choose when to announce; the time of day is persistent and not random (I3) | memory |
| Barclay and Hendershott, "Price Discovery and Trading After Hours", Review of Financial Studies, 2003 | Cost and information outside regular hours | memory |
| Bradley, Clarke, Lee and Ornthanalai (2014) on time-stamp delays in analyst data | Wrong vendor timestamps change conclusions (T1, T4) | memory |
| López de Prado, "Advances in Financial Machine Learning", 2018 | Event-based sampling and labels that overlap in time | memory |
| Nasdaq's 23-hour trading: [JD Supra](https://www.jdsupra.com/legalnews/23-5-trading-arrives-december-6-1342938/), [WilmerHale](https://www.wilmerhale.com/en/insights/client-alerts/20260929-23x5-trading-comes-to-us-exchanges-what-firms-should-know-before-launch), [Databento](https://databento.com/blog/us-equities-overnight-trading), [Reuters via Yahoo](https://finance.yahoo.com/news/exclusive-nasdaq-seeks-extend-trading-211843764.html) | §6.1 | searched |
| Provider documents: [Massive daily ticker summary](https://massive.com/docs/rest/stocks/aggregates/daily-ticker-summary), [yfinance price history](https://ranaroussi.github.io/yfinance/reference/yfinance.price_history.html), [Alpaca market data](https://docs.alpaca.markets/docs/market-data), [Databento equities](https://databento.com/stocks) | §6.4 | searched |

### 7.2 Ideas nobody has raised, each with a cheap test

| # | Idea | Why it matters | Cheap test |
|---|---|---|---|
| I1 | **The earnings "duplicates" are a vintage archive.** One row per collection day is the history of what the schedule said each day. Do not deduplicate it away when fixing ENG-222 | It gives point-in-time schedules for free, guards T3, and makes "the date moved" an honest input | Counts only, by the server agent: the first collection day; how many events have more than one date across collection days |
| I2 | **Get the release part without paying.** (a) The EDGAR acceptance instant of the item 2.02 filing. (b) For auditing only: which of the two candidate sessions had the abnormal gap and volume | Solves most of ENG-222 for US stocks | On the events that have a time: agreement of (a) and of (b) with the stated part. Target 90% |
| I3 | **Companies keep their habit.** Predict the release part from the same company's past releases. It uses only the past, so it is a legitimate "known at" | Fills the 80% of history with no time, with a stated error rate | Persistence rate on events with a known time |
| I4 | **First-session share.** Of the return from the reaction open to +5 sessions, how much is earned in the first session? | It prices stage 2 before buying it. If most of what is left is gone by the first close, daily data cannot answer the founder's question, and snapshots can | From stored opens and closes on past earnings dates; no new data |
| I5 | **Is one of the two sessions of delay unnecessary?** Run the same thesis with `next_open` and with `next_close` | Finding B. Half a session to a full session of latency may cost nothing to remove | The two runs on the canary today. Then G0-T on a dev run with lag 0 and `next_open` |
| I6 | **Latency as a stress.** Beside "one day late": one session part late | The slope is the value of speed in the user's own strategy | An extension of B2.4, from stored signals and opens |
| I7 | **The absence of an event is an event.** An expected ex-dividend date that passes with no row is a cut or a suspension | The risk models of 03/11 (dividend cut) need it, and it is survivorship in miniature (T7) | From dividend history: count regular payers with a gap longer than 1.5 times their usual interval |
| I8 | **Placebo events.** Move every event date by a fixed number of sessions and repeat the event study | If the effect survives on false dates, it was never about the event | Reuse the label-shift placebo of B4.1 |
| I9 | **A calendar version on every receipt.** | After 6 December 2026 the same clock time means a different tradable set | One field (C11) |
| I10 | **Two extra runs a day beat finer bars.** | §3.1: the cycle sets the latency | Count, on past earnings dates with a known part, how many alerts would move one session part earlier |

## 8. Decisions and plan

### 8.1 Decisions taken here

Under the founder's delegation of definition calls. Each can be revoked by him.

| # | Decision | Reason | It is wrong if |
|---|---|---|---|
| R6.1 | **The unit of time is the session today, and every contract names its bar.** Frequency and session are declared on the dataset and the run (C1, C2) | A second frequency then adds a table and a value, with no rebuild | A consumer is found that cannot ignore the new fields |
| R6.2 | **An unknown release time means after the close.** First use at the next regular open. The 03/11 two-day window stays for labels until instants exist | Never a look-ahead; always executable | I2's test shows a free source gives the part for over 90% of events. Then `unknown` becomes rare and the rule costs little |
| R6.3 | **The collection-day rows are kept as vintages** (I1) | They cannot be rebuilt | The count shows they started too recently to be useful. They still cost almost nothing |
| R6.4 | **Event windows are a fixed, versioned list,** drawn together (§2.3) | T9. The same rule as the named episodes | A fixture test finds a control that makes one window the headline |
| R6.5 | **The overnight and session split, and the event-window split, are analysis: free and not counted,** like benchmarks at read time (R5 D2) | Nothing is picked | Any check, keep or headline reads one part alone |
| R6.6 | **A result that executes outside regular hours is "indicative"** until a fill model exists | T15 | Measured fills in a paper period match the assumption |
| R6.7 | **An inferred release part never becomes a timestamp a model reads** | T13 | n/a: it is the rule |
| R6.8 | **No minute bars now.** The order is stage 1, then 2, then 3, and each next stage needs the previous one's evidence | The founder's clarification, and §6.3 | I4 and I6 show most of the value sits inside the first minutes after the open |
| R6.9 | **Latencies are assumptions inside the definition hash,** never tuned | R5 P2 | A run is found whose latency differs from its hash |

### 8.2 Only the founder can decide

1. **Money and licences:** whether to pay a provider for prices outside the regular session (stage 2) or for intraday history (stage 3), and whether anyone may be contacted about terms. The enquiries are parked; this note only lists options.
2. **A commercial earnings calendar** with release times or revision history, if the free sources of I2 fall short.
3. **Whether alerts before the open and after the close are a product promise.** It changes what customers expect and how the page reads next to "nothing reads as an instruction". It also touches the parked counsel questions.
4. **A larger worker,** if stage 3 is ever wanted.

### 8.3 Units, in order

"Needs first" is a dependency, as in R5.

| # | Unit | Repos | Needs first | Job | Binding, migration | Guard it depends on |
|---|---|---|---|---|---|---|
| E1 | **Measure what we hold.** Counts only, by the server agent: I1, I2, I3, I4, I7, the share of null opens, half days per year | none (queries) | — | No | None | None. No data leaves the server |
| E2 | **Timing contract v2 and declared units** (C1, C3, C4) | backend, frontoffice | Frontoffice accepts `version: 2` | No | Release only | None: descriptive |
| E3 | **Finding B settled** (I5): two canary runs, then G0-T on lag 0 with `next_open` in dev | none, then ml-lab test | E5 for the proof | No | None | G0-T |
| E4 | **ENG-222 fixed as instants and vintages** (GT1 to GT4): release instant with zone, release part, resolution, "known at" as an instant; EDGAR item 2.02 as a source | data-ops, feature-store | E1's counts | No | source_cache migration | Vintage replay |
| E5 | **G0-T harness** on the synthetic dev dataset, with the planted event | orchestrator, ml-lab (tests) | R5 unit 2's G0 harness | No | None | It is the guard |
| E6 | **Calendar with times and parts** (C7), then decision time and "available at" from it (C5, C6) | data-ops, feature-store, ml-lab | E5 | No | Migration; binding | G0-T; byte-identical members |
| E7 | **"Where the return came from"**: both parts of each day exported (C10), sliced by the backend, one block on the run page | backtest, orchestrator, backend, frontoffice | R6.5 as a fixture rule | No | Binding | G6 (surfaces, not choices) |
| E8 | **Record the facts** (C11, C12) | backend | — | No | Migration: ride R5 unit 3's | — |
| E9 | **Events in the dataset and in the job** (C2, C8), in R5 unit 7's contract round | data-ops, feature-store, backend, orchestrator | E4, E5 | **Yes** | Binding; migration | G0-T on the event table; GT1 at preflight |
| E10 | **Event study as a signal test:** "what is left after the move", by size of the move, from the first tradable moment, on the fixed windows | backend, ml-lab, frontoffice | E9; B4.3 installed | Yes (the K1 job) | Binding | GT9, GT11, GT12; I8 as its placebo |
| E11 | **Event-relative labels and inputs for trained models** (C9); unblock "companies just after earnings" | backend, ml-lab | E9; R5 units 3 and 4 (G1, G2) on screen | **Yes** | Binding | GT10: more settings, so the counted looks and the joint bar come first |
| E12 | **Latency stress** (I6) | backtest, orchestrator, backend | E7 | No | Binding | R6.9 |
| E13 | **Snapshots around events** (stage 2) and the two extra runs | data-ops, feature-store, infra | Founder decision 1; E10's evidence | Yes | All | GT1, T15, G0-T on snapshots |
| E14 | **Live alerts with three instants** (C13) | Phase 6 | Phase 5 | n/a | Phase 6 | Live history is never restated |
| E15 | **Full intraday** (stage 3) | all | E12 and E13 say speed pays; founder decisions 1 and 4 | Yes | All | Everything above |

**Can start now, in parallel:** E1 (a request to the server agent), E2 and E8 (backend only). **Must wait:** E9 for R5 unit 7's round; E11 for G1 and G2; E13 for the founder.

### 8.4 Coordination

| With | What |
|---|---|
| Phase 3 hold-out (`eng259/p3-holdout/r1`) | The boundary is an instant, a session close. An event window that crosses it is purged on the public side (T14). G0-T is the proof of its worker pass, as R5 already asked for G0 |
| B2.8 regimes | A regime label is "as known that day": give it the same "known at" instant as any input (C5). Its market-context column rides the same contract round as C2 and C8 |
| Cloud Phase 4: B4.2 (#149) | C4 is its version 2. Nothing in version 1 changes |
| Cloud Phase 4: B4.3 signal test | E10 is a variant of it. Its preflight counts sessions per stock; an event study counts events instead, with the effective n of T11 |
| B4.1 placebo (ml-lab #21, #25) | Its synchronised date blocks are the resampling T11 needs. I8 reuses its label shift |
| R5 units | Unit 2: its G0 harness is extended by E5. Unit 3: its migration carries C11 and C12. Units 3 and 4 (G1, G2) gate E11. Unit 7: one contract round for its three changes plus C2, C8 and C9. D3 and D5 apply unchanged to windows, anchors and frequencies |
| B2.4 stress | E12 adds one scenario; the family and its states stay |
| ENG-222 (data-ops) | E4 is its fix, with one change to its proposal: keep the collection-day rows as vintages instead of collapsing them |
| Server agent | E1 is a set of counts. E4, E6, E8 and E9 need migrations or bindings: group them with the ones R5 already plans |

## 9. What I am not sure of

- **Findings A and B** come from reading, not from a run. E3 settles B; a single dev run with the planted event settles A.
- **Whether the worker ignores unknown manifest fields** (C1) was not checked.
- **When the collection-day rows began** is unknown. If they began in 2025, the vintage archive is short, and history before it stays "backfilled" (GT4).
- **The EDGAR instant** is a late bound on the release, not the release. I2's test says how late.
- **The Nasdaq launch date** is two days away and I could not confirm it holds.
- **Provider prices and terms** are unconfirmed third-party summaries.
- **The storage figures** are arithmetic from one measured daily shard size.
- **International stocks** (about 125 of 686) were not studied. Their release conventions and sessions differ, and T2 bites there first.

---

Token use for this note (an estimate): about 9M tokens processed over about 75 tool calls, most of it re-read context; about 260k of fresh reading and about 12k written.
