# Ticker Research Views

Status: Phase 2 first vertical slice implemented for visual review.

## Information architecture

- Overview remains the quick read. Research views do not repeat its price chart, final grade, technical readings, metric ribbon, or relationships preview.
- Research navigation keeps the primary destinations visible in one horizontally scrollable secondary bar. Only Financials, Signals, and More use compact anchored disclosures.
- Research, Overview, and Relationships links preserve only controls local to their destination.
- Overview and Research views use one stable evidence order; chart, statement, metric, event, and relationship controls remain explicit local states.

## Addresses of chapters

- `lib/page-map.ts` lists the places of a company page an address can lead to: tab, chapter id, label, kind of company, and the words a reader would type. A published id does not change. `lib/page-map.json` is generated from it (`node scripts/page-map.mjs`), without the words.
- `tests/page-map.test.ts` keeps the map equal to the chapters the tabs draw. A chapter left out is named there with the reason.
- `lib/destinations.ts` builds the address of a place and finds places from typed words. A jump keeps the display currency (`usePageJump`).
- `/stocks/:ticker/valuation#analysts` opens on that chapter, loaded or reached inside the app. `components/arrival/` waits for the page's content, places the chapter under the header and keeps it there while later blocks come in; the reader's scroll or Esc ends it. A document loaded again at such an address goes back to the height it was left at once its content comes. The Model Lab uses the same arrival for its report's addresses.

## The assistant

Who has it is the backend's to say, by its feature catalogue: `assistant.jumps` is the button with the panel, and `assistant.chat` the conversation inside it, never without the first. One build serves every state. The company layout asks on the server, beside the page, which never waits for it (`components/assistant/AssistantForReader.tsx`), and tells the browser through `components/assistant/open.ts`; until then, and for a reader who does not have it, the page loads none of its code. The answer says whose it is: it goes when the person signed in changes, and one for somebody else, as Back may bring, counts for nothing. One that could not be read, or did not come in four seconds, changes nothing. Its words are in `lib/assistant-copy.ts` and its states in the shared `lib/state-copy.ts`. The AI room of the account page says whether this browser is connected and until when, and disconnects it, when `assistant.chat` is open to the reader. The apps in the same panel follow a feature of their own, `ai.connector`: `lib/ai-connections.ts` reads both beside the page, and `lib/account/ai-apps.ts` says what an app is shown as after a press.

- `components/assistant/AssistantHost.tsx` is mounted once, by `app/(app)/layout.tsx`, and loads `AssistantPanel.tsx` once the reader has the assistant, at the first page that has a description (`components/assistant/pages`; today those of companies and funds). From then on the panel is only shown or hidden, so the conversation's frame is never moved. `AssistantPanel.tsx` puts together its pieces: `PanelHead`, `Pills` (the start and the next questions), `ShowingRow`, `AskField` (the field and its list), `usePage` (the page on screen, as its description has it), `usePlace` (jumps, and where the reader is), `useRoom` and `useSheet`.
- From 75rem (`ROOM_FROM`) the panel is a 390 px column, and the page makes room for it: `moveRoom` in `components/page-room/page-room.ts` changes both in one movement, or at once when the address asks for the panel, the window changes width or the reader leaves the pages that have it. A part of the page that changes column, or that comes into view as the column closes, comes in after the others made room. A drawing hidden from screen readers that moves with the page, such as the line under the current tab, carries `data-page-room-part`. Below that width it is a sheet from the bottom. It opens at 66% of the height at most, over a light shade that closes it; once something was asked or a place is on view it takes 55% at most, without the shade, so the page can be read and scrolled above it. With the shade it is a dialog and the page behind it is inert (`useModal`); without it the page keeps what takes the focus above the sheet. Under 640 px of window height it takes 66% (never less than 23.5rem while there is room), its head is lower and the "Showing" row lies over it, so that an answer can be read. With under 420 px of height left, as over a phone's keyboard, it takes all of it. Its handle and head follow the finger: far or fast enough down it closes, and otherwise goes back. The close button and Escape do the same.
- Before anything is asked the panel offers up to five places and three questions for the tab and the kind of page (`lib/assistant-suggestions.ts`), and after an answer two of those questions not asked yet, where the whole conversation stays in view above them. A fund is offered only the places that hold something: Filings, and the two questions about them, only once the page knows that it has some (`CompanyFilings`). The questions keep to what the backend's tools hold. A place opens at once. A question is asked at once when an AI is connected; otherwise it waits in the field, the connect step opens, and the reader sends it themselves. Signed out, the step says to sign in (`SignInStep`); the question, chosen or written, is kept in the tab's session storage (`kept-question.ts`) and is back in the field afterwards. These steps and the settings have the panel to themselves, with Back in place of the star.
- One field. While the reader types, `findDestinations` lists the places that fit and Enter takes the first. One or two letters are read against the names on view alone, and of equal matches the name that begins with the words comes first. With their AI connected, Enter goes to a place only when the text names one and says nothing else (`namedDestination` in `lib/destinations.ts`); any other text is a question. The option Enter will take is always the marked one. Until the page knows its kind of company, the places of both kinds are searched; one the page does not have is named with "not on this page".
- After a jump the chapter's heading takes the focus and a row under the panel's head says "Showing" and the place, with Back; it says "Opening" from the press until its page comes. While the panel or its bar is open, `markPlace` (`components/arrival/mark.ts`) marks the place's main block. A place that has not come after 10 seconds gives the reader's words back, with one line; when it comes after all, both go, and the page goes there unless the reader has scrolled or pressed since. A question sent, or another place, ends that wait. The row and the mark of the place on view stay while the reader asks more. The sheet folds into a bar with the place and Back when the reader made the move, unless they are writing. A move made by the AI keeps the sheet open, leaves the focus in the field and is announced; it happens only while the panel or its bar is on screen and the reader is still where they asked.
- The button, the sheet and the bar hide while the header search, a header menu or a dialog is open; the column stays beside them. The page ends above the button and above a sheet it can be read with.
- The conversation (`useChat.ts`, `chat-bridge.ts`) starts when a signed-in reader presses Connect, or as the panel opens where this browser is connected already. The frame is a site of its own at `ASSISTANT_FRAME_ORIGIN`, and there is no chat without one: `docs/operations/assistant-frame.md` says what each side keeps, how the frame is published and how it is run here. The reader connects once per browser, for 30 days at most. The tools open to the reader are read from the backend once their OpenRouter account is connected, and again before the next question when one was found closed. Disconnect, in the frame's settings and on the account page, removes the frame with the key and the conversation, in the other tabs too, and the panel says until when the key works at OpenRouter; signing out disconnects the browser; another reader in the session starts the whole panel again. A conversation that has not opened after 10 seconds ends, and Connect is back.
- Escape inside the frame (`components/assistant/frame`) is passed to the page (`onEscape` in `chat-bridge.ts`), where it clears what is being typed, then leaves the step on view, then closes the panel. An answer that does not fit keeps its question at the top, unless the reader has scrolled; a reader at the end stays there. A figure that is a change, such as growth, has its sign. Its words are in `copy.ts`, held to the site's copy budgets.
- A prepared Model Lab test: while the backend serves `prepare_lab_test`, the reader's AI is also offered that tool and `lab_vocabulary`. Otherwise neither it nor the reader is told anything of the Lab. The two go through the same client, limits and messages as the others; what a tool is given may hold lists and names with values. A test that is ready is a card under the answer (`frame/test-card.ts`, inside the conversation's frame): what it tests, its stocks when that sentence does not name them all, how many tests when there are several, the price when there is one, and Open in Model Lab. Under the button come when it trades, how long only teaches the model and that the stocks were chosen today: on a phone they open with Before running. The button stays in view while the card's rows are, once two lines of its own test can be read above it. That no day, gain or loss of the question sells a stock is a row of the composer's Review. What it says of the test is the tool's, handed over by the page (`lib/assistant/lab-test.ts`), and never the AI's. Alone, a test that needs changes has no card: the AI says what and asks. A test of a later question makes another card; those before fold and are called Earlier test. Two tests of one question are both current, asking again keeps the cards the question already has, and the same test prepared again moves to the end.
- The address of a prepared test is read from the tool's answer, in the one form the backend writes (`labLink`), and stays in the page: the frame knows the card by a number and the AI gets the answer without it. A fresh press on the card's button hands it to the composer through this tab's storage, as a link opened in the browser is (`lib/model-lab/draft-link.ts`), and goes to `/lab/new?from=link`. Nothing runs there without the reader.
- The AI writes no number of its own, in digits or in words: sixty days, a third higher and triple are numbers; small ones that only count things, such as "three things" or "four times a year", are ordinary words. What the Lab says of its own bounds may be written with its word right after, such as "120 days" (`lib/assistant/counted.ts`). The length of time in the name of a figure, such as the 12 months of its debt due, may be written beside that figure. What a sentence claims is not judged by its words. On the question that prepared a test nothing the AI writes is drawn: the frame writes "Your test is ready. Nothing has run yet." over the card, and for one more test that was refused in the same try, the first thing it has to change, in the tool's words (`toChange` in `lib/assistant/lab-test.ts`). On the questions after it, for as long as the conversation holds a test, and under a test that was refused, the AI answers as always and the frame writes over it "This is not a test result. Tests run only in the Model Lab."
- The panel does not scroll: the start scrolls itself, and the frame gives way to what stands around it, with its answers scrolling inside. While the reader types, the list lies on a card just above the field, over the end of the conversation, which keeps its size and its scroll; it goes away while the focus is in what it covers. When OpenRouter is busy, fails or cuts an answer short, or has no credit left, the frame says so in the place of the answer, with one button that asks again (`ask_again`); the field stays empty. Each time before it asks the AI the frame reads the key at OpenRouter: when the daily limit is spent it says when questions start again, with a button that opens the settings on that limit; once the limit is above what was spent, that question has a button that asks it again. At the key's own limit it offers to raise it there. The reader chooses the daily limit in the settings, from $0.50 to $10; each connection starts with $1. A key that ended or that OpenRouter refuses goes back to Connect, which says so. The panel's other tabs then say that the connection ended, and a question under way when the reader disconnects in another tab goes back to the field. On a phone, connecting and the settings have the whole height of the sheet. When Vesconte refuses the question, it stays as asked with the reason right under it; closing the reason, or emptying the field, goes back to the start or the conversation, and "Got it" puts the question back in the field. Any other question without an answer goes back to an empty field, unless the reader stopped it or changed company (a page without the assistant is not a change); the list stays away until its words change. The model is sent the last three questions with their answers, and what the tools gave for the last one alone. The last prepared tests stay with it, with their question, until another replaces them or the company changes.
- A fund has the assistant on its own page, with the places that `page-map.ts` gives a fund (`placeOn`). A published id keeps its name, whatever tab of a fund it leads to. The pages of the other instruments match no description.
- The panel is drawn in the site's own colour roles, so it follows the theme the page has. The conversation's frame is a page of its own: this one tells it the theme in force (`useThemeInForce`), at its start and at each change, and until then it has the browser's.
- A new kind of page is one file in `components/assistant/pages` and its line in the list of `index.ts`; nothing else of the assistant names a kind of page. The description (`AssistantPage`) has the pattern of its addresses and `read`, which says of one address: what the panel's head shows; its subject (another subject starts another conversation, another address of the same one does not); the noun for sentences such as "about the company on screen"; its names; the lines the AI is told of it; its places, how typed words find them, and the places and questions to offer. `company.ts` has the two there are, of a company and of a fund. What a page only knows once it has drawn, such as a company's name and kind, it writes with `setJumpState` and `read` receives; a new kind of such fact is a field of `PageFacts` (`components/arrival/jump-trail.ts`). A page with places puts `data-arrival-part="content"` on its content, `data-chapter-main` on each chapter's main part, and mounts `HashArrival`; its layout has `AssistantForReader`. `CONTEXT` in `frame/protocol.ts` says how long each part of a description may be. `e2e/assistant-pages.spec.ts` runs a second kind of page, described only in its fixtures, through the real host, panel, messages and loop.
- A new tool: `docs/operations/assistant-frame.md` has the steps. One the site does not know is left out.
- Once `assistant.jumps` and `assistant.chat` are released to everyone, the AI Research tab leaves the navigation and the swipe, and `/stocks/:ticker/ai-research` opens the overview with the panel open (`?assistant=open`, `lib/assistant/released.ts`). While only some accounts have them, they have the panel and the tab. The FAQ's answers that name AI follow the same released features, read on each request (`faqGroups` in `lib/faq-content.ts`); until then they are the ones of the AI Research tab.
- `openFeatures` (`e2e/fixtures/features.ts`) opens it in a browser test, to the account or released; without it `e2e/assistant-panel.spec.ts` checks that a company page and the calendar carry nothing of it.

## First vertical slice

### Business (PRD-78, phase 5; formerly Profile)

- `/stocks/:ticker/business`; the old `/profile` path redirects permanently (`moved` in `lib/instruments/kinds.ts`).
- **Companies** have two chapters:
  - **How the business works:** the reported description, with the company facts and identifiers beside it. `Based in` is the home country of the company, with a link to its page; without a known home there is no such line. The reported country of the exchange is written as `Listed in`, with a link when it is not the home (`lib/company-countries.ts`). The last fact is a link to the company's own investor page, for companies in `lib/investor-pages.json`. The map of what the company buys, makes and sells is Being built (ENG-160, ENG-163).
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

Status: closed and visually approved. Signals are not published (`lib/signals-publication.ts`), so the tab has no page: its address and the old `/indicators`, `/performance` and `/signal-history` open the overview, with their query. Publishing builds `/stocks/[ticker]/signals`, the single Signals & Indicators surface, and the old addresses then lead there.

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

- `/stocks/[ticker]/ai-research` uses the shared Research shell and navigation, until the assistant is released to everyone.
- The page is a capability preview while the ticker view is not connected to the AI integration.
- The question field, Ask control, and suggested questions are explicitly disabled; the page sends nothing and does not generate simulated answers.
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
