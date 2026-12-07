# Analyst consensus

The "What analysts expect" chapter on the Valuation page reads the optional
`analystConsensus` component of the backend ticker summary
(`lib/analyst-consensus.ts`, `components/stocks/valuation/AnalystsChapter.tsx`). The
backend owns the source, the projection and the HTTP contract; the frontoffice only
validates and formats it.

## What it shows

- The native-currency low, median and high price targets, and the median target's
  distance from the reference quote (`medianUpside`, a fraction).
- The aggregate recommendation and the number of analyst opinions
  (`analystOpinionCount`). The count is not a buy/hold/sell distribution.
- The reference quote comes from the same provider capture as the targets; another
  component's quote may be from a different moment. The chart states the quote's
  price and date and the observation date of the source.

The mean target is a separate field and never fills a missing median. No expected
return or vendor publication time is inferred. Values stay in the native currency,
labelled with it; the client does no FX or economic calculation.

## When it does not show

The snapshot is checked for version, issuer, source, a fresh time-zone-aware
`observedAt`, a major currency, ordered bounds, quote unit and date, and finite
values. Absent, stale or malformed content keeps Being built. An unknown
recommendation is not shown as a technical code. Funds have no analyst chapter.

Tests: `tests/analyst-consensus.test.ts`, `e2e/analyst-consensus.spec.ts`.
