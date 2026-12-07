# Reported operating-cost and interest/tax details

The Financials flow chapter (`components/stocks/financials/SalesFlowChapter.tsx`,
`lib/financial-statement-details.ts`) opens reported detail for operating costs and
for interest and tax, from the annual income-statement read the page already makes
(`GET /v1/tickers/{ticker}/financial-statements`).

## Line items

- Operating detail: `research_and_development`, `selling_general_and_administrative`,
  `general_and_administrative`, `selling_and_marketing`.
- Interest and tax detail: `income_tax_expense`, `interest_expense`,
  `non_operating_interest_expense`, `interest_income`, `net_interest_income`.

These can overlap and are not a partition or a reconciliation: the page never adds
or subtracts them or uses one as a fallback for another. Net interest income is not a
financing cost inferred for banks. The income-tax node and the cost geometry of the
diagram are unchanged by the detail.

## Selection

Each row is taken at exactly the revenue anchor's `periodEnd` and currency, keeping
zeros and signs. Never another period with the same fiscal label, a previous year, a
ratio as an amount, or another currency. Annual shares and year-on-year changes
appear only when the backend supplies them for that exact period, as currency-free
fractions; a ratio without its amount does not fill the detail. No client division,
netting, residual costs, tax or interest bridge, coverage ratio or CAGR.

## States

A missing row or a missing detail keeps Being built. A populated detail reads
"View reported items"; partial line items do not turn the fixed-size diagram
branches into amounts. The selected source period stays visible, and every
available fiscal year stays selectable. On desktop, the income-tax card opens the
interest and tax detail with the keyboard. The change performs no FX: display
currency keeps its server-conversion read contract.

Tests: `tests/financial-statement-details.test.ts`,
`e2e/financial-statement-details.spec.ts`.
