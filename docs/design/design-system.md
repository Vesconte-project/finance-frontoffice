# Vesconte visual identity

`app/globals.css` is the runtime source of truth for color and font roles. Components and CSS modules own spacing, geometry, responsive behavior, and data presentation. Files under `design/` are historical explorations.

## Color roles

| Role | Light | Dark | Use |
| --- | --- | --- | --- |
| `--bg` | `#F2F3F5` | `#0F1620` | Page and footer background; a neutral grey so white panels separate from it |
| `--surface` | `#FFFFFF` | `#172130` | Solid panels, cards, menus, inputs |
| `--line` | `#D3D8DF` | `#2A3444` | Borders and dividers |
| `--text` | `#0B1220` | `#ECE6DA` | Primary text and wordmark |
| `--text-muted` | `#566173` | `#A9B0BB` | Cool text base and low emphasis metadata; derived roles adjust reading hierarchy |
| `--accent` | `#2557D6` | `#C99A48` | Focus, selection, active indicator, small ETF nodes in the homepage network |
| `--up` | `#0F7B55` | `#6FAF86` | Positive data and chart marks |
| `--down` | `#C2362B` | `#D07565` | Negative data and chart marks |
| `--btn-primary-bg` / `--btn-primary-fg` | Blue / white | Paper / ink | Primary actions |

Light mode is the neutral-paper direction the founder chose on 2026-10-07: white panels on a neutral grey page, near-black ink, and one blue accent. Dark mode keeps its palette; both themes share the same surface relationship (`--surface` panels lifted from `--bg`, `--surface-soft` bands between them). The light theme is declared on `:root`; the dark theme follows the system preference unless the existing `html[data-theme]` or `.dark` / `.light` override applies. Legacy variables in `globals.css` are compatibility aliases to these roles. New components should consume the semantic roles directly and should not introduce literal colors. `--up-ink` is derived from `--up` and `--text` so small positive data labels reach normal-text contrast on the light background.

### Reading layers

The base palette above remains the only set of literal colours. `globals.css` derives `--surface-soft`, `--surface-raised`, `--line-soft`, `--line-strong`, `--text-body`, and `--text-small` from those roles. In dark mode, headlines and decisive values keep the warm `--text`; ordinary reading uses the cooler `--text-body`; small labels use the brighter `--text-small`. Size and temperature establish hierarchy without spending ocre on decoration. All three text roles maintain normal-text contrast on the page and surface.

`Card` exposes `tone="default" | "featured" | "quiet"` for panels with different jobs. Default is the normal content surface, featured is a quiet near-canvas surface, and quiet is transparent for supporting explanation. Use `.data-section` for editorial analytical chapters, `.reading-copy` for prose, and `.data-table` for financial tables; page CSS modules continue to own geometry and responsive layout. Search results share the same surface roles and use one accent edge only for the keyboard-selected row. These are semantic roles, not page-specific palettes.

## Type and logo

`app/layout.tsx` loads the vendored official IBM Plex Sans and IBM Plex Mono files through `next/font/local`, each at 400 and 500. `--font-display` resolves to Plex Sans: page and section headings, FAQ questions, the company name at the top of a company page, and the wordmark use it with slightly tight tracking (`-0.01em`). Interface copy and controls use Plex Sans. Tickers, prices, scores, and dates use Plex Mono. Numbers use tabular figures.

No serif face is loaded. `--font-display` is Plex Sans everywhere, including the PromptPanel title and the Fundamentals card figures; a `serif` fallback in a stylesheet is never reached. Two stylesheets still name `'Source Serif 4'` directly (`components/atlas/AtlasExplorer.module.css` `.panelTitle`, `components/atlas/AtlasHelp.module.css` `.help h2`); because the face is not loaded, those headings render in the Georgia fallback. That is a known divergence to remove, not a second heading face.

The only logo is “VESCONTE” in Plex Sans 500 uppercase, about 15 px, with `0.2em` letter spacing and `--text`. There is no separate symbol. Do not add the old initials or footer slash mark.

## Components

Panels are solid `--surface` with a 1 px `--line` border. Buttons and cards use about 6 px radius; search uses about 8 px. Primary actions use the primary button roles. Secondary actions have a `--text` outline and transparent background. Search uses `--surface`, a `--text` outline, and `--accent` focus. Icons use approximately 1.5 px strokes. Avoid translucent panels, gradients, glow, blur, soft shadows, and pill shaped controls, except where a scoped exception below says otherwise (header menu backdrop, locked overlay preview).

**Segmented selectors.** Use the shared `SegmentedControl` for a single choice among adjacent options. Its selection bubble slides to the chosen option on click, tap or keyboard selection. During horizontal drag, it follows the pointer and commits the nearest option on release. The track and selection fill are solid and support forced colors. Reduced motion places the bubble immediately. Touch targets are at least 44px.

**Adaptive layout.** Components respond to the space they are given, not to device classes. Prefer intrinsic layout (flex wrapping with an explicit priority order, `wrap-reverse`, fluid `clamp()` values) and container queries in `rem` over viewport breakpoints, and use `pointer`/`hover` media features — not widths — for input-dependent sizing. The ticker hero (`StockTickerIdentity`) and its chart footer are the reference implementation, verified by the width sweep in `e2e/ticker-hero-layout.spec.ts`. The working method is in `docs/qa/adaptive-layout-qa.md`.

The homepage network distributes ETF nodes around the field in `--accent`. Other nodes and links use `--network-node` (slate in light, `--text` in dark). Each ETF is a light source: the accent travels outward along the links, strongest at the ETF and fading with the distance covered, so a link is a gradient rather than a flat colour and the light dies out after three or four links (founder choice H9, 2026-10-07). Nodes themselves are not tinted and there is no glow around them. ETF labels use the accent. No single ticker is the fixed center. The universe continues behind every ticker page (`TickerUniverse`): a faint network in the identity band, under the header, fading out before the content so it never competes with the text (founder choice B, 2026-10-07). Opening a focused node's full page hands the homepage's own network to the ticker page, and the camera turns the world until the orb lands on the identity node while the page rises over it. A search made from the homepage does the same with a node that carries no ticker label, picked at random among those on screen. A ticker reached any other way gets a universe built around it, at rest. Reduced motion skips the turn and the slow rotation. The compact scrolled header shows a search icon and expands the field on focus. Its result list keeps names, tickers, and tracking status; secondary source and exchange metadata stay in the full search panel.

Keep green and red in data displays. The accent (blue in light, ocre in dark) marks where the reader is: focus, selection, active navigation, and the selected network node. It should not cover large areas. Canvas and Three.js components resolve computed CSS tokens at the rendering boundary; they must not carry a second palette.
Absolute financial amounts use neutral ink marks in charts; signed changes may use the up/down roles. This prevents a large accent-coloured chart from implying that every number is a selection.

**Scoped exception — Financials flow and selected history.** The founder requested and approved the colour proposal in conversation on 2026-11-04. Available sales use the theme accent (blue in light, ocre in dark), positive result nodes use `--up`, and cost/tax nodes use a soft terracotta derived from `--down`. Flow bands are softer versions of their node colours. Terracotta identifies the cost category, not a worsening change; negative results use the full down colour and keep their explicit sign. Missing inputs stay neutral and dashed; zero remains an available value. Selection and focus use a separate accent outline. The selected Financials history uses the same measure colour, softened for other years, with negative bars retaining the down role. Labels and values retain readable text roles. This exception adds no literal palette, economic calculation, geometry or styling change to other research pages. Candidate visual and release review remain separate.

**Scoped exception — Fundamentals measure colours.** The founder asked on 2026-11-09 for the Fundamentals tab to carry identity and read at a glance. Each chapter has one measure colour, matching the Financials flow: Revenue uses the theme accent (sales), Operating margin and Cash use `--up`, Debt uses the soft terracotta the flow uses for costs, and Dividends mix accent and up (`components/stocks/fundamentals/measures.ts`). The latest year carries the colour in full; earlier years are the colour mixed into a mid grey (never into the page, which turns it muddy on the dark background). The chapter heading is written in the colour (large text, 3:1 in both themes) and each chart panel has a lit top edge of it, fading from the left: colour on marks and hairlines, never on areas. Background washes were tried and rejected by the founder (they read as haze); the page stays a clean canvas. Each chart sits in a solid panel spanning the chapter's main column, and chapters are separated by a hairline instead of alternating bands. Fundamentals bars use the `slim` drawing: narrower, with a rounded data end and a wider-than-tall frame.

**Scoped exception — header menu backdrop.** Approved by the founder on 2026-12-01 as an exception to the no-blur, no-gradient, no-translucency rule above, limited to `.site-header__backdrop`: the layer behind an open header menu (Today, account) or the compact search. The page we were on stays in view, blurred, as a transition; what is behind no longer matters. The dim is a top-to-bottom gradient, darkest by the header and lighter going down, and must be discreet: noticed only by someone looking for it, never striking or odd. Values (`app/globals.css`, tuned on the company and ranking pages): blur `6px`; light theme `--text` ink at 11% at the top, 2% at the bottom; dark theme `--bg` mixed 35% into black at 22% at the top, 5% at the bottom (tuned 2026-12-01 so dark reads as discreet as light; 46% → 14% cut the contrast of the page text by two thirds); the gradient eases (40% of the way down it has fallen 60% of the range). It fades in over `--motion-slow` (280 ms, `--motion-ease-soft`) and out over `--motion-normal` (180 ms); reduced motion shows and removes it at once. Escape or a press on it closes the menu without acting on the page, and the page keeps its scroll position. The page is scroll-locked only below `md`, where the panel covers most of it. The blur is dropped, keeping the dim, when `backdrop-filter` is unsupported, under `prefers-reduced-transparency` or forced colours, on a device reporting 2 GB of memory or 2 cores or less, and for the rest of the session after the second opening that drops most of its frames below 40 fps, judged on at least 8 frames (`components/header-menu/backdrop-cost.ts`); one slow opening alone is treated as a hiccup. A canvas that animates under the menu (the company and ranking universes) pauses while a menu is open and resumes when it closes, as it does in a hidden tab (`components/header-menu/menu-open-signal.ts`), so the blur is not recomputed every frame over a picture nobody is looking at; the correlation atlas draws only on interaction and needs no pause. The homepage constellation keeps animating until the homepage work adopts the same pause. In headless Chromium, which composites in software, the blur roughly doubled frame time on every page measured (company, ranking, atlas, homepage; e.g. mean 23 → 66 ms on a long company page), an upper bound that a real GPU does not reach; browser QA pins the blur with `data-header-backdrop='blur'` to capture it. Panels, menus and every other surface stay solid; this exception does not extend to them.

**Scoped exception — locked overlay preview.** Approved by the founder on 2026-12-01 as an exception to the no-blur, no-gradient, no-translucency rule above, limited to the picture under a PromptPanel `overlay` (`.preview` and `.previewPicture` in `components/ui/PromptPanel.module.css`), and for now to the locked rankings only. The made-up rows are blurred (`4px`), faded towards the bottom by a mask so they dissolve into the page, and drawn at `--locked-preview-opacity` and `--locked-preview-contrast` (`app/globals.css`): full strength and contrast 1.2 in light, so they do not read as haze, 85% and no added contrast in dark. Forced colours drop the picture. The panel over it stays solid, and no other panel, card or menu takes this treatment. What the picture may contain, and the leak tests that hold it, are in "States".

**Header menu destinations.** Every destination in a header menu (Today and account) is the same compact row: a static mark, its name, a line of at most four words on what it holds, and a chevron (`components/header-menu/HeaderMenuPanel.tsx`). There is no empty art box. The mark (`HeaderMenuGlyph`) is drawn in PromptPanel's constellation language: a few nodes and 1 px edges in `--text` tints, one node in `--accent`, inside a 40 px box (36 px on phones) with a `--line-soft` border; it never animates and never shows data. On desktop the intro card sits on the left across every row and the destinations pair beside it (an odd last one spans both columns); on tablets the intro takes the first row; on phones each destination is a full-width row.

A `LeadStat` names its figure above it at reading size (`label`) and finishes the sentence beside it (`context`), so the meaning is read with the number; the figure uses Plex Sans with proportional digits. Dates are there to answer a doubt, not to be read first: each chapter states them once, in a quiet `ChapterNote` at its foot. Cash and debt is a two-sided bar table, latest year on top: debt grows left of a centre line and cash right, with each amount written at its bar and net cash in its own column; the column heads name the marks, so there is no legend.

## States

`components/ui/PromptPanel.tsx` is the only way to show an invite, locked, error or empty state (founder decision, 2026-11-30). Do not build another empty, unavailable, unpublished or error component. If no surface fits, add a PromptPanel surface or variant that keeps the constellation and the status contract, and record it in this section in the same change (founder decision, 2026-12-01); never fall back to a plain card.

`BeingBuilt` (`components/stocks/research/BeingBuilt.tsx`) stays, with one use only (founder decision, 2026-11-30): the in-block placeholder for research data that has not arrived yet, in the block's final place on a research tab (as in Fundamentals). It is not a fifth status and never replaces PromptPanel: an invite, a locked feature, an error or an empty route or block is always a PromptPanel. Do not use it outside research blocks or extend it.

| Status | Means | Signature |
| --- | --- | --- |
| `invite` | An account unlocks it | Accent, star, connected field, one ring leaves the glyph |
| `locked` | A paid plan unlocks it | Accent, lock, quieter field, the lock settles |
| `error` | Something failed | `--down`, warning glyph, broken edges, one shake |
| `empty` | Nothing is wrong, there is nothing yet | Neutral grey, hourglass, unconnected nodes, the hourglass turns |

The surface follows the trigger, never the mood:

| Surface | Use it when | Shape | Heading |
| --- | --- | --- | --- |
| `dialog` | Only right after the reader did something that cannot complete (pressed the star signed out, a save failed). Never on page load. | Inside `Dialog`; constellation header with the ticker beside the glyph | `h2` |
| `page` | The whole route has nothing to show this reader | Panel alone, centred in the page gutter, 29rem wide at most; constellation header with the ticker, or the section name ("Watchlist"), or nothing beside the glyph | `h1` |
| `inline` | One block failed, is empty, or is gated without a picture of it; the rest of the page works | In place of that block, at its width, under a compact constellation band (64 px, the glyph at its centre). From 40rem of block width the words are centred in a 34rem reading column; narrower blocks stay left-aligned | `h3` |
| `overlay` | A block a plan or an account unlocks, whose shape the reader can be shown without its data (a ranking's rows); the rest of the page works | In the block's place, at its width and at least 26rem tall (40 px of padding, so the ranking's disclosure stays in the first viewport at 1440 × 900): a made-up picture of the block, blurred and dimmed and fading out towards the bottom, with the panel (constellation header, 27rem wide at most) centred over it | `h3` |

Choosing between `inline` and `overlay`: an error or an empty block is always `inline`, because there is nothing to picture. A gated block uses `overlay` when its shape is a list, a chart or a table that can be drawn convincingly from made-up values; otherwise `inline`. Every locked ranking (`picks.pro-only*`, `picks.locked-rows*`) is an `overlay`, and for now nothing else is (orchestrator decision, 2026-12-01).

**Founder-approved, 2026-12-01: no state is a plain card.** The founder rejected the locked ranking drawn as a plain inline card: the constellation is part of the states' identity, a surface PromptPanel lacks is added as a variant, and states should enrich the page rather than leave it blank. Two changes follow. `inline` keeps the constellation as a compact band instead of dropping it. `overlay` draws the locked block as a blurred, made-up picture under the panel (the scoped exception "locked overlay preview" above). The picture is static and fake, generated client-side from a fixed seed (`lib/ranking-preview.ts`, drawn by `components/picks/RankingPreview.tsx` once the browser has hydrated): Latin placeholder words, symbols with a middle dot that no exchange lists, random-looking numbers and always six rows, whatever the real count. The gated data is never requested for that reader and never sent to the browser to be hidden, so editing the JavaScript or removing the blur reveals nothing real (founder: no exploit by manipulating the JavaScript). The picture is `aria-hidden` and `inert`; the panel is the block's accessible content. Forced colours drop the picture. `e2e/picks-gate.spec.ts` reads the locked page's HTML, flight data and every response against canary rows the fixture backend holds, and `tests/locked-preview.test.ts` holds the signed-in free reader's data path.

One exception to the band: in the expanded chart, the events notice drops it at every width and stays one row, so the chart keeps its room (`components/stocks/ExpandedChart.module.css`).

A route that still works around its state keeps its frame: a ranking that is locked, failed or empty shows its header, tabs and method, with the state in the list's place, `overlay` when locked and `inline` when failed or empty (orchestrator decision, 2026-11-30; overlay, founder decision, 2026-12-01). No route is locked whole, so no state uses `page` with `locked`.

Anatomy, in order: the constellation (header or band) with the status glyph, status label, title, at most one sentence, actions, then the note or the error reference in small print. The title never repeats the status label, and the sentence never repeats either. A dialog closes with its ✕, so it never adds a second Close button. Numbered points are for `invite` and `locked` dialogs only. Reduced motion shows each finished picture without movement.

Status labels, one rule (orchestrator decision, 2026-11-30): "Being built" only for a whole feature that no reader has yet, a route or a tab (`/screener`, `/markets`, a company's Signals tab, sector picks). "Empty" (founder-approved, 2026-11-30) for data that is empty for this reader or this query (an empty watchlist, a ranking where no company qualified, a period with nothing to export). "No data" is not a label. A control that cannot work yet (an indicator not calculated, a range without intraday prices) is not a state at all: it stays visible, disabled, with its reason in its tooltip.

Render order: loading, then error, then empty, then content. Loading keeps the content's shape (skeletons); it never shows an empty or error state. A missing value is never shown as 0 (see "Missing values"). Filtered to nothing is an `empty` state whose action clears the filter.

Every word a state shows lives in `lib/state-copy.ts`, one entry per state, with placeholders (`{ticker}`, `{count}`, `{list}`) that `stateCopy()` fills or refuses. The caller adds behaviour (links, retry), never words. The watchlist star's dialogs (`components/WatchlistButton.tsx`) use the catalog's short versions: on 2026-11-30 the founder replaced their earlier copy, which had been kept verbatim, with these. `/qa/states` draws every status on every surface from the catalog for review (`?id=<entry>` draws one entry, `?sheet=1` every entry on one sheet); `/qa/route-error` throws while rendering so browser QA sees the real route error boundary. Both need `STATE_GALLERY=true` and never run on Vercel Production.

## Missing values

Founder decision, 2026-12-01 (FV-19): one value that a company or a source does not have is a dashed empty mark in that value's place, `components/ui/MissingValue.tsx`. It is the dashed language of `BeingBuilt` (`--line-strong` dashed border on `--surface-soft`, 3 px radius) at the size of one value, about the width of a two-digit figure, so a row or a strip does not move. It is never "—", a blank or 0, and it is never drawn on a scale.

- **The reason is always there**, in the reader's words, 1–3 words: "Not scored", "Not reported", "Not calculated", "Not known" (`lib/missing-value.ts`; a scorecard's own hint is added as the detail). It reaches every reader: in the accessible name ("Income: Not scored. Dividend history is not captured yet."), in a tip on hover and on keyboard focus, and on a tap for touch, which has no hover. The tip closes on Escape, on a press elsewhere or when focus leaves, and is nudged inside the screen at 320 px. The touch target is at least 24 px.
- **Two variants.** `mark` (default) where a short value sits (a score cell, a strip head, a weight): the mark alone, its reason in the tip. `label` where the space allows the reason as visible text (a table cell, a chart readout, an account fact): the dashed mark carries "Not reported". Inside a link or a hover card use `label`, which is not a button.
- **Not `BeingBuilt`.** `BeingBuilt` and its badge mean a feature or a research block that has not arrived; the mark means one value is missing. A measure the source does not carry for any row stays one sentence, not a column of marks (FV-06).
- **Zero is a value.** A count of 0 events is "0"; only a value that is absent gets the mark.
- **In code**, formatters return `null` for a missing value (`formatMoney`, `formatCompactMoney`, technical indicator rows, the atlas test rows), and the caller draws the mark. `tests/format-guard.test.ts` fails on any string or JSX text that is only a dash in `app/`, `components/` or `lib/`; dashes inside prose and ranges ("Nov 24 – 30") stay punctuation. `e2e/missing-value.spec.ts` holds hover, keyboard, tap, the accessible name and 320 px.

## Dates

Founder decision, 2026-12-01 (FV-20): month first everywhere, English month names, always in UTC, through `lib/format-date.ts` and nothing else.

| Form | Example | Function |
| --- | --- | --- |
| Full day | `Nov 28, 2026` | `formatFullDay` |
| Day in the current year, where the surface already omits the year | `Nov 28` (`Nov 28, 2025` outside it) | `formatDay`; `formatDayMonth` inside a group that names the year |
| With time, 24-hour, zone named | `Nov 28, 14:12 UTC` | `formatMoment`; `formatTime` for `14:12 UTC` inside a dated group; `formatClock` for `14:12` where the surface names the zone once (the alerts inbox: "Times in UTC") |
| Month | `Nov 2026` | `formatMonth` |
| Chart ticks, compact | `Nov`, `Nov '26`, `2026` | `formatMonthTick`, `formatMonthYearTick`, `formatYearTick` |

Weekdays (`Mon`, `Monday`) and ranges (`Nov 24 – 30, 2026`) come from the same module. Calendar days (`2026-11-28`) are read as UTC days, so they never move with the reader's time zone; instants are shown in UTC, so the server and the browser render the same text. A month and day with a two-digit year (`Nov 26`) is never a tick: it reads as a day. `tests/format-guard.test.ts` fails on `toLocaleDateString`, `toLocaleTimeString`, `Intl.DateTimeFormat` or a `toLocaleString` with date fields anywhere else. Reading dates in each reader's locale and language is a later initiative (playbook, "Future: locale-aware dates and languages"); it will change this module, not its callers.

## Copy

Budgets, approved by the founder on 2026-11-30 as starting values to tune after review:

- Page title: 4 words or fewer. No lede or intro paragraph under it by default. The budget is for titles we write: a heading that shows the reader's own words, such as a saved question, keeps them as written.
- Sentences: 20 words or fewer. Running prose: 40 words or fewer per screen.
- Buttons: 1–3 words, a verb that says what happens.
- PromptPanel: status label 1–2 words; title 2–6 words, no final punctuation; at most one sentence of 14 words or fewer; one verb button plus at most one secondary; note 5 words or fewer.

Never describe the page, the product's history, how it was built, or why data is missing. Banned on screen: internal terms (scorecard readings, platform, cron, fixtures, rebuilt, bolted, backend, pipeline, endpoint, dataset, canonical, ticket ids) and self-justification ("rather than", "stand behind", "we do not"). States never say sorry, please or oops, never use exclamation marks, never promise ("soon", "coming") and never talk about "we".

`tests/site-copy-lint.test.ts` enforces this over every `.tsx` file in `app/` and `components/`: the banned phrases, sentence and prose length, page titles, ledes, button labels, state wording outside the catalog, legacy state components (`EmptyState`, `RouteErrorFallback`, `ResearchUnavailable` and the like) and PromptPanel copy written in place. Pages that already broke a rule when the lint arrived are counted in `tests/fixtures/copy-lint-baseline.json`; a file may not get worse, and a fix lowers its count in the same change. The catalog itself has no baseline: every entry must fit the budgets exactly.

## Accessibility and implementation

Normal text must reach 4.5:1 contrast in both themes. `--text` and `--text-muted` do so on both `--bg` and `--surface`. The light blue accent reaches 4.5:1 on both `--bg` and `--surface`; the dark ocre is still reserved for non-text indicators or large labels. Preserve visible keyboard focus and reduced-motion behavior. `e2e/visual-identity.spec.ts` captures the homepage, company page, and footer in both themes and checks the core text and button contrast pairs.

Reuse `components/ui` primitives and existing navigation before adding new component styles. Add a new semantic role in `app/globals.css` only when the existing roles cannot express a real product meaning; keep geometry in the owning CSS module. Keep page structure and copy decisions separate from identity changes.
