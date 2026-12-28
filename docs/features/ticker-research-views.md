# Ticker Research Views

Status: Phase 2 first vertical slice implemented for visual review.

## Information architecture

- Overview remains the quick read. Research views do not repeat its price chart, final grade, technical readings, metric ribbon, or relationships preview.
- Research navigation keeps the primary destinations visible in one horizontally scrollable secondary bar. Only Financials, Signals, and More use compact anchored disclosures.
- Research, Overview, and Relationships links preserve only controls local to their destination.
- Overview and Research views use one stable evidence order; chart, statement, metric, event, and relationship controls remain explicit local states.

## First vertical slice

### Business (PRD-78, phase 5; formerly Profile)

- `/stocks/:ticker/business`; the old `/profile` path redirects permanently.
- **Companies** have two chapters:
  - **How the business works:** the reported description, with the company facts and identifiers beside it. The last fact is a link to the company's own investor page, for companies in `lib/investor-pages.json`. The map of what the company buys, makes and sells is Being built (ENG-160, ENG-163).
  - **What it depends on:** what the last annual report names as a country, a currency or a company, by share of all sales,
    of profit as the company measures it and of debt (`/v1/instruments/{id}/dependencies`). What has no figures says which of these it is:
    none found, could not be read, split by the company's own categories, or no other currency found in its debt.
    A report that is too old to use is linked, without its figures. Suppliers, energy and
    customers stay Being built, and so does the whole chapter while the backend has no such answer.
- **Funds** have three chapters: What the fund holds (description, holdings, fund facts), Sector exposure, and Distributions and risk.

### Ownership & Capital buybacks (PRD-78, phase 5)

- "Buybacks" shows the cash spent each year as the annual cash-flow statements report it, with the shares bought back that same year beside it.
- The equity capital events read (the events pilot) was removed on 2026-12-07 (ENG-121); it carried no amounts.
- **Being built (ENG-167):** the shares bought back and issued to staff in the share balance, and what the shares bought are worth now.

### Fundamentals (PRD-78, phase 3)

- Equity chapters, in the Spec's order: Revenue, Operating margin, Cash and debt, Dividends.
- Revenue charts the reported annual revenue from the canonical financial statement contract. The five-year growth, the "% growth" view and the split by business are Being built (ENG-170, ENG-160).
- Operating margin, net margin and net cash read the ticker summary's latest fundamentals, the same rows the Overview reads, so a fact has one value across the tabs. Their history, the sector median and the debt detail are Being built (ENG-90, ENG-91, ENG-88, ENG-168).
- Dividends chart the reported dividend per share by ex-date from `/tickers/:ticker/corporate-actions`. The split-adjusted amount is used only when the source reports it for every payment in the window.
- Funds keep Portfolio, Exposure, Distributions and Risk. The newest row of a figure decides: without a value it says "Not available now" and why, and no field of the profile takes its place.
- A figure of the ticker summary is written by the unit that its row says (`fraction`, `percent`, `multiple`, `amount`, `price` or `shares`) and by nothing else: never by its size, its label or the name of its field (`lib/figure-unit.ts`; the words are explained in `docs/figure-units.md` of finance-feature-store, which says them). A number without a unit, or with another word, is not written. The fields of the profile whose unit the backend's contract fixes (`NAMED_FIGURES` in `lib/finance.ts`) speak for a figure that no row gives. The returns of a fund come only by their rows.
- A dividend rate or yield of exactly zero, of a company or a fund, reads "No dividend in the last year" (`lib/dividend.ts`) wherever it is shown as the company's or the fund's own figure. One that would be printed as zero reads as less than the smallest step, "<0.01%". The "Trailing Annual Dividend Rate" of a fund comes from the source as it is and keeps its number. The trailing annual yield is not written, because its source does not say if it is a fraction or a percentage. A middle value, a scale and a payout ratio keep their numbers.

### Financials (PRD-78, phase 3)

- One chapter, "Where each dollar of sales goes": a horizontal flow for a chosen year (the last five reported) with an Amount / % of sales switch.
- The flow's main path is the chain of reported results from the canonical financial statement contract: sales, gross profit, operating income and net income, drawn to scale.
- Branches that are not reported line items are outlined Being built nodes of a fixed size. They are never sized from a difference of two values. These branches are cost of sales, operating costs, taxes, buybacks, dividends and what was kept.
- Below 900px of chart space the flow becomes three columns: sales, its four parts, and what the open part is made of.
- The card shows the chosen element's reported value and five years of it. The change on the year before, the share of sales and "Biggest changes" are Being built (ENG-170).
- The statement tables, the quarterly view and the history by plan (Spec "Financial statements history by plan V1") were removed by founder decision on 2026-10-04. Old `?period=` and `?statement=` links land on this page.

## Data boundaries

- Runtime product data comes only from finance-backend through `lib/backend.ts`.
- Current views use `/tickers/:ticker/summary` and `/tickers/:ticker/profile` through existing server helpers.
- No API route, backend contract, scoring logic, provider fallback, Yahoo path, or Supabase path is added.
- Missing statement and full-profile fields are recorded as contract gaps (Linear `[Gap]` issues, indexed in the Notion page "Frontoffice — Deferred Backend Contract Gaps"), not available functionality.

## Shared UI

- `ResearchViewShell` owns the factual page heading, ticker context, coverage label, and development-only ad placement.
- `StockResearchNav` owns keyboard-operable horizontal navigation, active-destination visibility, local-state links, compact disclosures, Escape/outside close, and mobile scrolling.
- `ResearchViews.module.css` supplies document-flow chapters, metric rows, statement controls, table behavior, zoom-safe layouts, and reduced-motion handling.

## Valuation (PRD-78, phase 4)

- Chapters, in the Spec's order: Multiples, last 10 years; Against its peers; What the price assumes. The site shows no analyst rating and no price target.
- **Multiples:**
  - The chart draws the reported observations of the chosen multiple from `/tickers/:ticker/market-metrics`, one value per day (the latest revision wins).
  - The highest observation and today's value are written on the line.
  - The newest day alone gives today's value (`multipleReading` in `lib/valuation-reading.ts`). When that day has no value, or is more than 30 days old, the lead and the "All four" row say "Not available now" and why, no older value takes its place, and the chart of the past stays, with its last value and that value's day under it. For a paused listing or one not tracked any more, the 30 days count to the day it stopped.
  - The "All four" card lists P/E, P/S, P/FCF and EV/EBITDA with today's value; a row switches the chart. P/B is no longer shown: the Spec's card has four multiples.
  - The usual band, the median, ten years of history and the sector are Being built (ENG-89, ENG-91). No statistic is computed in the frontend.
- **Peers and what the price assumes** are Being built (ENG-91, ENG-165).
  - The two "What the price assumes" steps are in place. They answer with an explicit message and compute nothing.
- The section below describes the earlier slice and is kept as history.

## Valuation History and Ownership & Capital slice

Status: implemented. Valuation combines summary/profile context with canonical `/tickers/:ticker/market-metrics` observations; the currently populated historical multiple is trailing P/E. Ownership evidence remains limited to market cap, shares outstanding, currency, and reporting period. Other historical multiples, ownership composition, holders, capital changes, debt, cash, and enterprise-value terms remain intentional integration states recorded in the same Notion index and in REQ-012 (Linear ENG-89).

Valuation history and Overview now share `components/charts/TemporalLineChart`. The reusable chart owns responsive measurement, temporal axes, line/area entry animation, hover crosshair and tooltip, and reduced-motion behavior. Valuation supplies canonical multiple observations; Overview supplies closing prices. Empty valuation metrics keep the compact accent-line availability state and do not reserve an empty chart canvas.

## Signals & Indicators and Earnings & Events slice

Status: closed and visually approved. `/stocks/[ticker]/signals` is the single Signals & Indicators surface. `/stocks/[ticker]/indicators` is compatibility-only and permanently redirects to `/signals`, preserving `family`. No parallel indicator page exists.

### Confirmed fields used

- Current signal: direction, signal date, reported horizon, current price when available, and `coverage.hasSignals`.
- Signal history: validated `id`, date, direction, and reported horizon from the existing `/signals/history/:ticker` helper.
- Price timeline: existing OHLC date and close rows from `/tickers/:ticker/ohlc`.
- Technical readings: on the Overview only, from `technicalHistory` and `latestReadings` (`lib/technical-readings.ts`) over available OHLC.
- Equity next earnings: the moment in the words of `lib/when.ts`, fiscal period, EPS estimate, revenue estimate, and as-of metadata from the existing summary.
- Fund event context: existing ex-distribution/ex-dividend field only when supplied by the profile normalizer.
- The Events view reads earnings and corporate actions from the ticker-scoped calendar and filings from the disclosure stream; no other domain is shown.
- Earnings history is shown only when server normalization finds no duplicate date/fiscal-period keys; otherwise it is a partial-coverage state.

### Semantics deliberately rejected

- `prob_side`, `signal_strength`, returns, and episode state are not rendered as confidence, accuracy, probability of success, expected return, or performance.
- Signal rows are not silently deduplicated and are not grouped into inferred regimes.
- OHLC aggregation labels are existing technical implementation states, not new canonical backend horizons. No `timeframe` URL parameter was introduced; chart range and reported signal horizon remain separate.
- Earnings surprise charts, price reactions, restatements, timezone, certainty, source, guidance, and event impact are not inferred.

### Final slice decisions

- Signal History remains collapsed by default so the price timeline leads the page; validated observations remain available without making the first view a long table.
- Chart range is selected from the existing Lens defaults and is not exposed as a signal horizon.
- Equity Events uses only safe next-earnings and ex-dividend fields. Fund Events uses fund-specific labels, shows its next dividend only when one is scheduled, and does not show corporate earnings as if they applied to the fund.
- Current signal and event rows remain factual. No client-side score, performance, regime, surprise, timezone, certainty, source, or price-impact inference was added.

## AI Research and Methodology slice

Status: implemented and visually approved on 2026-07-22. This slice is limited to the ticker AI capability preview and the editorial Methodology destination.

### AI Research

- `/stocks/[ticker]/ai-research` uses the shared Research shell and navigation.
- The page is a capability preview while the ticker view is not connected to the AI integration.
- The question field, Ask control, and suggested questions are explicitly disabled; the page does not call `/api/ai-analyst` or generate simulated answers.
- Response and citation geometry is reserved for the final integration, with a single discreet `Preview` state rather than repeated empty panels.
- Viewer access is read through the existing Clerk/Stripe billing helper. `Plan required` is an access state prepared for the future integration; the current response state remains integration-pending.
- Session history is intentionally absent until a ticker-specific session contract is approved.

### Methodology

- `/stocks/[ticker]/methodology` presents a document-flow editorial layout with a compact on-page index.
- The page distinguishes the canonical score, reported model signal, and OHLC-derived technical readings without adding new scoring or signal semantics.
- It documents finance-backend as the product-data source, shows how timestamps and frequency are treated, and explains Available, Partial coverage, Preview, Unavailable, and Plan required states.
- Equity and fund applicability is described separately; corporate concepts are not implied for funds.
- Disclosures link to confirmed public destinations: `/product#limits`, `/faq` and, once the legal documents are open (`lib/legal/`), `/legal/disclosures`.

## Phase 3 Relationships

Since 2026-10-18 the Relationships tab reads the weekly atlas (`GET /v1/atlas/companies/{ticker}` through `lib/atlas.ts`); the old relationship layers, windows and comparison chart were removed with `/v1/relationships`.

- Signed in: the company's region, how its strongest ties split between regions (`memberships`), and the companies it moves with most, with the correlation of residual returns over the last year.
- Signed out: no tie is sent by the backend, so the tab invites the reader to an account and links to the atlas.
- A company that is not on this week's atlas shows the Being built block.
- The Overview's Relationships chapter lists the same strongest ties, with today's price change; signed out it shows the same invitation.
