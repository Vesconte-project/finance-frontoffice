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

Panels are solid `--surface` with a 1 px `--line` border. Buttons and cards use about 6 px radius; search uses about 8 px. Primary actions use the primary button roles. Secondary actions have a `--text` outline and transparent background. Search uses `--surface`, a `--text` outline, and `--accent` focus. Icons use approximately 1.5 px strokes. Avoid translucent panels, gradients, glow, blur, soft shadows, and pill shaped controls. Scoped exception (founder, 2026-12-01): the made-up picture under a PromptPanel `overlay` is blurred, dimmed and faded (see "States"); the panel over it stays solid.

**Segmented selectors.** Use the shared `SegmentedControl` for a single choice among adjacent options. Its selection bubble slides to the chosen option on click, tap or keyboard selection. During horizontal drag, it follows the pointer and commits the nearest option on release. The track and selection fill are solid and support forced colors. Reduced motion places the bubble immediately. Touch targets are at least 44px.

**Adaptive layout.** Components respond to the space they are given, not to device classes. Prefer intrinsic layout (flex wrapping with an explicit priority order, `wrap-reverse`, fluid `clamp()` values) and container queries in `rem` over viewport breakpoints, and use `pointer`/`hover` media features — not widths — for input-dependent sizing. The ticker hero (`StockTickerIdentity`) and its chart footer are the reference implementation, verified by the width sweep in `e2e/ticker-hero-layout.spec.ts`. The working method is in `docs/qa/adaptive-layout-qa.md`.

The homepage network distributes ETF nodes around the field in `--accent`. Other nodes and links use `--network-node` (slate in light, `--text` in dark). Each ETF is a light source: the accent travels outward along the links, strongest at the ETF and fading with the distance covered, so a link is a gradient rather than a flat colour and the light dies out after three or four links (founder choice H9, 2026-10-07). Nodes themselves are not tinted and there is no glow around them. ETF labels use the accent. No single ticker is the fixed center. The universe continues behind every ticker page (`TickerUniverse`): a faint network in the identity band, under the header, fading out before the content so it never competes with the text (founder choice B, 2026-10-07). Opening a focused node's full page hands the homepage's own network to the ticker page, and the camera turns the world until the orb lands on the identity node while the page rises over it. A search made from the homepage does the same with a node that carries no ticker label, picked at random among those on screen. A ticker reached any other way gets a universe built around it, at rest. Reduced motion skips the turn and the slow rotation. The compact scrolled header shows a search icon and expands the field on focus. Its result list keeps names, tickers, and tracking status; secondary source and exchange metadata stay in the full search panel.

Keep green and red in data displays. The accent (blue in light, ocre in dark) marks where the reader is: focus, selection, active navigation, and the selected network node. It should not cover large areas. Canvas and Three.js components resolve computed CSS tokens at the rendering boundary; they must not carry a second palette.
Absolute financial amounts use neutral ink marks in charts; signed changes may use the up/down roles. This prevents a large accent-coloured chart from implying that every number is a selection.

**Scoped exception — Financials flow and selected history.** The founder requested and approved the colour proposal in conversation on 2026-11-04. Available sales use the theme accent (blue in light, ocre in dark), positive result nodes use `--up`, and cost/tax nodes use a soft terracotta derived from `--down`. Flow bands are softer versions of their node colours. Terracotta identifies the cost category, not a worsening change; negative results use the full down colour and keep their explicit sign. Missing inputs stay neutral and dashed; zero remains an available value. Selection and focus use a separate accent outline. The selected Financials history uses the same measure colour, softened for other years, with negative bars retaining the down role. Labels and values retain readable text roles. This exception adds no literal palette, economic calculation, geometry or styling change to other research pages. Candidate visual and release review remain separate.

**Scoped exception — Fundamentals measure colours.** The founder asked on 2026-11-09 for the Fundamentals tab to carry identity and read at a glance. Each chapter has one measure colour, matching the Financials flow: Revenue uses the theme accent (sales), Operating margin and Cash use `--up`, Debt uses the soft terracotta the flow uses for costs, and Dividends mix accent and up (`components/stocks/fundamentals/measures.ts`). The latest year carries the colour in full; earlier years are the colour mixed into a mid grey (never into the page, which turns it muddy on the dark background). The chapter heading is written in the colour (large text, 3:1 in both themes) and each chart panel has a lit top edge of it, fading from the left: colour on marks and hairlines, never on areas. Background washes were tried and rejected by the founder (they read as haze); the page stays a clean canvas. Each chart sits in a solid panel spanning the chapter's main column, and chapters are separated by a hairline instead of alternating bands. Fundamentals bars use the `slim` drawing: narrower, with a rounded data end and a wider-than-tall frame.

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
| `overlay` | A block a plan or an account unlocks, whose shape the reader can be shown without its data (a ranking's rows); the rest of the page works | In the block's place, at its width and at least 30rem tall: a made-up picture of the block, blurred and dimmed and fading out towards the bottom, with the panel (constellation header, 27rem wide at most) centred over it | `h3` |

Choosing between `inline` and `overlay`: an error or an empty block is always `inline`, because there is nothing to picture. A gated block uses `overlay` when its shape is a list, a chart or a table that can be drawn convincingly from made-up values; otherwise `inline`. Every locked ranking (`picks.pro-only*`, `picks.locked-rows*`) is an `overlay`.

**Founder-approved, 2026-12-01: no state is a plain card.** The founder rejected the locked ranking drawn as a plain inline card: the constellation is part of the states' identity, a surface PromptPanel lacks is added as a variant, and states should enrich the page rather than leave it blank. Two changes follow. `inline` keeps the constellation as a compact band instead of dropping it. `overlay` draws the locked block as a blurred, made-up picture under the panel; the blur, the dimming and the fade are approved for this locked-content placeholder only and are not a panel style anywhere else. The picture is static and fake, generated client-side from a fixed seed (`lib/ranking-preview.ts`, drawn by `components/picks/RankingPreview.tsx` once the browser has hydrated): Latin placeholder words, symbols with a middle dot that no exchange lists, random-looking numbers and always six rows, whatever the real count. The gated data is never requested for that reader and never sent to the browser to be hidden, so editing the JavaScript or removing the blur reveals nothing real (founder: no exploit by manipulating the JavaScript). The picture is `aria-hidden` and `inert`; the panel is the block's accessible content. Forced colours drop the picture. `e2e/picks-gate.spec.ts` reads the locked page's HTML, flight data and every response against canary rows the fixture backend holds, and `tests/locked-preview.test.ts` holds the signed-in free reader's data path.

One exception to the band: in the expanded chart, the events notice on phones drops it and stays one row, so the chart keeps its room (`components/stocks/ExpandedChart.module.css`).

A route that still works around its state keeps its frame: a ranking that is locked, failed or empty shows its header, tabs and method, with the state in the list's place, `overlay` when locked and `inline` when failed or empty (orchestrator decision, 2026-11-30; overlay, founder decision, 2026-12-01). No route is locked whole, so no state uses `page` with `locked`.

Anatomy, in order: the constellation (header or band) with the status glyph, status label, title, at most one sentence, actions, then the note or the error reference in small print. The title never repeats the status label, and the sentence never repeats either. A dialog closes with its ✕, so it never adds a second Close button. Numbered points are for `invite` and `locked` dialogs only. Reduced motion shows each finished picture without movement.

Status labels, one rule (orchestrator decision, 2026-11-30): "Being built" only for a whole feature that no reader has yet, a route or a tab (`/screener`, `/markets`, a company's Signals tab, sector picks). "Empty" (founder-approved, 2026-11-30) for data that is empty for this reader or this query (an empty watchlist, a ranking where no company qualified, a period with nothing to export). "No data" is not a label. A control that cannot work yet (an indicator not calculated, a range without intraday prices) is not a state at all: it stays visible, disabled, with its reason in its tooltip.

Render order: loading, then error, then empty, then content. Loading keeps the content's shape (skeletons); it never shows an empty or error state. A missing value is never shown as 0. Filtered to nothing is an `empty` state whose action clears the filter.

Every word a state shows lives in `lib/state-copy.ts`, one entry per state, with placeholders (`{ticker}`, `{count}`, `{list}`) that `stateCopy()` fills or refuses. The caller adds behaviour (links, retry), never words. The watchlist star's dialogs (`components/WatchlistButton.tsx`) use the catalog's short versions: on 2026-11-30 the founder replaced their earlier copy, which had been kept verbatim, with these. `/qa/states` draws every status on every surface from the catalog for review (`?id=<entry>` draws one entry, `?sheet=1` every entry on one sheet); `/qa/route-error` throws while rendering so browser QA sees the real route error boundary. Both need `STATE_GALLERY=true` and never run on Vercel Production.

## Copy

Budgets, approved by the founder on 2026-11-30 as starting values to tune after review:

- Page title: 4 words or fewer. No lede or intro paragraph under it by default.
- Sentences: 20 words or fewer. Running prose: 40 words or fewer per screen.
- Buttons: 1–3 words, a verb that says what happens.
- PromptPanel: status label 1–2 words; title 2–6 words, no final punctuation; at most one sentence of 14 words or fewer; one verb button plus at most one secondary; note 5 words or fewer.

Never describe the page, the product's history, how it was built, or why data is missing. Banned on screen: internal terms (scorecard readings, platform, cron, fixtures, rebuilt, bolted, backend, pipeline, endpoint, dataset, canonical, ticket ids) and self-justification ("rather than", "stand behind", "we do not"). States never say sorry, please or oops, never use exclamation marks, never promise ("soon", "coming") and never talk about "we".

`tests/site-copy-lint.test.ts` enforces this over every `.tsx` file in `app/` and `components/`: the banned phrases, sentence and prose length, page titles, ledes, button labels, state wording outside the catalog, legacy state components (`EmptyState`, `RouteErrorFallback`, `ResearchUnavailable` and the like) and PromptPanel copy written in place. Pages that already broke a rule when the lint arrived are counted in `tests/fixtures/copy-lint-baseline.json`; a file may not get worse, and a fix lowers its count in the same change. The catalog itself has no baseline: every entry must fit the budgets exactly.

## Accessibility and implementation

Normal text must reach 4.5:1 contrast in both themes. `--text` and `--text-muted` do so on both `--bg` and `--surface`. The light blue accent reaches 4.5:1 on both `--bg` and `--surface`; the dark ocre is still reserved for non-text indicators or large labels. Preserve visible keyboard focus and reduced-motion behavior. `e2e/visual-identity.spec.ts` captures the homepage, company page, and footer in both themes and checks the core text and button contrast pairs.

Reuse `components/ui` primitives and existing navigation before adding new component styles. Add a new semantic role in `app/globals.css` only when the existing roles cannot express a real product meaning; keep geometry in the owning CSS module. Keep page structure and copy decisions separate from identity changes.
