# Bounded reads and cancellation

Server rendering makes one upstream attempt, including after 429 or 503. The
one-time Clerk 401 token refresh is an authentication repair, not a rate-limit
retry. Mutations are never replayed automatically.

Ticker history, technical series, ticker search and Atlas browser reads share
`lib/read-client.ts`: at most three GET attempts in total for 429 and 503, with
exponential 1 s and 2 s pauses plus jitter, and never a pause shorter than
`Retry-After` (seconds or an HTTP date, `lib/retry-policy.ts`). A missing or invalid
`Retry-After` uses the backoff. If the next pause would exceed 30 s, the refusal goes
back to the UI instead of a long retry. Network errors, other statuses and mutations
get one attempt. Aborting cancels a paused retry.

Identical concurrent browser reads without a caller-owned `AbortSignal` share one
in-flight request, and each reader gets its own cloned response. Entries are removed
when they settle: this is not a shared server cache and does not bypass backend
admission. Requests with their own cancellation are never coalesced.

The backend helper forces `no-store`. A native `AbortSignal` that composes the
deadline with the caller's signal cancels the real fetch, including body reads after
the headers; no `Promise.race` leaves a request running unobserved. `PlatformError`
reads `Retry-After` as a date or as seconds and keeps its numeric-seconds public
contract.

Page HTTP status and BFF status and header mappings are a separate boundary. Browser
backoff applies only when a route actually reports 429 or 503. Proxy does not load
data.

Tests (`npm run verify`) inject clocks, randomness and mocked fetch cancellation to
cover the bounds, ordering, no server repeats, no replay of a successful read,
coalescing, independent response bodies and caller aborts.
