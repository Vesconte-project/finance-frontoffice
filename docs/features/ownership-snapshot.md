# Reported ownership

"Who owns the shares" on the Ownership page reads the optional `ownershipSnapshot`
component of the backend ticker summary (`lib/ownership-snapshot.ts`,
`components/stocks/StockOwnershipResearch.tsx`).

## What it shows

Two independent labelled readings, institutional and insider ownership, as the
provider reports them, formatted as percentages. They are not trades, not a list of
named holders, not a fund or pension classification and not an exhaustive
partition: the page never infers a retail remainder, sums or normalises the
readings, or draws a pie. The note reads "Captured <day>": the capture time, not the
unknown date of the holdings.

## When it does not show

A snapshot that is malformed, has an unexpected source, unit or symbol, is dated in
the future or is older than 14 calendar days is ignored. With neither reading the
chapter keeps Being built; with only one, the other reading shows a Being built
badge. The "Largest holders" aside remains Being built. The trades of insiders are
another measure, in their own chapter ("What insiders bought and sold",
`components/stocks/ownership/InsidersChapter.tsx`), and are never compared with this
percentage. Fund pages do not show corporate ownership.

Tests: `tests/ownership-snapshot.test.ts`, `e2e/ticker-ownership-snapshot.spec.ts`.
