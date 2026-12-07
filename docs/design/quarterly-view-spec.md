# Fundamentals by year and by quarter: implementation spec

Accepted design from the quarterly exploration of 2026-12-07 (prototype `?qv=7` on branch
`codex/quarterly-design-7a50ef08`). The founder's verdicts are in `founder-verdicts.md`
(2026-12-07 section). This file is for the builder who turns the prototype into the product.

## 1. The page switch

- **Control.** There is one Years / Quarters control per page. It sits in a bar above the chapters, which reads "Each fiscal year" or "Each fiscal quarter". Charts never get their own period switch.
- **No quarters filed.** When a company has no quarterly rows, the control is replaced by the mark "Years only" (a control with one option does not render). Not "Reports yearly": half-yearly reporters exist, and the feature store only knows annual and quarterly periods (coordinator decision, 2026-12-07, pending the founder's confirmation).
- **Quarters not known.** When the quarterly read fails or is unavailable, the page shows neither the control nor a mark: a failed read is not "no quarters".
- **Unit switch.** Revenue has no $ / % growth unit switch; growth has its own block (section 4).
- **Chapters with no quarterly view.** Operating margin shows "Years only" in Quarters. Cash and debt in Quarters shows the latest quarter ends, up to 8, and the note gives their real count. A chapter with no quarterly rows of its own (cash and debt, free cash flow, dividends) keeps its Years drawing in Quarters and shows "Years only".
- **Plan window.** History by plan is one definition in time: anonymous 2 years, free 5 years, subscription all (`HISTORY_YEARS`). Quarters are cut by the same date.

## 2. Years view: split-year bars

- **Bars.** Each year's bar is made of its four quarters, Q1 lightest to Q4 darkest, with no key.
- **Hover, focus or tap on a quarter.** It highlights the same quarter in every year. The label above the column gives the amount and the change on a year earlier.
- **Worked-out quarters.** A quarter derived from reported totals (year less Q1–Q3, first half less Q1, nine months less first half) is hatched, and the label names how it was worked out.
- **Scope.** Used for Revenue and dividends paid. A series that can go below zero never uses a tonal ramp inside the year (see section 5).

## 3. Quarters view: window, strip, plan lock

- **Window.** 20 quarters on desktop and 8 on phones, over an overview strip of the whole history. Axis labels name the year once at each Q1 and the last quarter in full.
- **Moving the window.** By dragging the strip, with the wheel, or with the keys ←/→, PageUp/PageDown, Home and End.
- **Past the plan's first quarter.** Moving the window there shows made-up bars, blurred, behind the PromptPanel; the locked part of the strip is dimmed. This exception to "no fake values" holds only because the bars have:
  - no labels, values, dates or axis;
  - a fixed seed, generated in the browser;
  - no API request;
  - `aria-hidden`, and they are inert;
  - a count taken from the plan window, never from the real history.
- **PromptPanel.** It is the only locked surface, in one format at every size. Its small form is chosen inside the component by container width (`@container` tiers at 17.5rem and 11rem): a reduced constellation and lock, the line "Free account: 5 years", and the Create account button.
- **At the plan edge.** The panel never hides more than it leaves readable: at least 4 of the 8 quarters stay real on phones, 8 of the 20 on desktop.

## 4. Growth block (Revenue; dividends will reuse it)

Sits under Revenue's main chart in both views. The prototype code is in `GrowthChart.tsx`, `growth-trend.ts` and `period-views.tsx` (`GrowthBlock7`).

**Header.** "+x.x% in fiscal 2025 · +y.y% after inflation · Word".
- In Quarters: "+x.x% Q3 FY2026 on a year earlier · Word".
- Phones: two lines, the figure and period on line one, then after inflation and the word. A line never ends on a separator.
- All growth figures show one decimal.

**Bars.** One bar per year: reported growth on the year before. In Quarters it is the same quarter a year earlier, with no inflation split.

**After inflation.** a = (1 + g) / (1 + i) − 1. Never a subtraction, never called "real growth".
- *i* is consumer prices in the reporting currency's area, averaged over the fiscal year.

**Cases.** A dark tick marks *i* on every adjusted bar.

| Case | Drawing | Label lines after "FYyyyy ±g%" |
|---|---|---|
| g > i, i ≥ 0 | light 0→i, full tone i→g | Inflation i% · After inflation +a% |
| 0 ≤ g < i | light 0→g, hatched red-family area g→i | Inflation i% · After inflation −a% (red) |
| g < 0 < i | red bar 0→g, hatched area 0→i | Inflation i% · After inflation −a% (red) |
| i < 0, g ≥ 0 | full tone from the tick (below zero) up to g | Prices fell i% · After inflation +a% |
| i < g < 0 | red bar 0→g, tick below it | Prices fell i%, revenue fell g% · After inflation +a% |
| g < i < 0 | red bar 0→g, tick above its end | Prices fell i% · After inflation −a% (red) |
| \|g − i\| < 0.5 pt | light 0→g, tick, no sliver | Inflation i% · In line with inflation |
| \|i\| > 10% | plain bar, quiet dashed tick | Inflation i% · High inflation: not adjusted |
| no price series | plain bar, no tick, no legend | (head only) |

**No bar.** An open circle on zero, with the reason in the label:
- "Year before zero or below"
- "Reporting currency changed"
- "N-month fiscal year" (or "Fiscal year not 12 months")
- "Year before was short" (the year after a transition)
- The first year on record draws nothing.
- On a history cut by the reader's plan, the first year shown uses the served growth value when there is one; otherwise its label reads "Year before not on your plan", and nothing is drawn.
- Until the pipeline serves the fiscal-year length (`periodMonths`, `growthReason`), a year whose end is outside 350–380 days after the year before is treated as a transition, and the next year as "Year before was short". Served values win.
- "Definition changed" and "Not comparable" (no single comparable period) complete the list.

On a quarter (Quarters view; coordinator decision, 2026-12-07) the same reasons read:
- "Year-ago quarter zero or below"
- "Reporting currency changed"
- "Fiscal calendar changed" (the feature store's `transition` covers a fiscal year not 12 months and quarters more than 20 days apart)
- "Follows a calendar change" (`after-transition`)
- "Definition changed", "Not comparable"
- "First year of quarters" draws nothing, as the first year does.
- "Year-ago quarter not on your plan": only a quarter with no served growth row and no quarter a year earlier on the reader's plan. A served `first` stays first: the feature store saw the full history.
- A value across quarters of different lengths (`periodDaysDiffer`) is drawn, and its label adds "14 weeks vs 13" (or "92 days vs 85").

**Currency change.** A dotted line at the change and the tag "Reports in EUR from 2019" at the top of the plot.

**Legend.** Names only, under the title, and only what the window draws:
- "Up to inflation", "Above inflation", and "Below inflation" when a hatch is drawn.
- Phones: "Inflation", "Above", "Below".

**Values.** Values appear only in the hover or tap label. It sits in a band reserved at the top of the plot (wide 62, compact 84 plot units), with a thin leader to the column, so it never hides a bar. Other columns dim to 55%.

**Latest bar.** One step stronger at rest.

**Clipping.** Applied when the shown bars have at least 3 values and the largest is above max(30%, 3 × the median of their sizes).
- The clipped bar runs to that limit with a break mark and carries its true value. That value is the only number inside the plot (coordinator decision, round 13).
- The strip clips by the same rule.

**Window.** 18 years on desktop and 9 on phones. In Quarters, 20 and 8. Strip as in section 3.

**Pace word.**

| | Years | Quarters |
|---|---|---|
| Values | after-inflation growth | reported growth |
| Medians compared | last 3 vs the 3 before | last 4 vs the 4 before |

- Dead band: max(1.5 points, |earlier median| / 4).
- Recent median below 0 gives "Shrinking". Otherwise, above the band "Growing faster", below it "Growing slower", else "Steady".
- No word with fewer than 6 (or 8) periods, or with any period among them non-comparable, high-inflation or without prices.
- The ⓘ then adds one sentence, e.g. "No pace word: one of the last six years is not comparable." With no price series (today): "No pace word until inflation data is available." On a plan-cut history, "fewer than six years shown", not "on record".

**ⓘ.** Method sentence: "Inflation is the change in consumer prices in the reporting currency's area, averaged over the fiscal year. 'After inflation' shows whether reported growth beat it; it is not a measure of units sold."

## 5. Free cash flow

- **Years.** One bar per fiscal year, red when below zero. The four quarters appear in the label above the column on hover or tap.
- **Quarters.** One continuous series in one colour, with light year lines.
- **What it never uses.** A diverging stack, a tonal ramp or a bridge.
- **Growth.** No growth block.
- **Worked-out quarters.** Only Q4 (the year less Q1–Q3) is marked as worked out.

## 6. Blocks per chapter

| Chapter | Years | Quarters | Growth block |
|---|---|---|---|
| Revenue | split-year bars | window + strip + lock | yes (with inflation in Years) |
| Operating margin | year bars | "Years only" | no |
| Cash and debt | year-end rows | latest 8 quarter ends | no |
| Free cash flow | year bars, quarters on hover | one series, year lines | no |
| Dividends paid | split-year bars | window (Q4 marked worked out) | later, same block |

## 7. What the page reads today

- `?period=quarters` opens Quarters; no parameter is Years. There is no prototype switch.
- Inflation is not served: the Growth block draws the "no price series" case and shows no pace word.
- Quarterly growth is served (finance-feature-store `financial_ratios.quarterly_growth.v1`, read on its own as `lineItemId=revenue_growth_yoy`): in Quarters the Growth block draws each quarter on the same quarter a year earlier, with the annual chart's reasons and marks; rows without a fiscal quarter are skipped. A value across quarters of different lengths (`periodDaysDiffer`) adds one line to its hover label, "14 weeks vs 13" (or "92 days vs 85"). A quarter with no growth row is "Not comparable", or draws nothing when no quarter ends a year before it. A company with quarters but no quarterly growth keeps "Years only".
- The plan window is served: `financial-statements` and `corporate-actions` carry `historyWindow` `{tier, years, since, earlierPeriodsExist}` (finance-backend 84ddf72, README "Plan History Window"). The lock is drawn only when `earlierPeriodsExist` is true and the series' own first period ends near `since`; revenue reads the quarterly income window, free cash flow the quarterly cash-flow window, dividends the corporate-actions window. "Year before not on your plan" follows the annual income window. When `historyWindow` is absent or null (an older backend, a failed probe), the date rule on `HISTORY_YEARS` is the fallback. `HISTORY_YEARS` still names the next plan's years in the prompts. Locked bars come from a fixed seed.
- Statement reads per page view (finance-backend `GET /v1/tickers/{ticker}/financial-statements`, in parallel): Years 5 (income annual, balance annual, cash flow annual, cash flow quarterly, quarterly income `lineItemId=revenue`); Quarters 7 (those, plus quarterly income `lineItemId=revenue_growth_yoy` and balance quarterly). The page uses only revenue and revenue growth from the quarterly income statement, so it reads those line items alone: the backend's plan row cap (`event_rows`: 50 signed out, 250 free, 500 subscription, newest period first) counts every income line, and the frontoffice pages through a truncated read, so a whole quarterly income read cost several requests per view. Filtered, each fits in one page on every plan (8 and 20 quarters). The quarterly cash-flow read is not filtered yet (free cash flow needs its components).
- Fixture tickers QAQ (quarters, with quarterly growth: a 14-week quarter, a `definition` gap, a quarter with no row), QAS (quarters without quarterly growth) and QAGX (growth reasons, in the feature store's served shape) exist only in the e2e stub.

## 8. Pipeline fields needed

1. Quarterly income, balance and cash-flow statements (revenue, free cash flow, dividends paid, cash, debt), with `periodEnd`, `fiscalYear` and `fiscalQuarter`.
2. Per quarter, a derived flag naming the method: `annual_minus_q1_q2_q3`, `ytd_q2_minus_q1` or `ytd_q3_minus_ytd_q2`.
3. Per period, the reporting currency, and a currency-change marker with from/to and the first period. **Served** (finance-feature-store 1d9e0e8): `dataQualityFlags.currencyChange`, and `earlierCurrency` on growth before the change.
4. Per annual period, the fiscal-year length in months. **Served**: `dataQualityFlags.periodMonths` and `fiscalTransition`.
5. Revenue growth per year and per quarter (on the same quarter a year earlier), served with a reason code when not comparable: `first`, `currency`, `negative-base`, `transition`, `after-transition`, `definition`, `missing`. **Served** for years and quarters (`dataQualityFlags.growthReason`; quarters also `periodDaysDiffer`, `comparedPeriodEnd`, `derivedQuarters`).
6. Consumer-price inflation per currency area, averaged over each company's fiscal year (not the calendar year), with source and vintage. Null when there is no series.
7. Growth after inflation and the price case (`above`, `below`, `in-line`, `high`, `none`), computed by the pipeline with the rules above, so every surface agrees.
8. The pace word and its withheld reason (years and quarters), computed with the rule above.
9. The plan history window per tier, served by the backend, with the first unlocked period. **Served** (finance-backend 84ddf72): `historyWindow` with `since` and `earlierPeriodsExist`; not yet installed, so the date rule remains the fallback.
