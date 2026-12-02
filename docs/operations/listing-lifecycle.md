# Listing states on the company page

Suspended, not tracked, newly listed and limited coverage. The suspended part is ENG-172, phase 2a.

Deploy the suspended state after the backend summary exposes the live canonical lifecycle overlay. Phase 1 cutover PRs are unchanged.

The summary adds `lifecycle_state`, public translation code `suspension_reason`, UTC `suspended_at`, `review_by`, and a `lifecycle_revision`. `lib/listing-lifecycle.ts` checks the reason code against the backend's three public codes and fails closed on any other, but never shows it: the reader is told the current figures are under review, not why the source failed (founder, 2026-12-01). Audit approvals, evidence and actors are neither fetched nor rendered.

A suspended listing keeps its direct URL, identity, watchlist controls and adjusted price history through the suspension date. The header suppresses price, daily changes and currency-conversion quote requests and names the pause in the price's place ("Paused since Nov 11"; "Paused" on a phone). The Overview shows dated history instead of frozen current scores and indicators. Every other tab stays open (founder FV-22, 2026-12-01): Financials, Events and the rest show the history they have, each with its own "as of" or last-reported date, a missing value is the `MissingValue` mark, and the header keeps the pause. Only figures presented as current (price, live signals, scores) must not read as current. The layout no longer replaces the tabs; `app/(app)/stocks/[ticker]/page.tsx` draws the lifecycle view for the Overview alone. Unknown/missing lifecycle state, unknown public reason and missing suspension evidence render unavailable rather than old current indicators.

What the Overview shows while suspended (`components/stocks/SuspendedStockHistory.tsx`), in English, dates from `lib/format-date.ts`:

- The state, `company.paused` in `lib/state-copy.ts`: an `inline` PromptPanel with the `empty` hourglass and the label "Paused" (never `error`, which reads as a fault), title "Current figures under review", no sentence (the page shows what is still usable), one way on (Find a company, which opens the header search, or the ticker band's search on a phone).
- Beside it, the pause card: last session, paused, today and review by, in the order they fall; a day still ahead hangs from a dashed line. The review date is labelled "Review by", never a promise to resume; a review date that has passed stays where it falls, before today.
- Under them, the price history chapter: the last close with its day, a 1Y · 5Y · ALL range (the overview chart's names; shorter ranges only when the history is longer; ALL by default), and the line, which stops at the last session with a dot. A dashed zone runs from the last session to today on the axis's time scale (at least 12 px), named "Paused" above the plot (`TemporalLineChart` `pausedTail`). No point is drawn or invented after the last session.
- A history that fails to load keeps the state and the pause card and puts `company.prices.failed` (Try again) in the chart's place; the last session is then the missing-value mark "Not known". A listing with no stored history shows the state and the pause card only.

The Pro price export (`lib/ticker-export.ts`) uses the same boundary: a suspended listing's daily prices end at its suspension day (the year up to it), and an unreadable lifecycle refuses the price export. Reported statements export as before.

Fixtures (`e2e/fixtures/ticker-page.mjs`): QASUSP (review passed), QAPAUSE (dates relative to the clock, review ahead, DKK), QAPAUSEFAIL (history fails) and QAPAUSENONE (no history); `e2e/listing-lifecycle.spec.ts` reaches each.

## Not tracked (`inactive`, `removed`, `rejected`)

The source universe refreshes `active` listings only (finance-data-ops `reconcile_source_refresh_universe`), and the summary returns one of these states only when the symbol has no active or suspended row (feature-store `ticker_registry_read`). Such a listing is no longer updated. The contract carries no date, no reason and no "delisted" or "merged" fact for them, so the page names only that it is not tracked and dates it by its sessions; it never says why or since when.

The Overview shows the not-tracked listing's frame with its own words (`components/stocks/SuspendedStockHistory.tsx`):

- `company.ended`: an `inline` PromptPanel, the `empty` hourglass, the label "Not tracked", title "No longer updated", Find a company.
- Beside it, the coverage card: first session, last session and today, from the price history (from the summary's `coverage.firstPriceDate` and `lastPriceDate` when the history fails; "Not known" when neither has them).
- The price history chapter as for a suspended listing; the dashed zone after the last session is named "Not tracked".
- The header band names "Not tracked" where the price would be (its tooltip gives the last session, from `coverage.lastPriceDate`). The other tabs stay open with the history they have (FV-22).
- The Pro price export ends its year at the last price (`coverage.lastPriceDate`).

`pending_validation` and `legacy_unregistered` render as an active listing, as before. Fixtures: QAENDED (`inactive`, history to Jul 31, 2026) and QAREMOVED (`removed`, no stored history).

## Newly listed (a history shorter than about a year)

The contract carries no listing date, so "newly listed" is read from the price history: its first session is less than 330 days before its last (`shortHistoryStart` in `lib/listing-lifecycle.ts`; 330, not 365, because the overview first loads only the last year of a long history). The Overview then:

- offers only the ranges that draw less than the whole history, with ALL standing in for the default 1Y (`rangesForHistory`; QANEW's four months give 1D · 5D · 1M · 3M · ALL);
- adds "Prices since Aug 3, 2026" to the chart's reference facts;
- shows a score not built for the company as the "Not scored" missing-value mark, missing technical readings as "Not calculated" marks (reason "Not enough price history"), and the empty technical board as `company.technicals.short`, an `inline` PromptPanel.

- derives "newly listed" from the price history alone and puts no mark in the header (founder FV-24). A listing resumed after a long suspension is not new: the daily year must hold the complete history's first row too (`dailyYearIsWholeHistory`, fixture QAREINST), otherwise every range stays and "Prices since" is not shown. Until the complete history arrives the page reads the daily year, so a reinstated listing may show the new-listing view briefly;
- counts only the indicators it can calculate as technical votes: "21 of 27 indicators", the split bar's dashed end and "6 not calculated" name the rest, and under half the indicators the board gives way to `company.technicals.short` (`gaugeVotes`, `lib/technicalSignals.ts`);
- opens the expanded chart on the overview's range with the same ranges and daily bars for ALL (`wholeIsDaily` in `components/stocks/ExpandedChartDialog.tsx`).

The price basis line reads "Adjusted for splits and dividends" (it was Portuguese). Fixtures: QANEW, whose `coverage` matches its own history, and QAREINST (ten years, a long gap, trading again for about 100 days).

## Limited coverage

An active listing with part of its research missing (a scorecard with dimensions not observed, no fundamentals) keeps every tab: each block states its own absence (`MissingValue`, `BeingBuilt` for research that has not arrived, "Partial coverage" with "2 of 5 dimensions observed"). Fixture: QAPART (long history, two of five dimensions scored, no fundamentals).

## Where else a listing appears

The search index, the watchlist's scorecard and the ranking responses carry no lifecycle field, so a suspended or not-tracked company is not marked there (the rankings exclude a suspended one on the backend). These are backend gaps, listed in the delivery.

The shell remains synchronous and streams the lifecycle-dependent content through its own boundary. Backend request authentication, rate limits and the owned browser QA server configuration are unchanged. The screener/ranking exclusion is enforced by the backend before ranking, rather than hidden only in this UI.

## Delivery and verification

This UI does not gate the Model Lab 04 publication. The backend publisher's exclusion/manifest change does: install that before Wednesday. Install API and frontend together before presenting the suspended pages as current. Without the new API, this frontend fails closed; rollback loses the warning and must not be used to present suspended current metrics.

Offline `npm run verify` runs in a clean non-root Python 3.12 container with network none, read-only root, private tmpfs/TMPDIR and cached Node dependencies. Compare against the exact remote-main Git archive, not the canonical clone's preserved task branch. Lint has the same two pre-existing unused-variable warnings.

The owned Playwright runner uses only QASUSP synthetic fixtures and existing local Clerk Development keys held in the process, never copied into Git. It checks the notice, reason, historical boundary, absent current price, old rankings deep link and overflow at 390, 1366 and 1920 CSS pixels. Screenshots are captured after the existing chart animation. The standard anonymous Clerk runtime preflight runs too. The production Next build and owned runner with next start also pass the same four cases against the synthetic backend. This confirms the browser with synthetic inputs, not the production service grants or installed API.

No real market prices, approvals or evidence digests are included in fixtures or delivery evidence.
