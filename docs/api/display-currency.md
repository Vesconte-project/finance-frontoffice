# Display currency and listings we track on the ticker pages (consumption notes)

Primary contract: finance-backend README "Display Currency Contract" (`app/fx.py`,
`app/ticker_money.py`) and the summary's `listings` block (`app/entity_resolver.py`).
These notes describe how the frontoffice consumes them; they are not contract truth.

## The unit of an amount

- A label is sent as its source wrote it, and its letters count: `GBp` is pence, `GBP` is
  pounds. `currencyUnit` in `lib/currency.ts` is the only function that reads one. It answers
  the ISO currency and how many units of the label make one of it, from the site's only list
  of minor units, or null. A label written wholly in lower case is read in capitals.
- Amounts are shown in whole units of the currency (£75.00 for 7500 `GBp`). The header of a
  company page also shows the price as the exchange quotes it, small, when the label is that
  of a part of a currency: 7,500p, 45,000c, 12,500 agorot, 823 fils.
- A price has the label of the listing (`summary.asset.currency`), or of the conversion that
  replaced it. An amount of the company (market cap, revenue, cash, a dividend) has the label
  of its own row. One never stands in for the other.
- An unknown label is shown as it came and its amount is not converted. Without a label, or
  with `XXX` (no currency), the number has no sign. Nothing fills in dollars or the currency of
  the accounts.
- Only the prices of a listing without a label read its ticker, in `priceLabel`
  (`lib/currency.ts`). A ticker without the suffix of an exchange is in dollars, and a suffix of
  an exchange that quotes in whole units gives its currency. Every other suffix (London,
  Johannesburg, Tel Aviv and Kuwait among them), an index, a rate and a pair give none.
- `tests/currency-rule.test.mjs` fails when other code upper-cases a label, fills in a missing
  one or lists minor units. It follows a label through variables and parameters. Its first
  comment says what it does not see.

## What the backend gives

- `GET /v1/currencies` → `{available, reason, pivot: "USD", maxStalenessBusinessDays, currencies: [{code, latestRateDate, status}]}`.
  USD comes first. Without the FX tables the list is USD alone with `available: false`.
- `?currency=XXX` on the ticker reads. Without it every response is unchanged. With it,
  every original amount stays in place and each object holding amounts gains
  `money: {<field>: {value, currency, sourceCurrency, date, price_basis: "adjusted" | "raw" | null, converted: {value, currency, rate, rateDate} | null, unconvertedReason}}`,
  each amount at the rate of its own date. An unlisted code is 422 `unsupported_currency`.
- `GET /v1/tickers/{ticker}/summary` carries a top-level `listings` block, unaffected by
  `?currency=`: `{available, reason, items: [{symbol, exchange, exchangeMic, country, currency, isPrimary, isCurrent}]}`,
  primary first, then by symbol. `exchange`, `exchangeMic`, `country` and `currency` may be
  null; an unavailable block (`symbol_absent`, `provisional_only`, `entity_tables_absent`, …)
  has no items.

## Product rules

- **One control.** The header's "Listings and currency" choice is the only one. Choosing a
  currency shows the ticker page in it; choosing the listing's currency (or none) shows it
  as reported. There is no second toggle on the page.
- **It lives only in the URL** (`?currency=XXX`) and travels from tab to tab; a reload or a
  shared link keeps it. Nothing is remembered: no browser storage, no account preference,
  so a new visit starts in the listing's currency.
- **Every amount the backend converts is shown converted**, at the rate of its own date;
  ratios, percentages, scores and correlations do not change. An amount the backend
  cannot convert (`unconvertedReason`, e.g. EPS estimates and actuals, which carry no
  currency) stays as reported and is marked with its currency.
- **Overview:**
  - the price chart is drawn in the display currency (the backend's value of each day);
  - candles are drawn from the converted bars (see Charts below);
  - market value under the chart is the backend's conversion of the value the page shows;
  - a chapter, "What the currency did", follows the chart, over the chart's range:
    - the price in both currencies from the same start (100), with the gap between them
      shaded as the currency's part;
    - the split in words and figures: the company in its own currency, the currency
      against the display currency ((1 + r_ccy) / (1 + r_local) − 1), and the two together;
    - days without a conversion are left out of both lines and counted.
- **Every tab** (Fundamentals, Financials, Valuation, Ownership & Capital, Events, Business):
  - the page reads `?currency=` and asks each read in it: the summary
    (`getStockResearchData` / `getStockResearchIdentity`), statements, dividends, buybacks,
    and the daily closes (`getClosesIn`, only when the page's summary converted);
  - **a read is shown in the currency whole or not at all** (`localizeRows`,
    `localizeSummary`): if any of its amounts has no conversion (for example a won amount
    before the first published rate), the read stays as reported, so a chart or a total
    never mixes currencies. Rows that converted carry the display currency, so every label
    follows its own data;
  - when part of a tab stays as reported, one line at the top says which (`CurrencyNotice`);
  - earnings estimates and actuals carry no currency and are never converted; the Events
    tab writes them in the currency of the company's reported revenue (`data.revenueCurrency`),
    never in that of the listing;
  - multiples, margins, growth, scores, signals and technical indicators do not change.
- **Charts:**
  - the Overview's candles and the expanded chart draw bars in the display currency (the
    backend's `ohlc?currency=`, each price at its day's rate; a day without a converted close
    is left out, an open/high/low without one is null and the bar is drawn neutral);
  - moving averages and Bollinger come converted the same way
    (`technical-series?currency=`, `convertedTechnicalSeries`); RSI and volume do not change;
  - the Overview's technical readings use the reported bars.
- **Compare currencies** (expanded chart, `CurrencyCompare`): the price in
  up to four currencies at once, each line the change since the same first day of the chosen
  range (`compareFrom`), so the gap between two lines is how those currencies moved against
  each other:
  - the listing's line is its reported closes; the others are the backend's conversion of
    each day's close;
  - days without a rate in any chosen currency are left out of all lines and counted.

## How the site uses it

| Piece | Where |
| --- | --- |
| Local route for the list | `GET /api/currencies` (`app/api/currencies/route.ts`) |
| Header conversion (the layout does not see `?currency=`) | `GET /api/stocks/{ticker}/quote?currency=XXX` → `{ticker, currency, converted: {value, currency, rateDate} \| null, unconvertedReason}` |
| Chart in a currency | `GET /api/stocks/{ticker}/history?currency=XXX` → `[{date, close, price_basis: "adjusted", converted \| null}]` (422 for an unlisted code) |
| Listings | `summary.listings`, read by `lib/stock-ticker-chrome.ts` with `parseTrackedListings` |
| Server reads | `lib/display-currency-server.ts` (`resolveDisplayCurrency`, `fetchInDisplayCurrency`), used by `lib/ticker-data.ts` and `lib/finance.ts` (`getConvertedCloses`) |
| Parsing and the decomposition | `lib/display-currency.ts` (pure, unit-tested in `tests/display-currency.test.ts`) |
| Control and dialog | `components/stocks/DisplayCurrencySelect.tsx`, in the ticker chrome beside the watchlist button |
| A read in the currency, whole or not at all | `localizeHolder`, `localizeRows`, `localizeSummary` in `lib/display-currency.ts`; `readInCurrency` in `lib/canonical-research.ts` |
| Closes for a tab | `getClosesIn` in `lib/finance.ts` |
| What stayed as reported | `components/stocks/CurrencyNotice.tsx` |
| Bars and indicators in the currency | `getConvertedOhlc` in `lib/finance.ts`; `convertedOhlcFromRows`, `convertedTechnicalSeries` in `lib/display-currency.ts`; `GET /api/stocks/{ticker}/technical-series?currency=` |
| Compare currencies | `components/stocks/CurrencyCompare.tsx`, `lib/currency-compare.ts` |
| Overview chart in the currency | `components/charts/price/usePriceHistory.ts` (loads `history?currency=` when a currency is chosen) |
| What the currency did | `components/stocks/CurrencyStory.tsx`, `indexedInBothCurrencies` and `currencyDecomposition` in `lib/display-currency.ts` |

No exchange rate is applied in the browser or on the site's server: every converted number
shown is a `converted.value` from the backend. The only arithmetic is on those values: the
range's returns and their split, and indexing both lines to 100. A code not in the list, a list that cannot be
read, or a 422 shows the page without a conversion. The research tabs and the swipe between
them carry `?currency=` so the header keeps its conversion.

Synthetic browser fixtures: `e2e/fixtures/display-currency.mjs` (rates; no KRW rate before
2019 nor in June 2026) and `e2e/fixtures/ticker-page.mjs` (`listings`: two for QAK, one
primary; unavailable for QAS; QAM alone; none for QAL). QAP is quoted in pence and reports in
dollars.

## Adjusted prices and availability

The backend keeps `price_basis` on every historical point and its `money` entry. The native chart and the optional converted line
use adjusted closes (splits and dividends); the visible label is
“ajustado a splits e dividendos”. The header quote and daily movement remain raw;
its additional conversion must carry raw basis too. Missing or mismatched basis
is refused, never replaced with a raw price under an adjusted label.

Technical overlays require
`availability_status: ready`, adjusted series and adjusted points. Stale/invalid
inputs hide overlays. The history proxy preserves the backend's typed HTTP 409
`adjusted_price_input_invalid`, instead of returning a raw series. Converted
history uses `cache: no-store`; native chart cache identity is
`adjusted-fx-v4`. Missing/stale FX produces null converted points and explicit
excluded-day counts; no browser-side FX calculation or rate fill occurs.
