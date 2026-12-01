# Suspended ticker pages

Part of ENG-172, phase 2a. Deploy after the backend summary exposes the live canonical lifecycle overlay. Phase 1 cutover PRs are unchanged.

The summary adds `lifecycle_state`, public translation code `suspension_reason`, UTC `suspended_at`, `review_by`, and a `lifecycle_revision`. `lib/listing-lifecycle.ts` checks the reason code against the backend's three public codes and fails closed on any other, but never shows it: the reader is told the current figures are under review, not why the source failed (founder, 2026-12-01). Audit approvals, evidence and actors are neither fetched nor rendered.

A suspended listing keeps its direct URL, identity, watchlist controls and adjusted price history through the suspension date. The header suppresses price, daily changes and currency-conversion quote requests and names the pause in the price's place ("Paused since Nov 11"; "Paused" on a phone). All ticker tabs/deep links use the same lifecycle boundary: while suspended they show dated history instead of frozen current scores, indicators, valuations or rankings, so only Overview opens and is the current page, and the company name is the page's h1 on every tab; the other tabs stay visible and disabled, with "Paused for review" in their accessible description and in a tip on hover, keyboard focus or a tap (`components/stocks/PausedResearchTab.tsx`), and a sideways swipe does nothing. Unknown/missing lifecycle state, unknown public reason and missing suspension evidence render unavailable rather than old current indicators.

What every tab shows while suspended (`components/stocks/SuspendedStockHistory.tsx`), in English, dates from `lib/format-date.ts`:

- The state, `company.paused` in `lib/state-copy.ts`: an `inline` PromptPanel with the `empty` hourglass and the label "Paused" (never `error`, which reads as a fault), title "Current figures under review", no sentence (the page shows what is still usable), one way on (Find a company, which opens the header search, or the ticker band's search on a phone).
- Beside it, the pause card: last session, paused, today and review by, in the order they fall; a day still ahead hangs from a dashed line. The review date is labelled "Review by", never a promise to resume; a review date that has passed stays where it falls, before today.
- Under them, the price history chapter: the last close with its day, a 1Y · 5Y · ALL range (the overview chart's names; shorter ranges only when the history is longer; ALL by default), and the line, which stops at the last session with a dot. A dashed zone runs from the last session to today on the axis's time scale (at least 12 px), named "Paused" above the plot (`TemporalLineChart` `pausedTail`). No point is drawn or invented after the last session.
- A history that fails to load keeps the state and the pause card and puts `company.prices.failed` (Try again) in the chart's place; the last session is then the missing-value mark "Not known". A listing with no stored history shows the state and the pause card only.

The Pro price export (`lib/ticker-export.ts`) uses the same boundary: a suspended listing's daily prices end at its suspension day (the year up to it), and an unreadable lifecycle refuses the price export. Reported statements export as before.

Fixtures (`e2e/fixtures/ticker-page.mjs`): QASUSP (review passed), QAPAUSE (dates relative to the clock, review ahead, DKK), QAPAUSEFAIL (history fails) and QAPAUSENONE (no history); `e2e/listing-lifecycle.spec.ts` reaches each.

The other lifecycle values (`pending_validation`, `rejected`, `removed`, `inactive`, `legacy_unregistered`) render as an active listing, as before; the search index, the watchlist's scorecard and the ranking responses carry no lifecycle field, so a suspended company is not marked there (the rankings exclude it on the backend).

The shell remains synchronous and streams the lifecycle-dependent content through its own boundary. Backend request authentication, rate limits and the owned browser QA server configuration are unchanged. The screener/ranking exclusion is enforced by the backend before ranking, rather than hidden only in this UI.

## Delivery and verification

This UI does not gate the Model Lab 04 publication. The backend publisher's exclusion/manifest change does: install that before Wednesday. Install API and frontend together before presenting the suspended pages as current. Without the new API, this frontend fails closed; rollback loses the warning and must not be used to present suspended current metrics.

Offline `npm run verify` runs in a clean non-root Python 3.12 container with network none, read-only root, private tmpfs/TMPDIR and cached Node dependencies. Compare against the exact remote-main Git archive, not the canonical clone's preserved task branch. Lint has the same two pre-existing unused-variable warnings.

The owned Playwright runner uses only QASUSP synthetic fixtures and existing local Clerk Development keys held in the process, never copied into Git. It checks the notice, reason, historical boundary, absent current price, old rankings deep link and overflow at 390, 1366 and 1920 CSS pixels. Screenshots are captured after the existing chart animation. The standard anonymous Clerk runtime preflight runs too. The production Next build and owned runner with next start also pass the same four cases against the synthetic backend. This confirms the browser with synthetic inputs, not the production service grants or installed API.

No real market prices, approvals or evidence digests are included in fixtures or delivery evidence.
