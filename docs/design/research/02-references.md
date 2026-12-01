# 02 — Templates, pattern libraries and reference products

> Preserved on 2026-12-01 from the redesign orchestrator's temporary scratch directory. The text is as the researcher wrote it on 2026-11-30, except that local machine paths were replaced. It is research, not runtime truth: where it disagrees with [`design-system.md`](../design-system.md) or a dated entry in [`founder-verdicts.md`](../founder-verdicts.md), those win. Index and coverage: [README](README.md).
>
> What changed since it was written:
> - §3.1 proposed an `inline` surface with no constellation. The founder reversed that on 2026-12-01: `inline` keeps a compact constellation band, and an `overlay` surface was added (`design-system.md`, "States").
> - §3.2 budgets (title ≤7 words, totals per surface) were not adopted as written; the approved PromptPanel budgets are in `design-system.md`, "Copy".
> - §2.3 recommends Mobbin or Refero. The founder asked for that to be justified, and the paid libraries were not bought: see [reference-libraries-decision.md](reference-libraries-decision.md). The free [reference board](../reference-board.md) replaced them.

Track: templates, pattern libraries and reference products. Research only. No repository was edited.
Date: 2026-11-30. Researcher: Claude (research sub-agent of the redesign orchestrator).

What I read:
- **In full:** the brief; `components/ui/PromptPanel.tsx`, the part of `PromptPanel.module.css` that matters (status tokens, visual header, body), `docs/design/design-system.md`, `components/ui/EmptyState.tsx` (main), `components/stocks/research/BeingBuilt.tsx`, and the two PromptPanel uses on main (`WatchlistButton.tsx`, `atlas/RelationshipOrbit.tsx`). On branch `codex/redesign-states-c43deac0`: `UnpublishedPage.tsx`, `EmptyState.tsx`, `RouteErrorFallback.tsx`, and the added copy in markets, signals, ticker, lifecycle and research-unavailable. On branch `codex/redesign-personal-ba7278f4`: the added copy in dashboard, watchlist and saved research.
- **In part:** `docs/design/visual-references.md` (outline and grep only).
- **Primary web sources:** see the URLs inline below.

---

## 1. Summary

1. **Every mature design system uses the same state anatomy, and it is the one PromptPanel already has:** optional graphic, a short title, at most one or two sentences, one primary action and at most one secondary action (Atlassian, Carbon, Primer, Polaris, Apple). Our agents didn't need a new pattern. They needed rules for when and how to use this one.
2. **Systems that give numbers agree on these copy budgets.** Body: one or two sentences (Atlassian, Carbon), each under 14 words (Stripe). Title: two lines at most (Apple). Action labels: one or two words (Carbon, Atlassian, Apple). The body never repeats the title (Atlassian, Carbon, Primer). Vesconte's rejected states run 24 to 93 words. The rewrites below bring them to 9 to 19.
3. **The surface follows the trigger, not the mood.** Use a dialog only when the user just did something, such as pressing a locked tie or the star (Apple: "Use alerts sparingly", "Avoid showing an alert when your app starts"; NN/g: modals only for severe errors). Use a page-level state when the whole route has nothing. When one block fails, an inline state replaces just that block (Carbon: "should replace the element that would ordinarily show").
4. **Copy must not explain the company to the reader.** GOV.UK bans jargon and "We are experiencing technical difficulties". Apple says "avoid 'we'". Carbon says don't use technical jargon. Phrases like "Rebuilt on the scorecard readings", "bolted onto the old screener" and "numbers we do not stand behind" fail all three. They belong in Linear, not on the page.
5. **Render order is a rule, not a choice:** loading, then error, then empty, then content (Stripe). Never show "No records" while still loading (NN/g). Data hidden by a filter is not the first-use empty state, so it gets no create action (Stripe).
6. **Finance reference products put scores on screen as glyphs plus a value, and keep the methodology one click away.** Simply Wall St scores 5 dimensions, each the sum of 6 pass/fail checks (0–6). Seeking Alpha shows 5 factor grades from A+ to F. Morningstar shows stars, a moat label and a fair value. None of them puts a paragraph next to the score. Vesconte's 5-dimension scorecard should do the same.
7. **For agents, the reference galleries worth paying for are Refero or Mobbin, through their official MCP servers.** They hold real shipped screens and flows, searchable by state. Both servers' rules say not to copy designs, branding or text. Godly, Land-book and regards.design hold marketing pages, which are the wrong genre for app screens. shadcn blocks, Catalyst and Vercel templates are code starters that would pull us away from our own identity.
8. **Review states as a set, from screenshots.** Inventory every state in a diff. Any new state component fails the review. Count words against the budget. Then have a critic read only the screenshot and answer "what happened, what can I do" in five seconds.

---

## 2. Findings with sources

### 2.1 State patterns in design systems: what they agree on

| System | Anatomy | Numbers they commit to | Rules that matter for us |
| --- | --- | --- | --- |
| **Atlassian, Empty state** ([usage](https://atlassian.design/components/empty-state/usage), [writing](https://atlassian.design/foundations/content/designing-messages/empty-state)) | Illustration (opt.), header (required), description (opt.), buttons (opt.), centred | "Keep messages one to two sentences long." CTA: one or two words, an imperative verb. Width 464 px wide, 304 px narrow | "Avoid repeating content from the title." Title in sentence case, no punctuation unless it is a question. "Repeated messages should be more concise." Don't use too many CTAs. Don't use negative imagery |
| **Atlassian, Flag / Section message** ([flag](https://atlassian.design/components/flag/usage), [section](https://atlassian.design/components/section-message/usage)) | Icon, title, message, at most 2 actions | Flag text over 5 lines scrolls, at most 2 actions | Use a banner for loss of function, an inline message when action is needed, a modal only for critical immediate action. "Avoid blame." Avoid "Learn more"; name the destination instead. Don't leave dead ends |
| **IBM Carbon, Empty states** ([pattern](https://carbondesignsystem.com/patterns/empty-states-pattern/)) | Image (opt.), title, body, primary action, secondary link | "Keep words to a minimum" | Three types: no data, user action, error. "Should replace the element that would ordinarily show." Write the title "as a positive statement" where possible. "Don't joke" in errors. No dead ends |
| **IBM Carbon, Notifications** ([pattern](https://carbondesignsystem.com/patterns/notification-pattern/), [usage](https://carbondesignsystem.com/components/notification/usage/)) | Icon, title, body, close, action | Inline: "under two lines". Toast: "should not exceed three lines", auto-dismisses after 5 s. Action: "two words or less". Body: "one or two short sentences" | Title has no ending period. Don't repeat the title. In an error, the user action is "mandatory". Use a modal only for critical, blocking messages. Only one action per actionable notification |
| **GitHub Primer, Blankslate + Empty states** ([blankslate](https://primer.style/product/components/blankslate/), [pattern](https://primer.style/product/ui-patterns/empty-states/)) | Graphic, primary text, secondary text, primary action, secondary action | n/a | "One primary action." Secondary text "brief and non-redundant". Error graphic: no playful art, default to the alert icon. Errors are "unlikely to ever have a secondary action". Avoid "There was a problem" |
| **GitHub Primer, Banner** ([banner](https://primer.style/product/components/banner/)) | Icon, title, description, dismiss, ≤2 actions | At most 2 actions | "Use banners sparingly." Never more than one banner on a page. It has an **Upsell** variant for plan-gated features |
| **Shopify Polaris, Empty state** ([polaris.shopify.com](https://polaris.shopify.com/components/layout-and-structure/empty-state), [shopify.dev](https://shopify.dev/docs/api/app-home/latest/patterns/compositions/empty-state.md)) | Graphic, heading, paragraph, primary action | ≤2 actions (current); legacy: one primary | Action-oriented heading: "Create orders and send invoices", not "Orders and invoices". Body rules not confirmed (see §4) |
| **Stripe Apps, Empty state** ([pattern](https://docs.stripe.com/stripe-apps/patterns/empty-state)) | Title, description, action | **"Keep sentences under 14 words."** | Title: "State what's missing", e.g. "No successful payments." Action matches the title: "No customers" pairs with "Add customer", not "Get started". No create CTA when filters hide existing items. **Render order: loading, error, empty, content** |
| **Apple HIG, Alerts + Writing** ([alerts](https://developer.apple.com/design/human-interface-guidelines/alerts.md), [writing](https://developer.apple.com/design/human-interface-guidelines/writing.md)) | Title, optional informative text, ≤3 buttons | Title two lines or fewer. Buttons one or two words | "Include informative text only if it adds value." "Use alerts sparingly." "Avoid showing an alert when your app starts." Not for non-actionable information. "If you can use fewer words, do so." Avoid "oops" and "we" (prefer "Unable to load content"). Empty states: "provide clear next steps", and they are "usually temporary, so don't show crucial information" there |
| **GOV.UK** ([404](https://design-system.service.gov.uk/patterns/page-not-found-pages/), [problem](https://design-system.service.gov.uk/patterns/problem-with-the-service-pages/), [error summary](https://design-system.service.gov.uk/components/error-summary/)) | H1 + one or two plain paragraphs | n/a | **One page for all unexpected errors.** Body: "Try again later." Say what happened to saved answers. No "404/500", no "oops", no red text, no "We are experiencing technical difficulties" |
| **NN/g** ([empty states](https://www.nngroup.com/articles/empty-state-interface-design/), [errors](https://www.nngroup.com/articles/error-message-guidelines/), [indicators/notifications](https://www.nngroup.com/articles/indicators-validations-notifications/)) | n/a | n/a | Empty state = status + learning cue + direct pathway, e.g. "Star your favorites to list them here". Don't show "No records" while loading. Modals "reserved for severe errors". Toasts are "a bad way to implement an error message". Avoid humour and blame |
| **Material 3** | not read (pages are client-rendered) | Snackbar: up to 2 lines, per the [Compose reference](https://developer.android.com/reference/kotlin/androidx/compose/material3/Snackbar.composable) citing the M3 spec | Dialogs "block app usage until the user takes a dialog action". Writing guidance not obtained |

**What this means for Vesconte:**
- PromptPanel's structure (status label, title, description, actions, optional note) is the industry anatomy.
- Two parts are outliers.
  - The numbered `points` list. No system above puts a list in an empty or error state. Primer's Upsell banner and plan prompts are the closest relatives, so points belong only in `invite` and `locked`.
  - The 132 px constellation header. Atlassian and Primer allow illustration only at first use or page level, and Primer forbids playful graphics on errors. Our header stays at dialog and page level and is dropped inline.

### 2.2 Reference finance and data products

Caveat: most finance products refused automated reads. Seeking Alpha and Morningstar returned 403, Fiscal.ai 429, Robinhood Legend 404, and Fey is closed to sign-ups (acquired by Wealthsimple). The points below come from public help and methodology pages. Points marked **[familiarity]** come from my prior knowledge of these products and were not re-verified in this session.

| Product | What to learn (navigation, density, states) | Source |
| --- | --- | --- |
| **Koyfin** | Command bar on `/`: type the ticker, then a function, e.g. "AAPL then G" for the chart. Customisable left sidebar; watchlists also live in a right sidebar. Watchlists have Add Ticker, paste-to-import, a column picker, groups and summary rows (avg, max, min, percentiles). Right-click a row to load it into another view. Watchlist features are plan-gated; free-plan limits are enforced by asking the user to delete extras. **[familiarity]** Dense grey tables, almost no prose on app screens, lock icon on gated menu items. | [command bar](https://www.koyfin.com/help/command-bar-search/), [watchlists](https://www.koyfin.com/help/mywatchlists/), [v3.1 notes](https://www.koyfin.com/help/release-notes/release-v3-1/) |
| **Simply Wall St** | The Snowflake: **5 criteria × 6 pass/fail checks = 0–6 per axis.** The shape grows with the score. The help centre carries the explanation; the score itself carries only labels. The portfolio snowflake gets one line: "Your portfolio's profile and health at a glance." The watchlist CTA is "Start your watchlist." **[familiarity]** Each check is a ✓/✗ row with one short sentence; the long reasoning sits behind expanders. | [How the Snowflake works](https://support.simplywall.st/hc/en-us/articles/360001740916), [home](https://simplywall.st/) |
| **Seeking Alpha Quant** | 5 factor grades (Value, Growth, Profitability, Momentum, EPS Revisions), each **A+ to F**, built from 100+ metrics against the sector, plus one overall rating (Strong Buy to Strong Sell). The rating is not an average. Premium-gated. **[familiarity]** Locked grades appear in place as a lock glyph in the grade cell, with one upgrade button for the whole card, not a paragraph per cell. | [Quant FAQ](https://seekingalpha.com/article/4263303-quant-ratings-factor-grades-faq), [help](https://help.seekingalpha.com/premium/quant-ratings-and-factor-grades-faq) |
| **Morningstar** | Star rating (price vs fair value and uncertainty), moat (none/narrow/wide) plus moat trend, fair value: three compact badges. Moat rationale and qualitative research sit inside Investor membership. | [stock analysis](https://www.morningstar.com/mm/investor/stock-analysis), [AU membership](https://www.morningstar.com.au/Membership) |
| **Stripe Dashboard** | Left sidebar (Home, Balances, Transactions, Customers, Product catalog), then Shortcuts (pinned and recent), then a "More" menu. `?` opens keyboard shortcuts. The home page is built from widgets the user adds. The empty-state rules are in §2.1. | [dashboard docs](https://docs.stripe.com/dashboard) |
| **Linear** | 2024 redesign aimed "to reduce visual noise" and raised hierarchy and density in navigation. Themes come from three variables (base, accent, contrast) instead of 98. Chrome blue was limited for "a more neutral and timeless appearance". Headers and filters were simplified. | [How we redesigned the Linear UI](https://linear.app/now/how-we-redesigned-the-linear-ui) |
| **TradingView, Public, Fiscal.ai** | Nothing about app screens was verifiable. Public's marketing places AI summaries "embedded directly on the asset's performance chart", which matches our rule that meaning sits next to the number. Fiscal.ai covers segments and KPIs for ~2,300 companies with 12+ years of annual history. | [public.com](https://public.com/), [Fiscal.ai API docs](https://docs.fiscal.ai/) |

**What these products teach Vesconte:**
- **A score shows a label and a value, nothing else.** Seeking Alpha uses a letter, Simply Wall St n/6, Morningstar stars. The "how it's scored" text lives behind one link or disclosure. Our watchlist subtitle ("each read on five research dimensions…") and the `panelText` / legend paragraphs on the personal branch break this rule.
- **Locks go in place, explanation goes on demand.** Put a lock glyph where the value would be, and open one `locked` PromptPanel dialog on click. Don't put an explanation paragraph per locked item. The Relationship Orbit's "10 more" sector pill opening a Dialog already follows this. The invite copy inside that dialog is too long; see rewrite R5.
- **Navigation is keyboard-first in serious tools** (Koyfin `/`, Stripe `?`). The design system already has a compact search in the header, so `/` to focus it is a cheap win to evaluate later. I'm recording it as an idea, not a proposal for this wave.

### 2.3 Template and reference galleries: what's worth giving agents

| Source | What it is | Finance / states coverage | Access for an agent | Verdict |
| --- | --- | --- | --- | --- |
| **Mobbin** ([site](https://mobbin.com), [MCP](https://mobbin.com/mcp.md)) | 600k+ real shipped screens, flows and web sections | Finance+ add-on (60+ banking, investing and crypto apps), Team/Enterprise only. Patterns include empty states and paywalls | **Official MCP** `https://api.mobbin.com/mcp` (OAuth; Pro/Team/Enterprise; 60 req/min). Tools: `search_screens`, `search_flows`, `search_sections`, collections | **Adopt, if the founder approves the spend.** Its own rule: "Do not copy protected designs, branding, text, or assets verbatim" |
| **Refero** ([MCP tools](https://doc.refero.design/mcp/tools.md), [getting started](https://doc.refero.design/mcp/getting-started)) | 125–150k real web and iOS screens, ~8k flows, plus "styles" | Web SaaS-heavy; filterable by query | **Official MCP** `https://api.refero.design/mcp`. Tools: `refero_search_screens`, `refero_get_similar_screens`, `refero_search_flows`, `refero_get_screen_image`, styles | **Adopt as the alternative to Mobbin** (web focus suits us). Rule: "Styles are reference ingredients, not templates to copy" |
| **SaaSFrame** ([site](https://saasframe.io)) | ~7.5k screens from 348 SaaS products, 564 flows | Has **Dashboard** and **Empty State** categories | Browse free; Pro for flows/Figma/MCP | Good free fallback for state studies |
| **Page Flows** ([site](https://pageflows.com)) | Recorded flows (onboarding, sign-up) of real apps | Finance category (Revolut, Monzo, Robinhood…) | Paid ($99/yr), library gated | Only for onboarding/sign-up flow studies |
| **regards.design** ([site](https://www.regards.design)) | 3k website sections (hero, nav, pricing, FAQ) | No app or state coverage | Free 10 searches/day; says it connects to agents | Marketing pages only. Skip for app work |
| **Godly** (now redirects to recent.design), **Land-book** (403) | Landing-page galleries | None | Godly redirects; Land-book refused | Skip. These feed the "slop website" look we are trying to leave |
| **shadcn blocks** ([blocks](https://ui.shadcn.com/blocks)) | Open-source React/Tailwind blocks (dashboard, sidebar, login) | Generic dashboard | Public | Structural reference only. Never paste: it brings its own tokens, radii and the generic SaaS look |
| **Catalyst / Tailwind Plus** ([catalyst](https://catalyst.tailwindui.com)) | Paid component kit and application UI | Generic | App UI behind login | Skip (paid, generic, conflicts with identity) |
| **Vercel templates** ([templates](https://vercel.com/templates)) | Starter repos | Dashboard and banking demos | Public | Skip for design reference |

**How agents should use a gallery** (borrowing Mobbin's and Refero's own rules):
1. Search a **state, not a look**, e.g. `"empty watchlist"`, `"locked premium metric"`, `"failed to load table"`, `"stock screener no results"`. Pull 3–5 screens from real finance or data products.
2. Write a three-line **reference note** per screen in the PR or `visual-references.md`:
   - product and URL;
   - the principle borrowed, e.g. "lock in place of the value; one upgrade button per card";
   - what is not borrowed (branding, copy, layout geometry).
3. Build only with our primitives (PromptPanel, BeingBuilt, Card, Button). If a reference seems to need a new component, stop and ask. Don't invent one.
4. Place a side-by-side screenshot (reference vs ours) in the review artifact. This is the critical-eye step that was missing.

---

## 3. Proposals for Vesconte

### 3.1 PromptPanel becomes the one state pattern

**Today:**
- PromptPanel lives only inside `Dialog`. It is used twice: the watchlist star (invite + error) and the orbit's locked ties (invite).
- Main also has a plain `EmptyState` (a centred Card) and `BeingBuilt` (a block placeholder whose data hasn't arrived).
- The states branch added a fourth and fifth pattern: a re-skinned `EmptyState` with a `building | unavailable` status, and `UnpublishedPage` with route rows and a pending row. This is exactly what the founder rejected.

**Proposal:** one family, three surfaces, the same four statuses. No fifth status.

| Surface | When (the trigger decides) | Visual | Heading level | Replaces |
| --- | --- | --- | --- | --- |
| `dialog` (exists) | The reader just did something that cannot complete: pressed the star while signed out, opened a locked tie, a save failed. **Never on page load** (Apple). | Constellation header 132 px, glyph, ticker | `h2` | — |
| `page` (new prop) | The whole route has nothing to show: route error, not-published route (`/markets`, `/signals`), signed-out or empty personal area, 404. | Same constellation header, panel centred in the page gutter, max-width ≈ 464 px (Atlassian's "wide"). `ticker` optional: if absent the header shows the section name in Plex Mono (`WATCHLIST`) or nothing. | `h1` | `UnpublishedPage`, `RouteErrorFallback`'s body, page-level `EmptyState` |
| `inline` (new prop) | One block or tab could not render; the rest of the page still works (Carbon: "replace the element"). | **No constellation.** One row: glyph + status label, then title, one line, one action, in a 1 px `--line` panel at the block's own size, so nothing jumps. | `h2`/`h3` | `ResearchUnavailable`, `LifecycleUnavailable`, in-tab `EmptyState` |

**Statuses** (unchanged, with one mapping decided):
- `invite`: an account unlocks it.
- `locked`: a paid plan unlocks it.
- `error`: something failed. Retry is the primary action; no secondary action except "Close" in a dialog (Primer).
- `empty`: nothing is wrong, there is nothing yet. **"Not published yet" is `empty` with the status label "Being built"**, because the hourglass already means "not yet".

`BeingBuilt` stays as the block-sized placeholder inside a page whose other blocks have data. It is the inline form of `empty`/"Being built", so these two are the only placeholders for absent data.

**Delete** after migration: `EmptyState` (main and branch version), `UnpublishedPage`, `AvailableRoutes`. Add a test that fails if any new file under `components/` exports a component whose name matches `/(Empty|Error|Unavailable|Unpublished|Locked)(State|Page|Panel)/` and that isn't PromptPanel or BeingBuilt.

### 3.2 Copy budgets (checkable)

Put all state copy in one catalog, e.g. `lib/state-copy.ts`, keyed by state id. A unit test enforces these budgets. Primer and Polaris keep their copy centrally for the same reason: it makes review and consistency possible.

| Slot | Budget | Rule (source) |
| --- | --- | --- |
| `statusLabel` | 1–3 words | Says the category: "Free account", "Pro feature", "Error", "Being built" |
| `title` | **≤ 7 words, ≤ 44 characters, one line at 464 px** | States the outcome or what's missing, in the reader's words. Sentence case, **no final period** (Carbon, Atlassian). Never "Error" or "Something went wrong" alone (Apple, Primer) |
| `description` | **1 sentence, ≤ 14 words** (Stripe); optional | Gives the reason **or** the next step, never both if that breaks the budget. Never repeats the title (Atlassian, Carbon). Leave it out if it adds nothing (Apple) |
| `points` | `invite`/`locked` only; ≤ 3 points, ≤ 8 words each | What the account or plan gives, as nouns. Never in `error`/`empty` |
| `actions` | 1 primary + ≤ 1 secondary; each label 1–3 words, verb first | The label matches the title: "No companies saved yet" → "Find a company" (Stripe). Name the destination; no "Learn more" (Atlassian, Carbon). `error`: "Try again" + (dialog only) "Close" |
| `note` | ≤ 5 words; `invite`/`locked` only | "No card, no trial." |
| Error reference | Plex Mono, "Ref " + digest | Small print, never in a sentence |
| **Total visible words** | **inline ≤ 15 · page ≤ 22 · dialog ≤ 40** (invite/locked with points) | Counted over all slots except the ticker |

**Banned in state copy** (the test greps for these; extend the list as the founder rejects more):
- Internal names: `scorecard reading`, `rebuilt`, `rebuilding`, `bolted`, `pipeline`, `backend`, `data-ops`, `projection`, `publish`/`published` (except the status label "Being built"), `stand behind`, `holds up`.
- Self-justification: `rather than`, `instead of`, `so this page shows`, `in case`, `the rest of the site still works`.
- Apology and filler: `oops`, `uh-oh`, `sorry`, `unfortunately`, `please`, `just now`, `we ` (Apple: avoid "we").
- Jargon: `404`, `500`, `error code`, `null`, `N/A`.
- Promises: dates, "soon", "coming".

**Page chrome rule** (same research): app pages (watchlist, saved research, rankings) get **no explanatory subtitle** under the H1, only a count or stamp ("12 companies", "Latest 50"). Koyfin, Stripe and Linear app screens don't explain themselves, and Apple says empty-state information is temporary. Move the method text behind a "How it's scored" link.

**Render order** (Stripe, NN/g):
- Loading uses skeletons at the content's size; never an empty or error state.
- Then error, then empty, then content.
- Filtered-to-zero is a "no matches" `empty` with "Clear filters" as its action, never "Add…".

### 3.3 Five before → after rewrites (plus three short ones)

Word counts include every visible string in the state: status label, title, body, rows and buttons.

**R1. `/signals`** (states branch, `UnpublishedPage`). Surface: `page`, status `empty`.
- **Before (35 words, plus 2 route rows and a pending row with bodies):**
  > Signals are being rebuilt.
  > Signal monitoring is moving onto the scorecard readings rather than being bolted onto the old screener. Until it is worth reading, this page shows no numbers we do not stand behind.
- **After (14 words):**
  > `Being built` · **Signals aren't published yet**
  > Each company's ranking is live now.
  > [Open rankings]
- **Why:** removes internal wording ("scorecard readings", "bolted", "old screener") and self-justification ("we do not stand behind"). One action (Primer). The route list goes; the action is the way out (Carbon: no dead end). I left out the correlation-network link, because the redesign memory records `/markets/network` as out.

**R2. `/markets`** (states branch). Surface: `page`, status `empty`.
- **Before (35 words, plus 58 words of route rows):**
  > Directional signals are not published yet.
  > A bullish, bearish or neutral reading for each company is being rebuilt on the scorecard readings. Until it holds up, we publish none. What we measure today is below.
  > *Read today:* Rankings — The tracked universe ranked three ways… · Event calendar — Earnings, dividends… · Correlation network — … · Directional signals *Being built* — …
- **After (18 words):**
  > `Being built` · **Market direction isn't published yet**
  > Rankings and the event calendar are live.
  > [Open rankings] [Event calendar]
- **Note:** R1 and R2 are the same message on two routes. The product decision (redirect one to the other) belongs to the founder; the design rule is that both use the same catalog entry.

**R3. Ticker did not load** (states branch, `stocks/[ticker]/page.tsx`). Surface: `page` (the whole ticker failed), status `error`.
- **Before (30 words):**
  > `Not loaded` · **AAPL did not load**
  > Its price and figures did not arrive, so this page shows nothing rather than an incomplete company. Try again in a moment.
  > [Try again]
- **After (11 words):**
  > `Error` · **AAPL didn't load**
  > Prices and figures didn't arrive.
  > [Try again]
- **Why:** the "rather than an incomplete company" justification goes. "Try again in a moment" duplicates the button (Apple: don't explain the buttons). The same entry with `{ticker}` serves `ResearchUnavailable` ("AAPL research didn't load") as `inline`.

**R4. Route error fallback** (states branch, `RouteErrorFallback` + `app/(app)/error.tsx`). Surface: `page`, status `error`. One page for all unexpected errors, as GOV.UK prescribes.
- **Before (30 words):**
  > `Not loaded` · **This page did not finish loading**
  > Something failed while its data was being prepared. Try again; the rest of the site still works.
  > [Try again] Open the rankings · Reference 1a2b3c
- **After (9 words, plus the reference):**
  > `Error` · **This page didn't load**
  > [Try again] [Open rankings]
  > `Ref 1a2b3c`
- **Why:** no description, because none adds value (Apple). "Something failed while its data was being prepared" is the vague "There was a problem" that Primer bans. "The rest of the site still works" is reassurance nobody asked for. The second action names its destination (Atlassian).

**R5. Watchlist empty** (personal branch, `dashboard/watchlist/page.tsx`). Surface: `page`, status `empty`.
- **Before (41 words, with the masthead subtitle):**
  > **Watchlist** — The companies you saved, each read on five research dimensions. Open one for its full research.
  > **Your watchlist is empty**
  > Find a company, open its page and press the star beside its name. It will appear here with its scores.
- **After (15 words, excluding the H1 "Watchlist"):**
  > **Watchlist** *(no subtitle)*
  > `Watchlist` · **No companies saved yet**
  > Press ☆ on any company page to save it.
  > [Find a company]
- **Why:** this is NN/g's pattern (status + learning cue + pathway, cf. "Star your favorites to list them here"). Stripe's title form, "No …", and the action matches the title. The star glyph is shown, not described.

**Three short ones, same rules:**

| State | Before | After |
| --- | --- | --- |
| Listing status unavailable, `inline` `error` (33 → 14 words) | "AAPL's listing status did not load. Without it we do not show this company's prices or research, in case they are out of date. Try again in a moment." | **AAPL's listing status didn't load** / Prices stay hidden until it does. / [Try again] |
| Watchlist didn't load, `page` `error` (24 → 12 words) | "Your watchlist didn't load. The companies you saved are kept; the list couldn't be read just now. Try again in a moment." | **Your watchlist didn't load** / Your saved companies are safe. / [Try again]. GOV.UK: say what happened to saved data. |
| Saved research signed out, `page` `invite` (26 → 19 words) | "Sign in to see your saved research. Questions you ask on a company's AI Research tab are saved to your account. Only you can see them." | `Free account` · **Sign in to see saved research** / Your questions and answers, private to you. / [Sign in] [Create account] |

The orbit invite on main has the same problem and gets the same treatment, `dialog` `invite` (≈ 40 → ≈ 22 words):
- **Before:** "{SYM} has 13 ties above the market average this week. Without an account you see the 3 strongest. A free account gives you:" plus 2–3 points.
- **After:** **See all 13 of {SYM}'s ties** / *(points ≤ 3 × ≤ 8 words)* / [Create account] [Sign in] / No card, no trial.

### 3.4 Skills and knowledge to give the agents (this track's share)

- **Write a team skill, `vesconte-states`** (in the finance-adaptive-agents catalog, per the founder's rule that skills go there; the catalog contribution needs the founder's OK). It should hold:
  - the surface decision table (§3.1);
  - the budgets and banned list (§3.2);
  - the render order;
  - the eight rewrites above as worked examples;
  - an explicit instruction: *"Find the PromptPanel or BeingBuilt use that fits. If none fits, stop and ask; never create a state component."*

  It is short enough to load on every UI task.
- **Use the `design:ux-copy` skill** already available in this environment for any state or CTA copy. Run it **after** the budgets, not instead of them, because it has no Vesconte-specific banned list.
- **`frontend-design`:** keep it, but under the design system. Its push for a "distinctive aesthetic" is plausibly what produced `UnpublishedPage`. Add a line to our skill: distinctiveness comes from `design-system.md`, never from new components.
- **Reference access:** request one **pipeline (non-personal) account** on Mobbin Pro or Refero for the agents' MCP, subject to the founder approving spend and account ownership (memory: pipeline accounts only). Until then, SaaSFrame (free browse) and the design-system pages above are enough for state work.

### 3.5 Review loop for any PR that touches states

1. **Inventory:** list every state the diff touches or adds:

   ```
   rg "PromptPanel|BeingBuilt|EmptyState|RouteErrorFallback|Unavailable|Unpublished" --files-with-matches
   ```

   Any new state component, or any state not built from the catalog, means **fail**.
2. **Budget test:** the copy-catalog test passes (word budgets and banned list).
3. **Screenshots:** one per state × light/dark × 375 px/1280 px, in a single contact sheet. Include loading, error, empty and content for each touched route, in render order.
4. **Five-second read:** a separate critic agent sees only the contact sheet, never the code or PR text. For each frame it writes (a) what happened and (b) what I can do. If either answer is wrong or takes more than one sentence, fail.
5. **Reference comparison:** for each new or changed state, place one screen from Mobbin, Refero or SaaSFrame showing the same state in a real product next to ours, with the three-line reference note (§2.3). The critic says which reads faster and why.
6. **The founder sees the contact sheet before the PR is ready.** This follows the 30/11 "visual review first" decision.

---

## 4. What I could not verify

- **Material 3** (dialogs, snackbar, content style guide) and the **Apple HIG** HTML pages are client-rendered, so the fetch returned titles only. Apple was recovered through the `.md` versions. For M3 I have only the 2-line snackbar limit, via the Compose reference.
- **Polaris:** body and subtitle length rules weren't obtained. The old polaris-react URLs redirect to shopify.dev, and the search snippets disagree between versions on 1 vs 2 actions.
- **Finance products:** Seeking Alpha (403), Morningstar (403), Fiscal.ai (429), Robinhood Legend (404), the Simply Wall St help centre (403 on direct fetch; content came via search) and the TradingView chart workspace weren't readable. Fey is closed. Everything marked **[familiarity]** is my prior knowledge, not re-checked here. A browser session (preview tools) or a Mobbin/Refero search would verify the locked-cell and empty-watchlist treatments.
- **Galleries:**
  - Refero's homepage, pricing and its companion skill: `refero_skill/SKILL.md` returned 404, so its research steps aren't quoted.
  - Land-book returned 403. Godly redirects to recent.design, which I didn't follow.
  - I didn't fetch Mobbin's pricing, the Finance+ add-on price, or any gallery's full terms of service. Licence questions beyond each MCP's "don't copy verbatim" rule are open.
- **Atlassian:** the original empty-state writing URL returned 404; the guidance came from its current designing-messages page.
- **The word budgets in §3.2 are my synthesis.** Stripe's 14 words, Atlassian's 1–2 sentences and Carbon's 2 lines are sourced. Title ≤ 7 words / 44 characters and the per-surface totals are chosen to fit those rules at a 464 px panel. Treat them as a starting policy to tune against the founder's screenshot review.
