# Earnings-multiple scenarios

"What the price assumes" on the Valuation page lets the reader value a share at
their own assumptions (`components/stocks/valuation/PriceAssumesChapter.tsx`,
`lib/earnings-scenario.ts`, `app/api/stocks/[ticker]/valuation-scenario/route.ts`).

## Model

Four reader inputs, all blank at first (no default forecast or return): annual EPS
growth, future P/E, required annual return and years. The backend computes
current trailing EPS × (1 + growth)^years × future P/E, discounted by
(1 + required return)^years: the present value of a terminal share-price scenario,
dividends excluded. It is not a full cash-flow valuation or a target. A 5×5
sensitivity grid (growth by future P/E) uses the same horizon and discount. The
method line and the comparison with the reference price come from the backend. The
horizon accepts 1–100 years; that is a computation bound, not a claim that those
observations exist. Values are in the native currency, with no projected FX.

## Inputs and availability

The inputs (`earningsModelInputs` on the ticker summary) are shown only for
equities. The backend uses only the provider's point-in-time trailing EPS, positive
and finite, with a same-day close in the same native currency, at most seven days
old, for a canonical ordinary-equity identity. Anything else keeps Being built, and
nothing is calculated.

## Requests

The BFF validates the four bounded inputs and calls the backend's bounded GET,
preserving its auth and 429 responses. Every edit aborts the pending request and
clears the old result: an old scenario is never shown with new assumptions. A
temporary failure shows "Couldn't load the scenario, try again" with a Try again
action, keeps the assumptions and clears the result. `Retry-After` (seconds or HTTP
date) keeps the action disabled until it passes; there is no automatic retry, and
timers and fetches are cancelled on edit and unmount.

## History

Financial, revenue, margin, multiples, capital and price surfaces read all valid
available history within the API's entitlements and per-request limits, with no
client year cut-off. Internal multi-page reads fail closed on malformed, repeated or
unavailable pages or on their request and time budgets; a clipped result is never
called the full series. They read the latest data, not a pinned snapshot across
requests. Calendar event and disclosure aggregation keep their per-response limits.

Tests: `tests/earnings-scenario.test.ts`, `e2e/earnings-scenario.spec.ts`.
