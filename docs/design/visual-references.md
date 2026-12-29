# Visual References Log

External work is inspiration for principles, never a source to copy branding, layouts, copy, code, or assets. Record enough provenance to review rights and transformation.

External product screens (Koyfin, Stripe, Linear, TradingView, Morningstar Design System and others) are indexed in the [design reference board](reference-board.md), with a three-line note per screen. The images stay on the station, not in Git.

## Current repository references

| Reference | Status | Use |
| --- | --- | --- |
| `app/globals.css` and rendered components | Runtime source of truth | Tokens, utilities, responsive and interaction patterns |
| `design/direction-board.html` | Internal exploration | Directional comparison only |
| `design/hero-constellation-scroll.html` | Internal exploration | Related to the implemented homepage hero |
| `design/brand-navy-teal-system.html` | Historical exploration | Superseded palette; do not use as a runtime color source |
| Other `design/*.html` and `design/brand-tokens.css` | Historical/internal studies | Not canonical; verify against runtime before reuse |

## Runtime implementation exemplars

Study the rendered pattern, its responsive states, and its direct styling before extending it. These are implementation references, not components to copy wholesale. The identity in `docs/design/design-system.md` and `app/globals.css` takes precedence over dated descriptions below.

| Pattern | Study | What to preserve |
| --- | --- | --- |
| Marketing navigation and disclosure | `components/marketing/HeaderBar.tsx`, `components/marketing/SiteChromeMotion.tsx`, and the `.site-header*` rules in `app/globals.css` | Solid semantic surfaces, content hierarchy, CSS-owned morphing, open/close states, outside/Escape handling, and the desktop/mobile search transition |
| App navigation composition | `components/Nav.tsx`, `components/BrandHomeMenu.tsx`, and `components/marketing/site-chrome.tsx` | Active-state hierarchy, portal positioning, compact information density, and responsive search placement; treat it as a visual/compositional reference and re-check focus semantics for any new disclosure |
| Editorial typography and surfaces | `MarketingPageShell`, `SectionHeading`, and `GlassPanel` in `components/marketing/site-chrome.tsx` | IBM Plex Sans headings through `--font-display` (no serif face is loaded; see design-system.md, "Type and logo"), Plex Sans body copy, constrained line length, solid surfaces, and restrained accent for active states |
| Dense financial cards | `components/ScreenerSignalCard.tsx` with `components/ui/Card.tsx` and `components/ui/SignalBlock.tsx` | Label/value hierarchy, tabular numerals, signal redundancy, progressive density, and mobile readability |
| Responsive narrative motion | `components/marketing/HomeTickerStory.tsx` | Separate mobile/desktop geometry, transform/opacity animation, stable scroll reversal, and a meaningful reduced-motion final state |
| Complex hero motion | `components/marketing/HeroConstellation.tsx`, `components/motion/ScrollRuntime.tsx`, and `docs/design/motion-guidelines.md` | Singleton Lenis ownership, explicit page profiles, scoped GSAP scenes, cleanup, nonblank static content, and reduced-motion behavior |
| Focus and compact control states | `components/ui/Button.tsx`, `Input.tsx`, `SegmentedControl.tsx`, and `FilterChip.tsx` | Visible focus rings, state semantics, touch sizing, pressed/selected contrast, shared timing, and `motion-reduce` behavior |

### Unmounted motion reference — 2026-09-05

`components/marketing/HomeTickerStory.tsx` is retained as the repository's unmounted reference implementation of scroll-driven collapse/scatter choreography with FLIP-style source capture. It no longer supplies or owns homepage content: callers must provide real card data, and its authored mobile/desktop position tables intentionally cap the technique at five items. The homepage stopped mounting it because its former hardcoded financial values were fabricated; the motion mechanics remain useful without preserving those claims.

`components/ui/Dialog.tsx` (2026-10-03) is the shared modal on the native `<dialog>` element: focus moves in on open, the browser contains focus and makes the page inert, Escape and a backdrop click close it, focus returns to the opening control, and the shared scroll runtime is locked while it is open. Closing is immediate (the page stops being inert and gets focus back at once); the exit is a CSS transition that keeps the closed dialog painted for 200 ms, never a delay that holds the modal state. `e2e/watchlist-signed-out-recovery.spec.ts` verifies those behaviours on the signed-out watchlist and export prompts. There is still no drawer exemplar.

## Expanded ticker chart — 2026-10-03

`components/stocks/ExpandedChartDialog.tsx` and `ExpandedPriceCanvas.tsx` (PRD-74) are the repository's own Canvas 2D price chart, opened from an icon button in the top-left corner of the ticker hero chart, on the shared `Dialog`: full screen on phones, a large modal from 900px. It draws candles or a close line, volume, axes, a reading crosshair and the reader's Fibonacci and trend drawings straight from the backend OHLC rows. A bar without an open is drawn in the neutral colour, never assumed to be rising. Pinch, drag, wheel and keyboard move the view. The pure range, scale and level logic lives in `lib/expanded-chart.ts`. No chart library or third-party mark was added. Indicator controls and the 1D/5D ranges stay visible but disabled (`aria-disabled`, dashed) until ENG-152 and ENG-153 supply the data; their tooltip gives the reason, and pressing one repeats it in the chart's help line. A failed events load is the catalog's `chart.events.failed` inline PromptPanel with "Try again". The founder's direction came from a clickable prototype with generated sample prices; no prototype code or data was copied.

## Hero candles and two-day measurement — 2026-10-03

PRD-76 adds a candle icon beside the hero's expand icon. `TemporalLineChart` draws candles from the OHLC fields on its points when `mode="candles"`, and the choice is shared with the expanded chart for the visit. With `measurable`, a mouse drag, or a touch held still for `LONG_PRESS_MS` and then dragged, measures between two days. The expanded chart uses Shift and drag, because a plain drag pans. Both charts snap to each day's close and show the shared `components/charts/MeasureSummary.tsx`: the change and percentage in the up/down roles, days and sessions, and both dates. The arithmetic is in `lib/chart-measure.ts`, and the neutral rule for a candle with no open is in `lib/candles.ts`. Charts that do not opt in, such as the valuation history, are unchanged. Switching to candles reveals them left to right behind a soft-edged mask, on the line's draw-in timing, and shows them at once under reduced motion. `placeReading` puts the price reading beside, above or below the day it reads, inside the chart and clear of the hero's corner buttons.

## Ticker research chapters — 2026-10-04

`components/stocks/research/` (PRD-78, phase 1) holds the shared pieces the ticker tabs are rebuilt on, from the founder-accepted Spec *Página de ticker — leitura em camadas V1*:

- `ResearchChapter`: label, chart and the detail beside it.
  - The layout follows the chapter's own width through container queries.
  - From 56rem the detail sits beside the chart and stays in view.
  - From 30rem the detail cards form a grid under the chart; narrower than that, they stack.
  - `band` alternates `--bg` and `--surface-soft` without rules.
- `LeadStat`: the chapter's single large number.
- `ChapterCard`: a detail card for the side column.
- `ChartFrame` / `ChartPlot` / `ChartLabel`:
  - A chart can have a wide and a compact drawing; the compact one shows while the frame is narrower than 32.5rem.
  - The SVG stretches with the frame and keeps its stroke width.
  - Names and numbers are page text placed over the drawing by percentage, so they never scale. Stacked labels use `stackLabels` and `plotUnits` in `lib/chart-labels.ts`.
- `BeingBuilt`: the final place of a block whose data has not arrived. It shows the label, one sentence for the reader and the "Being built" badge; never a value, a dash or sample data.

The direction came from a clickable prototype with a fictional company and fictional numbers. No prototype code or data was copied. `tests/ticker-reader-copy.test.ts` keeps internal language ("canonical", "contract", "payload", "finance-backend", "Pending integration", "Data pending") out of every visible string on the ticker page.

## Ticker Overview and the Events layer — 2026-10-04

PRD-78 phase 2 rebuilds the Overview on the research chapters, in the Spec's order: Since your last visit, Technicals, Questions worth asking, Fundamentals and Relationships.

- **Hero:** Market cap and Next earnings sit under the chart; 30-day volatility is gone.
- **Score disc:**
  - Each slice is a button, by pointer and by keyboard, with the whole slice as its target.
  - Picking a slice opens the axis card. Its meaning and measures wait for ENG-155 and ENG-157.
- **Technicals:** (`components/stocks/TechnicalsChapter.tsx`; values and histories in `lib/technical-readings.ts`)
  - Values only: each with its name in plain words, its periods and its scale. No verdict, score, vote or up/down colour. `tests/technical-readings-render.test.mjs` draws the section and allows only its own list of words and colours. `tests/no-verdicts.test.ts` reads the words of every page and route.
  - **One ring is the last close** (`AveragesBoard`): the price stands over it in large type, a stem falls from it, and a fine line leaves the stem for each average. How far a line runs is the distance in price, on one scale whose ends read "Lower price" and "Higher price". The line stops at the average's name. A filled dot is the simple average, an open one the exponential, a dotted ring another price level.
  - The numbers stand beside the drawing in their own columns. "Close vs simple" is a column, never a label at the end of a line: its sign runs against the direction of the line. The other price levels say in those columns how each is made.
  - No hairlines between the rows: the drawing carries them. Beside the cards its rows are as tall together as the cards are. The drawing keeps the whole width of the chapter, with the cards under it, until both fit (`drawing="wide"` in `ResearchChapter`).
  - On a phone each line takes the whole width under its name and its numbers. The stem is one line from the ring to the last row, and passes behind the numbers it crosses.
  - The chapter does not open with a price chart: the page already has one above it.
  - **Key readings** use the card of the instrument pages (`InstrumentHero`): four readings on one track of 0 to 100. **Differences** have no fixed scale, so their tracks run from the lowest to the highest value of the history. The two ends of a card's tracks are written once under them. Each row keeps its line of meaning.
  - **The usual range** is where the reading stood on 8 bars in 10 of the history drawn, with the lowest and the highest tenth left out (`usualRange`). It is explained once, for both cards. The range never leaves its track, and it is left out, on the screen and read aloud, where it would take 95% of it. Under 40 values there is none.
  - **A press draws the history** (`TechnicalHistoryPanel`) with the panes of the instrument chart (`components/instruments/StudyPanes.tsx`). A reading stands under the closes on the same dates. An average inks as many of the last closes as its period and fades the earlier ones. Every mark has its name over the chart. Nothing is open before the reader presses.
  - The history is a card that stands in front of the page: it keeps to the foot of the window while the chapter is in view and rests at the chapter's end (`dock` in `ResearchChapter`). It takes 36% of the window. The page moves only as far as the history would cover the pressed row, and the card's edge falls between two rows, never through one.
  - By keyboard, Tab goes from the pressed row to its chart and then to the next row. Shift and Tab go back to the row. Escape closes. A row that takes focus stops clear of the history.
  - Histories come from the prices the page already has: a year of days, 5 years of weeks, 10 years of months. A past value counts no later price. What cannot be calculated carries the missing mark, with the reason the prices give (`missingCause`): too few of them, no volume, or a close that did not change. Where they give none, nothing is said.
  - RSI, Stochastic RSI, ADX and MACD carry their past along, and a year of days starts in the middle of an older company's prices; so do weeks and months until the complete history is here. Their first values are left out, before the usual range is read, for as long as more than a tenth of a value still comes from that start (`settles`). The name over the chart says from when. A company listed within the year keeps them all: the complete history says when it starts (`technicalBars`).
  - Days show no exponential average past 100 days: daily prices reach back one year (`LONGEST_DAILY_EXPONENTIAL`). Prices under 1 have four decimals, or as many as write three digits of them (`priceUnit`), and the chart makes room for its longest number.
  - Days are read from the daily year: the complete history arrives as weekly bars, which serve weeks and months (`technicalBars`). A month older than a year is therefore made of whole weeks, which can cross into the next month, and the section says so under 1M.
  - When the complete history did not load, 1W and 1M say so: the marks read "Not loaded", and `company.prices.failed` takes the board's place where the averages cannot be drawn.
  - The lines leave the stem once, over time, when the reader gets to them, and always reach their full length: a length tied to the scroll would say a wrong price. They slide to their new places when the timeframe changes. With reduced motion they are drawn in place.
- **Events layer:** a toggle in the expanded chart, off by default.
  - `lib/event-markers.ts` builds one marker per company event from the bitemporal events read model. The result's id, or the event's where there is none, is its identity, so a revision moves the date instead of doubling it. Only what happened has a marker.
  - Each marker lands on the bar that holds the event's day, a day or a week long, and on the next bar when the exchange was closed.
  - Markers closer than a tap stack on one stem.
  - A tap on a marker, or the previous/next buttons, opens the card: what it was and when, in the words of `lib/when.ts`. No effect on the price is inferred.
  - The events are fetched without blocking the page, and the chart reads them when it opens.

## Ticker Fundamentals and Financials — 2026-10-05

PRD-78 phase 3. Founder rule for these tabs (2026-10-04): only values the backend reports. Growth, changes on the year before, ratios and differences between line items are Being built until the backend sends them (ENG-170, ENG-90).

- **Fundamentals:** Revenue, Operating margin, Cash and debt and Dividends, as chapters.
  - `ReportedBars` draws reported values from a zero line, with the numbers written on the bars. Losses hang below the line.
  - The wide drawing writes every bar's value. The compact drawing writes the ends and uses short years ('25).
  - At the two ends of a chart, labels align with the bar's outer edge so they stay on the plot.
  - Margins and net cash come from the summary rows the Overview reads, so a fact has one value across the tabs.
- **Financials:** "Where each dollar of sales goes". The card and "Biggest changes" sit beside the flow on wide screens and under it on narrow ones, like every chapter. With the 1400px page width the full flow appears from about 1300px.
  - From 900px of chart space the full flow runs left to right. The reported chain (sales → gross profit → operating income → net income) is drawn to scale and bottom-aligned, so profit runs along the bottom.
  - Branches that are not reported are outlined nodes of a fixed size, with a thin dashed ribbon. They say where money goes, never how much.
  - Below 900px: three columns. Sales is a bar; then its four parts (› where they open); then the children of the open part.
  - The year and Amount / % of sales use the shared segmented control with the sliding selection bubble.

## Ticker Valuation — 2026-10-05

PRD-78 phase 4. Same rule as phase 3: only reported values.

- `ReportedLine` draws a reported series over time, with time across and the value scale spanning the series.
  - The highest observation and today's value are written on the line, as page text. A series without a value of today ends in a hollow dot, and its last value stands with its day on a line of its own under the axis, where nothing can cover it.
  - Axis names are years when the span covers more than two years, months otherwise, thinned so they never collide.
- "All four" is a list of row buttons, 44px tall; the chosen row is outlined.
- The "What the price assumes" steps are round −/+ buttons, 44px. Until ENG-165 lands they answer in a status line.

## Ticker Business and buybacks — 2026-10-05

PRD-78 phase 5.

- **Business:**
  - Profile becomes Business on the research chapters, keeping the Spec's tab order.
  - The company's own description leads "How the business works" as page text, up to 44rem wide. The facts sit in the side card.
  - The buys → makes → pays map and "What it depends on" keep their final places with the Being built block.
- **Buybacks:**
  - Each reported execution is a bar (`ReportedBars`), with years named at their first execution. The first and last amounts are written on the chart.
  - The side card lists the latest eight executions: the period, then spent, shares and average price.

## Ticker conformance pass — 2026-10-05

A review against the accepted Spec (PRD-78) found these items, now fixed.

- **Screens:**
  - The ticker page and its chrome use the Spec's measures: 1400px maximum, and 20px side margins on phones (14px below 340px).
  - The detail column is beside the chart from 960px (300px, 340px from 1200px).
- **Overview:**
  - The hero chart opens on 1Y.
  - "What do you make of it?" shows Overdone / Fair / Not sure yet. A tap answers with the Spec's message and an OK; nothing is saved.
  - The averages follow the timeframe and always hold 50/200 days, 20/40 weeks or 10/20 months (`AVERAGE_PERIODS`).
- **Events layer:** insider trades are marked as being built.
- **Every block** with a summary figure shows the date it refers to.
- **Signals, Ownership, AI Research and Methodology** follow the design rules:
  - no page header and no footnotes;
  - no section numbers and no dashes in place of values;
  - controls that are not ready answer with a message instead of sitting disabled.

## Rankings — 2026-10-07

The ranking pages, the weekly cut and a company's Rankings section carry the homepage identity into a working page. `components/picks/ranking/RankingBoard.module.css` owns the three rankings (rules in [`design-system.md`](design-system.md), "Ranking pages"); `components/picks/Rankings.module.css` owns the weekly cut and a company's standing.

- **Universe band:** `RankingsUniverse` draws the same resting universe the ticker page keeps under its identity (`lib/ticker-universe`, `drawUniverseFrame` at rest), turning around the page's own accent node, or the mark in the header on the three rankings, and fading out at the band's bottom edge. It pauses off screen and in background tabs; reduced motion draws one still frame.
- **Editorial list, not boxes:** ranked companies are rows on hairlines: rank, ticker and name, the measured parts as thin bars in the model's order, and the score. The whole row is one target: it opens the company's card on a ranking, its page on the weekly cut.
- **Light along the hairlines (weekly cut):** a short run of accent light travels along each row's hairline as the list arrives and again under the pointer, the same gesture as the network's light along its links (H9).
- **Below the paid tier,** made-up rows stand blurred under the shared pop-up (`PromptPanel` `overlay`).
- **A company's standing** is a field of nodes from bottom to top, with the company's own node in the accent and light running from it toward the top.
- **Disclosure** is one line on a hairline with the full statement in a fold, present on every ranking surface.

Motion is CSS-only (rise, fill, pop, light) and reduced motion removes all of it.

## Expanding selector study — 2026-07-21

The reusable expanding selector transforms mechanics from the references below into a Vesconte-specific analytical control. It carries no ticker, investment-horizon, URL, or routing semantics. No reference code, assets, branding, or layout was copied.

| Reference | Source inspected | Principle retained | Rejected or replaced |
| --- | --- | --- | --- |
| [Glass Calendar](https://21st.dev/community/components/ravikatiyar/glass-calendar/default) | Rendered demo, registry component, demo source, and compiled CSS | Native horizontal overflow inside one glass vessel; touch-friendly item selection | Calendar composition, date state, and the absence of snap/radio semantics |
| [Expandable Tabs](https://21st.dev/community/components/victorwelander/expandable-tabs/default) | Rendered demo, component source, demo source, and compiled CSS | Compact-to-expanded disclosure and short label continuity | Conventional tab row, spring bounce, and button-only semantics |
| [Sliding Tabs](https://21st.dev/community/components/ruixen.ui/sliding-tabs) | Rendered demo, registry source, and demo source | Measured active geometry, `ResizeObserver`, keyboard model, and continuous indicator motion | A moving tab pill and permanently visible four-option layout |
| [Tubelight Navbar](https://21st.dev/community/components/ayushmxxn/tubelight-navbar/default) | Rendered demo, component source, and demo source | Restrained shared active-state continuity and responsive density | Navbar styling, icon substitution, and pronounced glow |
| [Liquid Weather Glass](https://21st.dev/community/components/ui-layouts/liquid-weather-glass/default), [Liquid Glass by Suraj](https://21st.dev/community/components/suraj-xd/liquid-glass), and [Liquid Glass by Pace](https://21st.dev/community/components/paceui/liquid-glass/default) | Rendered demos, registry/component source, demo source, and compiled CSS where exposed | Separate tint, highlight, edge, blur, and content layers | SVG displacement over text, global pointer followers, hidden cursors, elastic drag, and strong refraction |
| [Skewed Adjacent Hover Tabs](https://recent.design/i/nnkaerr-skewed-adjacent-hover-tabs) | Public demo description and rendered reference | Adjacent choices react with small opacity and scale changes | Skew and decorative hover choreography |
| [Mixing Horizontal and Vertical Scroll](https://www.awwwards.com/inspiration/mixing-horizontal-and-vertical-scroll) and [Horizontal and Vertical Scroll](https://www.awwwards.com/inspiration/horizontal-and-vertical-scroll) | Rendered inspiration pages and linked project context | Clipped continuation cues for local horizontal movement inside a stable vertical page | Page-level scroll hijacking and narrative scroll effects |

Vesconte transformation: a stationary center window sits over a native snap viewport; real radio inputs remain the semantic source of truth; drag previews a controlled choice and the parent owns the committed state. Reduced motion removes smooth travel and scale transitions because none of the inspected implementations supplied a complete reduced-motion path.

## Ticker selected-node direction — 2026-08-03

| Reference | Principle retained | Rejected or replaced |
| --- | --- | --- |
| User-provided ticker-page composition sketch | A selected colored node establishes identity before company name and price; a sparse relationship field connects the product page to the homepage topology | Exact spacing, typography, navigation geometry, chart styling, decorative density, and any implied third-party brand language |
| `components/marketing/HeroConstellation.tsx` | Focused-node projection, slow spatial drift, depth-based de-emphasis, separate blurred-background and sharp-connection passes, deterministic static reduced-motion state, and clear foreground/background separation | Homepage pinning, ScrollTrigger, Lenis ownership, node focus dialog, fabricated ticker values, and page-level scroll narrative |

Vesconte transformation: the ticker hero uses a non-interactive, hero-local 3D Canvas field built from the relationship data already loaded for the page. The Canvas measures the semantic-color DOM node beside company identity and uses its exact center as the origin of every relevant edge. Relationship strength and confidence control sharp edge and endpoint prominence; unrelated points remain grey in a separately scaled and blurred depth layer. GSAP animates only the initial 550ms focus interpolation—there is no ticker-page ScrollTrigger, pinning, or Lenis instance. The field pauses offscreen and when the document is hidden, reduces density and relation count on mobile, and renders its final state without a loop under reduced motion. No external assets or code were copied.

## Shared scroll runtime — 2026-08-03

The homepage remains the motion reference, but its document-level mechanics now live in `components/motion/ScrollRuntime.tsx` and mount once from the root layout. Ordinary routes inherit `standard`, the app route group declares `operational`, and the homepage opts into `narrative`; only its constellation registers a ScrollTrigger scene, unpinned, so the sections scroll over the field while its camera turns. Header and ticker-story observers subscribe to the same scroll channel. Motion tokens preserve the approved `0.1` Lenis interpolation, cinematic scrub, depth bands, and homepage distances. Document overscroll is contained, route navigation cancels residual inertia, and marked tables, menus, and local panels retain native nested scroll. Reduced motion deactivates Lenis and registered scenes while retaining native document flow and complete static content. Future pages must reuse the runtime, profile, lock, nested-scroll, and scene contracts rather than copying listeners or creating another smooth-scroll controller.

## Relationships observatory — 2026-08-03

The dedicated Relationships view extends the approved ticker selected-node language into an analytical instrument. It retains the semantic center node and deterministic topology, while sector color, relative raw strength, and a broader point field make the universe useful for discovery rather than decorative ranking. Canvas owns connection geometry and directional traces; accessible DOM buttons own node selection, focus and touch. Strength controls geometry and uses a nonlinear connection-weight curve; confidence controls resting clarity, while selection always restores focus. The selected company flows into a compact comparison lab with company name as the primary identity, two indexed-price paths overlaid in one frame with independent vertical scales, factual company context, and a separate navigation action; discovery cards expose the remaining active-layer companies. The saved expanding selector is a circular three-position reel: previous and next choices wrap around a legible selected view without resembling route navigation. A concise, persistent map key explains strength, confidence, sector color, and directional arrows. The canonical numeric evidence window uses the compact shared segmented toggle. `probableSpurious`, causal explanations, analysis/trading modes, named investment horizons, and invented lead/lag intervals remain visually unencoded until the backend supplies confirmed edge-level contracts.

## Add a reference

| Field | Value |
| --- | --- |
| URL or approved file |  |
| Owner/creator |  |
| Date accessed |  |
| Why it is relevant |  |
| Principles extracted |  |
| Planned transformation |  |
| Assets/code copied | None; otherwise stop and obtain explicit rights |
| Licensing/privacy notes |  |
| Decision owner |  |

Do not add an external reference merely to justify a predetermined visual. State what was learned, what was rejected, and how the result remains specific to Vesconte.

## Segmented selector study — 2026-10-03

The shared selector uses one solid selection bubble that slides to the next option. During a horizontal drag it lifts, follows the pointer and settles on the nearest option on release. Vertical drags can still scroll the page. The original study used the system controls described by the founder as a reference for the gesture. Vesconte renders the bubble and its clipped labels with its own CSS and spring animation.

## Events calendar week view

The public calendar (`/calendar`, `/calendar/[category]`) opens on one week. `CalendarStage` sends the sky, the week's name and its days at once; `CalendarLanding` reads the events; `CalendarFrame` holds the controls. The founder pointed to earnings-calendar sites that show a week of companies. Only the idea of reading a week at a glance was taken; no layout, colours, logos or code were copied.

- **The layout changes with the screen (FV-90).** From 1024px the five days stand side by side and the whole week fits one view. Below that the days are a strip and one day is open under it, so Friday is one press away and never a scroll. A weekend day appears only when something falls on it. The styles choose the layout, so the server's first paint is already right.
- **A day is a constellation** (`lib/calendar-sky.ts`, `Sky.tsx`): each company a circle whose area is its market value, packed around the largest. In miniature beside the date all days share one scale, so a full Thursday looks full. The open day has the large one, with names inside the circles that fit them. A dividend is an outline at its company's true size. Pressing a circle lights its line, and pointing at one without a name shows it. The pictures are hidden from assistive technology because the list beside them says the same names.
- **The list says who, never when (FV-93, FV-94).** The reader's own companies come first with a star, then results by market value, then dividends. The open day names the ranges ("Over $100B"). Pressing an event says when: the kind, the day and the hour at the place of the event, and under them, in small, the same moment in UTC and where the hour is from. Releases and meetings open like companies, and are never cut short: a release has only its name to say which one it is. The second release of a month reads "full figures" when the answer says so (`again`). Lines are never numbered, because a number reads as the order of the day, and no company is drawn larger than the rest of a column. A company without a known size is under "Size not known", never among the smallest.
- **Colour is the company's sector (FV-100),** gathered into six families (`CALENDAR_SECTORS`), because nearly every event is an earnings report and colour by type left the page in one colour. The key under the constellation (under the week when no day is open) names each colour and filters by it (FV-101). Shape is the type: a full dot for results, a ring for a dividend, a square on its corner for a release or a meeting of a central bank. A company without a sector is neutral, and where no company has one the key is left out.
- **Types, sectors, watchlist, search and the open day** filter the week already read and live in the address, so they answer at once; opening a day over the week is a step the browser's back undoes. Each type counts what it shows under the other filters. Another week or month is a navigation: its name and an empty frame show immediately.
- **Today is the reader's day,** on the reader's clock (`lib/reader-day.ts`). A few lines sent with the page mark it before the first paint, so nothing moves when the page's code arrives, and the week that an address without one opens on comes from the time zone that Vercel reads from the connection.
- **A light week** (fewer than twelve companies) also lists the next large reports.
- **A failed read is a `StatePrompt`,** never a week without events. A read of 500 events is cut, whether or not the API says so, and is repeated in weeks and halves until each part fits (`getWholeCalendarRange`). What is known to be missing is named, never counted as nothing. A watchlist that did not load filters nothing and says so.
- **Behind the band** turns the Rankings universe with `subject={false}`, placed the way a company page places it. There is no large title and no introductory copy.
- **The month** (`MonthBoard`) is the same days in small: each its constellation, all on one scale, and from 1024px its first three companies in the week's order. A phone shows the whole month at once, with no sideways scroll. A day opens in its week. Below 1024px a day with an economic release carries its diamond by the date, because a release has no circle. The calendar shows only weeks and months wholly inside the year either way the API serves, so a day that was never read is never drawn as an empty one.
- **Related companies** need an account. The search offers "Related to" for the company it names, and the server narrows the week (`?around=`).

Known gaps, not filled in the frontend: supplier and customer links, whether results come before the open or after the close, market holidays and company logos have no source.

## Weekly market atlas — 2026-10-18

`components/atlas/AtlasExplorer.tsx` follows the founder-approved atlas prototype (version 18): regions as tinted outlines that hold 80% of their weight, labels in spaced capitals, dots sized in four steps, a bundle curve between regions thickening with the number of ties, the zoom stack and level indicator at the right edge, and a details panel beside the map. The prototype's tool rail, themes, movement playback and Pro tools are not built: nobody is Pro yet. No prototype code or data was copied; the runtime draws only what `/v1/atlas*` returns.

The second pass (2026-10-19) brings the map closer to the same prototype for signed-out and free readers: the controls float over the map (Browse atlas, How to read, Layers, Find on the map; Aa and Key in the zoom stack), regions are tinted with paper-coloured borders and a coastline, the signed-in ground tilts 38° and sinks into wells, balls are shaded with a shadow, sized continuously by market value and ringed by region when they bridge two, bundles are strands of real ties, "Most connected" sits in the lower corner and the week's line carries the average correlation. `docs/features/market-atlas-weekly.md` lists what each tier sees and what stays unbuilt. The prototype's drawing rules were reimplemented against the live payload; no prototype code or data was copied.

The Pro pass (2026-10-19) adds the prototype's history and tools on the same visual language: a pill-shaped time bar centred above the week's line (hatched with a padlock when locked), a left tool rail of square icon buttons (bottom-left above the bar on phones), a workbench of rounded dock and tray cards above the bar, Layers sections with small accent "Pro" tags, the theme and influence cards top right, accent movement arrows bowing one way and dashed red/green influence arrows the other, and, when a locked control is pressed, the `atlas.pro-only` PromptPanel in the shared `Dialog` (the prototype's non-modal upsell card was replaced on 2026-11-30: the founder's state rule makes every locked state a PromptPanel, and a dialog is the surface that follows a reader's action). Readers without Pro see the same controls dimmed with an accent dot. The prototype's drawing rules were reimplemented; no prototype code or data was copied.

The P6 pass (2026-12-04, after FV-30) removes the floating Browse card: the regions become one solid strip in the band along the map's foot, scrubbed like the shared segmented control; the links between regions become the Layers switch "Strongest links"; Most connected moves to "This map"; Groups open from the tool rail as a sheet. Pills, the gradient panel, the translucent tooltip and the Source Serif headings give way to the site's 6 px radius, solid surfaces and `--font-display`.

## Relationship orbit — 2026-11-05

The founder asked for the Relationships tab to read like the atlas instead of a plain list, and for readers without an account to see that more ties exist, locked, with a tap that asks them to create one. `components/atlas/RelationshipOrbit.tsx` (geometry in `lib/relationship-orbit.ts`) draws one company as the centre of an orbit in the atlas's own language:

- **Regions are sectors** around the company, tinted with the atlas hue of the region (`zoneHues`), with paper-coloured borders between them and a coastline on the outer edge. The company's own region sits centred at the top; the others follow by the share of its ties. Names are in spaced capitals with a colour swatch.
- **Each tie is a shaded ball** in its region's colour, on a line from the centre whose width and opacity follow the tie's strength. Distance, width and opacity use **one fixed scale for every company** (distance is 1 − √correlation; strength is full from 0.6). A page whose ties are all weak draws them far out and faint, never next to the company, and the square root keeps weak ties such as 0.15 and 0.25 visibly apart. Fixed dotted rings mark 0.50, 0.25 and 0.10, labelled in the gap before the company's own region (0.25 is unlabelled on phones). The strongest tie in a region takes the middle of its sector.
- **The company's own region** is told apart from the regions of its ties: labelled facts above the orbit ("GWRE's region" in the region's colour, then the atlas week), a firmer coastline and an "X's region" tag on its sector, and the same tag in "Where its ties land".
- **Locked ties** share one hatched sector with a dashed coastline. Their grey, blurred balls sit outside the weakest visible tie (they are weaker by definition) and are placed from their count alone, never by region or strength. A pill on the sector ("10 more") opens the shared `Dialog` with the `PromptPanel` invite.
- **Reading:** pointing at or focusing a company lights its line and ball in the accent. Its reading (name, region, whether it is the company's own region, and the value on a 0–1 bar) sits in the side column under "Where its ties land" while the chapter is wide enough to keep that column beside the orbit; on narrower chapters, such as phones, a tap shows it as a card over the bottom of the orbit (with a close button) and a second tap opens the company. Tickers are page text over the drawing (they never scale) and link to that company's Relationships tab.
- **Motion:** sectors fade in and ties fly out from the centre with a short stagger; the company's ring breathes. Reduced motion draws everything at rest.
- **The list** under it keeps the region colours (swatch, bar fill and region name) and, signed out, shows the rest of the list as the Rankings silhouette with one solid offer panel over it.

No external code, assets or data were used.

## Events tab — 2026-11-05

The founder found the ticker Events tab plain: a lone date, a month grid mostly empty for one company, a table half "Not reported" and filings listed by raw form codes and file names. The tab is rebuilt on the research chapters, in this order: Next earnings, Events on the price, Reported against estimate, Filings and documents.

- **Next earnings:** a compact card at the top of the timeline's side column (founder, 2026-11-05: it should sit in a corner, not take a whole row): the date, what is left until its hour when the source gives one ("in 7 hours"), the weekday, the hour and how sure the day is, and the period and estimates as labelled facts. The small EPS record that repeated "Reported against estimate" was removed.
- **Events on the price** (`components/stocks/events/EventTimeline.tsx`, geometry in `lib/event-timeline.ts`) replaces the month grid. The closes, one a week, are a quiet area. Each event is a marker in a lane above the price, with a stem down to the price; markers closer than 22px stack. Events that happened are filled and touch the price. What is still to come is hollow, to the right of a dashed Today line, on a shaded band. Results whose day passed without a figure are hollow too, before that line, and say "we have no figure yet". The word Today stands on the side of its line that has room. Kind chips with counts filter the markers, and 1Y / 2Y / 5Y set the window. Choosing a marker reads it in the side column beside the chart (under the chart on narrow screens): its kind, title and moment (`lib/when.ts`), and what the page's reads already say about it (`lib/event-details.ts`): the quarter's reported EPS and estimate for results, the amount, record and payment dates and frequency for a dividend, a split's ratio, and documents filed that day. Marker lanes above the price are only as many as the stacking needs. The month calendar stays at `/calendar`, linked from the chapter.
- **Reported against estimate** (`EarningsAgainstEstimate.tsx`, `lib/earnings-chart.ts`): per quarter, a hollow mark for the estimate and a filled one for what was reported, joined by a line, green above and red below. No amount is computed in the frontend (founder decision, 2026-11-05); the surprise shows when the source sends it. A measure the source does not carry yet (revenue today) is one sentence, not a column of "Not reported", and the full table, with only the columns that have values, is in a fold.
- **Filings and documents** (`FilingsList.tsx`, `lib/filing-labels.ts`): plain names ("Quarterly report", "Insider trade", "Large holder over 5%"), the form code beside them, the filer kept when the title names one, never a file name. Every document has its own line with the day it was filed, also when two have the same form and title. Grouped by month with a coloured edge per kind, filterable by kind, twelve at first.

Category colours follow the expanded chart's events layer. Reduced motion removes the reading's rise and the marks' fade. No external code, assets or data were used.
