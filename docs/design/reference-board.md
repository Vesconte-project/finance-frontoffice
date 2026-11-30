# Design reference board

Screens from finance and data products, and from the design systems that document them, for the design agents (`vesconte-ui-builder`, `vesconte-ui-critic`). It replaces a paid gallery (Mobbin, Refero) for the questions we ask most: watchlists, scores, rankings, dense tables, and the empty, locked and error states.

Captured on 2026-11-30 from public pages only: no login, no account, no paywall or bot-check bypass, `robots.txt` honoured. External work is a source of principles, never of branding, layout geometry, copy, code or assets (see [visual references](visual-references.md)).

## Where the images are

The screenshots are internal reference material and are not in Git. They live on the station under

`artifacts/finance-frontoffice-design-reference-board-291cc75e/design-reference-board/`

(relative to the station root). Each reference below has four files, named `<id>--desktop.png`, `<id>--desktop--full.png`, `<id>--mobile.png` and `<id>--mobile--full.png`. Desktop is 1440 × 900. Mobile is 390 × 844 at 2× scale. `--full` is the whole page, cut at 6000 px. `capture-log.json` records the URL, HTTP status, title and visible word count for every capture, including the blocked ones. `capture.mjs` and `targets*.json` in the same folder recapture the board (see [Recapture](#recapture)).

**Words** below is the number of visible words on the first screen, desktop / mobile. It counts navigation, labels and numbers, so it measures how busy a screen is, not how much prose it has.

## How to use it

1. Search by **state**, not by look: "empty watchlist", "locked score", "table failed to load", "screener with no results".
2. Open the 2–4 references for that state, then write three lines in the PR: the reference, the principle borrowed, and what was left out.
3. Build only with our primitives (`PromptPanel`, `BeingBuilt`, `Card`, `Button`, `SegmentedControl`, `FilterChip`). If a reference seems to need a new component, stop and ask.
4. Put our screen beside the reference in the review contact sheet. The critic compares the two.

Each reference has three lines. **Shows** says what is on screen. **Use** says what applies to Vesconte. **Avoid** says what not to copy. Pills, gradients, glow and translucent panels are always on the avoid list: `design-system.md` rules them out.

## Coverage

| Product | Status | Notes |
| --- | --- | --- |
| Koyfin | Captured | Home and two help pages. The help pages show real app screens. |
| Simply Wall St | **Skipped** | Every page, help centre included, returns a Cloudflare human check. |
| Morningstar | **Swapped** | morningstar.com returns 403. Replaced with the public Morningstar Design System: writing rules for empty states, errors and numbers, plus its chart standards. |
| Stripe | Captured | Dashboard docs and the Stripe Apps design patterns (empty state, communicating state, loading, chart layout, filter controls). |
| Linear | Captured | Home (with the product screen), the redesign article and the Display options docs. |
| Public | Captured | Home and the AAPL stock page. |
| Robinhood (web) | Captured | AAPL stock page and the Legend page. |
| TradingView | Captured | Symbol overview, financials overview and screener. A sale pop-up was closed with Escape. |
| Seeking Alpha | **Swapped** | Symbol pages and articles show a human check (PerimeterX). Replaced with the public help-centre FAQ on Quant ratings and factor grades. No product screen. |
| Fiscal.ai / Finchat | **Skipped** | fiscal.ai returns 403 to automated browsers. The API docs load but show no product screens. |
| Google Finance | Added | Comparable quote page. Lists, quote, AI summary and research panel on one screen. |
| Yahoo Finance | Added | Comparable quote page, kept mainly as a counter-example. |
| IBM Carbon | Added | Empty-state pattern and data-table usage: the design-system source for states and density. |
| Stock Analysis, Finviz | Tried, skipped | Both return a Cloudflare human check. |

## References

### Koyfin

**`koyfin-home`**: [koyfin.com](https://www.koyfin.com/). Words 39 / 28.
- Shows: a marketing headline over a real app screenshot. The screenshot has dense grey tables, a `/` search field and modules for indices, news and currencies.
- Use: the product screen is the pitch. 39 words on the first screen is a fair ceiling for a Vesconte landing view.
- Avoid: the three-line centred headline and the floating "Ask Koyfin AI" pill.

**`koyfin-help-watchlists`**: [My Watchlists](https://www.koyfin.com/help/mywatchlists/). Words 91 / 57.
- Shows: the real watchlist screen. Each list is a tab. A toolbar holds Columns, Summary, Group and Sort. Rows are grouped by sector and there is a 1-year sparkline column.
- Use: a watchlist is a table whose columns the reader chooses. Group rows by sector, use one sparkline for the trend and one tab per list. Summary rows (average, max, min) belong in the table, not in a sentence.
- Avoid: twenty columns of 9 px text and uppercase micro-labels. They fail our 4.5:1 contrast and 44 px touch targets.

**`koyfin-help-commandbar`**: [Command bar & search](https://www.koyfin.com/help/command-bar-search/). Words 84 / 70.
- Shows: a command bar at the top of the app. Type a ticker, then a function key, to jump to a view.
- Use: keyboard-first search. Having `/` focus our header search is a cheap idea for later, not part of this wave.
- Avoid: terminal codes (`G`, `MYW`, `DVD`). Our readers are not Bloomberg users.

### Stripe

**`stripe-dashboard-docs`**: [Web Dashboard](https://docs.stripe.com/dashboard/basics). Words 289 / 123.
- Shows: the Dashboard's navigation: Home, Balances, Transactions, Customers, Product catalog, then Shortcuts (pinned and recent). `?` lists the keyboard shortcuts.
- Use: navigation names places with nouns. Pinned and recent items form a personal layer, which maps to our watchlist and saved research.
- Avoid: the density of the docs page. It is a manual, not an app screen.

**`stripe-pattern-empty-state`**: [Empty state](https://docs.stripe.com/stripe-apps/patterns/empty-state). Words 333 / 122.
- Shows: writing rules for empty states. The title says what is missing ("No customers yet."). The description is under 14 words. The action echoes the title ("Add customer"). "Nothing yet" and "no match for these filters" get different messages. Render order is loading, then error, then empty, then content.
- Use: these are the PromptPanel `empty` rules almost word for word. An empty section inside a full page stays compact, and an empty result is never shown as an error.
- Avoid: the dashed-border box as a new component. Use PromptPanel's inline surface.

**`stripe-pattern-communicating-state`**: [Communicating state](https://docs.stripe.com/stripe-apps/patterns/communicating-state). Words 204 / 97.
- Shows: when to use a toast and when a banner. A toast follows a user action, has under four words and at most 30 characters, and dismisses itself. A banner persists and asks for an action on a system-level issue.
- Use: a confirmation after the star or a save is a short transient line. A persistent message is only for something the reader must do.
- Avoid: banners for data that has not arrived. That is `BeingBuilt` or PromptPanel territory.

**`stripe-pattern-loading`**: [Loading](https://docs.stripe.com/stripe-apps/patterns/loading). Words 329 / 104.
- Shows: the loading indicator matches the scope of what is loading: full view or one section. A 200–300 ms delay stops a flash for fast fetches. Loading goes inside each tab, never around the tab bar. A pending button replaces a separate spinner for actions.
- Use: sections of a company page load on their own, the tab bar stays live, and the star and save buttons show pending in place.
- Avoid: a page-wide spinner when one block is waiting.

**`stripe-pattern-chart-layout`**: [Chart layout](https://docs.stripe.com/stripe-apps/patterns/chart-layout). Words 327 / 109.
- Shows: the chart follows the reader's question. Line for "up or down?", bar for "how much each?", meter for "what's the breakdown?", sparkline for "quick trend". Every chart sits in a fixed-height box, charts in one row share a height, and the headline value sits above the chart.
- Use: this confirms `LeadStat` above `ChartFrame`. Fixed heights stop layout shift when data arrives.
- Avoid: Stripe's chart styling. Absolute amounts use neutral ink in our charts.

**`stripe-pattern-filter-controls`**: [Filter controls](https://docs.stripe.com/stripe-apps/patterns/filter-controls). Words 203 / 93.
- Shows: one chip per attribute, in two states. Suggested shows `+` and opens a menu. Active shows the value and `×`, which clears it.
- Use: screener and ranking filters show active values only, with clear in one tap.
- Avoid: the pill shape. Render with our `FilterChip`.

**`stripe-apps-design`, `stripe-apps-patterns`**: [Design your app](https://docs.stripe.com/stripe-apps/design), [Design patterns](https://docs.stripe.com/stripe-apps/patterns).
- Shows: the index of Stripe's app patterns and its rule that custom styling is limited on purpose, to keep the platform consistent and accessible.
- Use: it is the same stance as ours: one identity, primitives first, colour limited by contrast.
- Avoid: nothing to borrow visually. These are index pages.

### Linear

**`linear-home`**: [linear.app](https://linear.app/). Words 140 / 160.
- Shows: a headline, one line, then the real product: a sidebar, an issue with its activity, and a properties column on the right.
- Use: quiet chrome and hierarchy carried by grey text. The right properties column mirrors our detail column beside the chart.
- Avoid: the oversized dark-mode marketing headline.

**`linear-redesign`**: [How we redesigned the Linear UI](https://linear.app/now/how-we-redesigned-the-linear-ui). Words 98 / 92.
- Shows: the redesign aimed to "reduce visual noise" and raise the hierarchy and density of navigation. Themes come from three variables (base, accent, contrast) instead of 98. Blue chrome was cut back for a "more neutral and timeless appearance". Before building, the team stress-tested the direction on the environment, the appearance and the hierarchy.
- Use: our single-accent rule is the same choice. The stress test is the step wave 1 skipped. Try a direction on every state (empty, locked, error, long names, dark mode) before it reaches code.
- Avoid: copying the process length (weeks of daily full-screen explorations). Take the principle.

**`linear-docs-views`**: [Display options](https://linear.app/docs/display-options). Words 187 / 101.
- Shows: one "Display" button opens a small panel: layout (List or Board), grouping, ordering, toggles, and the visible properties as a set of on/off tags.
- Use: the model for choosing watchlist and ranking columns. One control, all view settings in one place, and the choice is remembered.
- Avoid: the gradient backdrop around the docs image and the dark-only rendering.

### Public

**`public-stock`**: [AAPL on Public](https://public.com/stocks/aapl). Words 209 / 54.
- Shows: a left index of the page's sections (About, Market cap, P/E, Forecast, Earnings). Price, day change and after-hours with their times. Range buttons under the chart. An order card on the right.
- Use: a section index helps a long company page. The price block is three short lines: value, change, time.
- Avoid: the buy card and the email-capture bar over the content. A serif green price.

**`public-home`**: [public.com](https://public.com/). Words 396 / 44.
- Shows: a two-line headline, three 2–3-word feature chips, and a video hero.
- Use: feature labels of two or three words.
- Avoid: a video hero and agent-hype copy.

### Robinhood

**`robinhood-stock`**: [AAPL on Robinhood](https://robinhood.com/us/en/stocks/AAPL/). Words 229 / 118.
- Shows: name, price, day change and after-hours in four lines. A one-hue line chart whose colour follows the day's direction. Range tabs. A sticky order card.
- Use: the shortest price header in the set, and colour that carries the direction with no legend.
- Avoid: a chart with no axis or values (levels cannot be read), the promo card inside the content, and pill buttons.

**`robinhood-legend`**: [Robinhood Legend](https://robinhood.com/us/en/legend/). Words 20 / 27.
- Shows: one headline, one button and a photo of a multi-monitor desk.
- Use: the restraint: 20 words on the first screen.
- Avoid: a photo as proof in place of a readable product screen.

### TradingView

**`tradingview-symbol`**: [NASDAQ:AAPL](https://www.tradingview.com/symbols/NASDAQ-AAPL/). Words 107 / 52.
- Shows: an identity row (logo, name, ticker, exchange). Close and post-market prices side by side, each with "Last update at". Tabs: Overview, Financials, Technicals and more. A chart with a "Prev close" line, then a strip of returns from 1 day to All time.
- Use: every price carries its time. The returns strip under the chart reads performance in one line.
- Avoid: badge clutter ("Indicative data", "Get primary feed"), the sale pop-up on load and the gradient promo button.

**`tradingview-financials`**: [AAPL financials overview](https://www.tradingview.com/symbols/NASDAQ-AAPL/financials-overview/). Words 256 / 73.
- Shows: a "Key facts" grid with four columns. The label sits above the value, the unit is small after it ("5.14 T USD"), and a `›` on the label opens the detail.
- Use: a label/value grid for company facts, with a chevron as the drill-down cue in place of a sentence.
- Avoid: pill sub-tabs, and an About paragraph cut off mid-word.

**`tradingview-screener`**: [Stock screener](https://www.tradingview.com/screener/). Words 394 / 136.
- Shows: a dense sortable table with preset lists, one filter per column, and tabs that switch the column set (Overview, Performance, Valuation, Dividends). The analyst rating is an arrow glyph plus a word. On mobile, Escape-closing the sale pop-up opened a preset list, so that capture shows a preset.
- Use: tabs for column sets instead of one endless table, and a rating as glyph plus word.
- Avoid: "—" in place of missing values (our rule bans it), pill filters, and mobile rows that cut company names to four letters.

### Google Finance (added)

**`googlefinance-quote`**: [AAPL:NASDAQ](https://www.google.com/finance/quote/AAPL:NASDAQ). Words 384 / 182.
- Shows: three columns: lists and portfolios on the left, the quote in the middle, research and AI on the right. An outlook bar (bullish, neutral, bearish percentages). A one-line AI summary that expands, above a grid of key stats. "AI content may include mistakes" at the foot.
- Use: AI text as one expandable line next to the data, close to how our AI research should sit. On mobile the stats grid becomes two label/value columns.
- Avoid: three columns at 1440 that squeeze the chart, pill buttons, and a sentiment bar with no visible source.

### Yahoo Finance (added, counter-example)

**`yahoo-quote`**: [AAPL](https://finance.yahoo.com/quote/AAPL/). Words 488 / 61.
- Shows: three navigation bars, a market strip with sparklines, a left section menu, the quote and chart, a stats table, trending tickers, an ad slot and a consent bar.
- Use: the left section menu works. The rest shows what density without hierarchy looks like: the most words of any screen on this board.
- Avoid: competing modules, ad slots, stacked navigation.

### Seeking Alpha (swapped to help centre)

**`seekingalpha-help-quant`**: [Quant ratings and factor grades FAQ](https://help.seekingalpha.com/premium/quant-ratings-and-factor-grades-faq). Words 76 / 53.
- Shows: five factor grades (Value, Growth, Profitability, Momentum, EPS Revisions) from A+ to F against the sector. An overall rating that is not an average. Updated daily before the open, covering about 5,600 stocks, for subscribers only.
- Use: the screen shows only the grade, and the methodology lives in help. State cadence and coverage once, in help, not next to every score. This fits our 5-dimension scorecard.
- Avoid: video-first help. The grade card itself was not captured (bot check).

### Morningstar Design System (swapped)

**`morningstar-mds-empty-states`**: [Empty states](https://designsystem.morningstar.com/writing-guidelines/empty-states/). Words 268 / 123.
- Shows: two cases. When "the user did something" (no results), copy is needed: the headline gives the situation and the body the way forward ("Remove or change some of your search criteria"). When "the user needs to do something" (a new list), the flow should mostly speak for itself: "don't add copy just because you have the space". No blame, and no "sorry" unless we are at fault.
- Use: watchlist empty and screener no-results, directly. The default line is "There are no investments matching that search."
- Avoid: Title Case headlines. We write in sentence case.

**`morningstar-mds-errors`**: [Errors and stress cases](https://designsystem.morningstar.com/writing-guidelines/errors/). Words 226 / 96.
- Shows: the best error is the one designed away. When an error is unavoidable, say what happened, why, and how to move on, letting the UI carry part of it.
- Use: the PromptPanel `error` status: one sentence plus a retry verb, with the UI showing which block failed.
- Avoid: nothing visual. Text rule only.

**`morningstar-mds-numbers`**: [Numbers](https://designsystem.morningstar.com/writing-guidelines/grammar-and-style/numbers/). Words 222 / 122.
- Shows: numerals everywhere in tables and charts. K, M, B and T for thousand, million, billion and trillion. Spell out numbers under ten only in sentences.
- Use: one unit rule across tables, charts and `LeadStat`.
- Avoid: none.

**`morningstar-mds-chart-standards`**: [Chart design standards](https://designsystem.morningstar.com/charts/design-standards/). Words 200 / 61.
- Shows: "use when" and "don't use when" for each plot. Lines for trend, bars for comparison, horizontal bars for long labels or many items, a donut only for parts of 100%.
- Use: a checklist for the critic: does the chart type answer the reader's question?
- Avoid: Morningstar's visual language (condensed type, red brand).

Also read, not captured: [Container and element titles](https://designsystem.morningstar.com/writing-guidelines/container-titles/). Pages and modals take noun phrases that name the place, not the task ("Your Portfolios", not "Manage Your Portfolios"). A subhead only adds information the UI cannot show. This is the copy rule wave 1 broke.

### IBM Carbon (added)

**`carbon-empty-states`**: [Empty states](https://carbondesignsystem.com/patterns/empty-states-pattern/). Words 149 / 98.
- Shows: the anatomy is an optional image, a title, a body, a primary action and an optional secondary link. There are three types: no data, user action (no results, done) and error management (permissions, system, configuration). The state appears in the space of the missing data. "More content doesn't necessarily mean it's a better solution."
- Use: the same anatomy as PromptPanel, and the rule that the inline state replaces only the block that is empty.
- Avoid: illustrations. Our panel's constellation header is the only visual.

**`carbon-data-table`**: [Data table usage](https://carbondesignsystem.com/components/data-table/usage/). Words 129 / 85.
- Shows: five row heights. The header row matches the body rows. The toolbar height matches the row height. A batch-action bar replaces the toolbar on selection.
- Use: one row height per table, with toolbar and header aligned to it, for `.data-table`, watchlist and rankings.
- Avoid: zebra stripes. We separate rows with hairlines.

## Five takeaways

1. **A score is a glyph or label plus a value. The method is one click away.** Seeking Alpha grades A+ to F, TradingView shows an arrow plus "Strong buy", Google an outlook bar. None puts a paragraph next to the score. Our 5-dimension scorecard follows the same rule.
2. **Empty, error and loading are different states, rendered in that order: loading, error, empty, content.** Empty copy names what is missing in a short title, adds a sentence under 14 words, and offers an action that echoes the title (Stripe). "No match for these filters" differs from "nothing yet". A new list often needs no copy at all (Morningstar). All of it fits PromptPanel's existing statuses.
3. **The best first screens are numbers and labels, not prose.** On the first desktop screen, Robinhood Legend shows 20 visible words, Koyfin 39 and TradingView's symbol page 107. Yahoo shows 488, and it is the screen nobody would copy. Use the word count in `capture-log.json` to compare our screens before review.
4. **Every value carries its context in a few characters.** Show the time on each price ("Last update at", "After hours"), the unit small after the number ("5.14 T USD"), and a `›` on a label that opens detail (TradingView, Google, Robinhood). These replace sentences that explain the number.
5. **Dense tables stay readable by switching column sets, not adding columns.** TradingView uses Overview, Performance and Valuation tabs. Koyfin lets the reader pick columns, group rows and add summary rows. Carbon keeps one row height. What not to borrow: "—" for missing values and names cut to four letters on mobile.

## Recapture

On the station, inside a managed task, with the pinned Playwright image (no host install):

~~~sh
mkdir -p "$TMPDIR/pw/scripts"
cp <board>/capture.mjs <board>/targets*.json "$TMPDIR/pw/scripts/"
cd "$TMPDIR/pw" && echo '{"type":"module","private":true}' > package.json
docker run --rm -u "$(id -u):$(id -g)" -e HOME=/tmp -v "$TMPDIR/pw:/work" -w /work \
  mcr.microsoft.com/playwright:v1.59.1-noble npm i --no-audit --no-fund playwright@1.59.1
docker run --rm --ipc=host -u "$(id -u):$(id -g)" -e HOME=/tmp -v "$TMPDIR/pw:/work" \
  -v "$VESCONTE_ARTIFACTS/design-reference-board:/out" -w /work \
  mcr.microsoft.com/playwright:v1.59.1-noble node scripts/capture.mjs scripts/targets.json /out
~~~

The script checks `robots.txt`, dismisses a cookie banner (reject first), closes a pop-up with Escape or its close button, and records blocked pages without retrying. Never add stealth plugins, user-agent spoofing or anything that defeats a human check. Afterwards run `chmod -R go-w` on the folder. Drop or swap a product when its public pages stop loading, and record that here.
