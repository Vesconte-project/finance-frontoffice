# Design playbook

Start here for any page or UI work in finance-frontoffice, whichever agent or provider you are. This file is the method: how we design, review and learn. The rules and numbers it applies live in [`design-system.md`](design-system.md), which stays the runtime truth together with `app/globals.css` and the rendered components. When this playbook and `design-system.md` disagree, `design-system.md` wins and this file gets fixed.

## Why this exists

Design is the field agents find hardest: the abstract part, what people like to see and feel. The founder said so on 2026-12-01, after the redesign wave shipped (PR #156), and asked that nobody has to start from zero again. The wave took three rounds:

1. **Round 1, rejected (2026-11-30).** Long explanatory copy ("slop website"), internal words on screen, and new empty/error components instead of PromptPanel. It had been reviewed by tests and contrast checks only.
2. **Round 2, rejected for the watchlist (2026-12-01).** The copy was fixed, but cutting words also cut the sort control and the chart. The founder: "está tao boring". The locked ranking fell back to a plain card.
3. **Round 3, accepted (2026-12-01).** Independent critics before the founder, reader questions answered with visuals, PromptPanel variants instead of plain cards. "Está bastante bom", then, after testing it, "honestamente está muito fixe".

What changed between round 1 and round 3 was not the model. It was the process below, the founder's verdicts written down as rules, and a critic that is not the builder.

## Read first, in this order

1. **This playbook.**
2. [`founder-verdicts.md`](founder-verdicts.md): every visual verdict, dated, with the founder's words. It is the calibration set for taste.
3. [`design-system.md`](design-system.md): colours, type, components, states, copy budgets and the scoped exceptions.
4. [`visual-references.md`](visual-references.md) (our own exemplars in code) and [`reference-board.md`](reference-board.md) (external finance and data products, images on the station only).
5. The catalog skills in `finance-adaptive-agents`, `team-skills/skills/`: `vesconte-ui-builder`, `vesconte-ui-writer`, `vesconte-ui-critic`, and `vesconte-ui-orchestrator` for whoever runs a wave (being added on 2026-12-01). Load them through the Team Skills selector (`team_skills_find` / `team_skills_read`, or `team-skills context`); temporary context, no installation.
6. [`research/`](research/README.md): why the rules are what they are. Read the relevant report before proposing to change a rule.
7. For the page itself: the repo `AGENTS.md`, the backend contracts, `docs/qa/viewport-matrix.md`, `docs/qa/browser-qa.md` and `docs/qa/adaptive-layout-qa.md`.

**Precedence.** Founder verdict → `design-system.md` and runtime → Vesconte catalog skills → generic third-party design skills. The generic skills (`frontend-design`, `make-interfaces-feel-better`, `emil-design-eng`, `web-design-guidelines`) push the wrong way on app screens: "take an aesthetic risk", shadows over borders, Title Case, and nothing on copy or state reuse ([research 01](research/01-skills.md), §2.2). Load `frontend-design` only for a declared Persuade surface (the homepage hero), `emil-design-eng` only for motion work, and `web-design-guidelines` only as the critic's mechanical pass with a sentence-case override.

## The loop

| # | Step | Who | Produces | Gate |
| --- | --- | --- | --- | --- |
| 0 | **Capture intent** | Orchestrator | The founder's words verbatim, the screens he points at as good or bad, scope and out-of-scope. The existing plan from Linear/Notion and the contracts. | Nothing designed yet. Open product questions listed, delegated ones decided and recorded as orchestrator calls. |
| 1 | **Brief** | Orchestrator | One brief per unit from [`brief-template.md`](brief-template.md): mode, one job, reader questions, inventory of the current screen, states, owned files. | Every line filled or "n/a, reason". |
| 2 | **Build** | Builder (one agent per unit) | Code on a managed task branch, notes (mode, job, reader questions → visuals, inventory, reuse ladder, states), before/after captures. | No push, no PR before the founder has seen it. |
| 3 | **Copy** | Writer rules (often the same agent) | Every visible string within budget; state words in `lib/state-copy.ts`. | `tests/site-copy-lint.test.ts` at zero for touched files. |
| 4 | **Scripted gates** | Script | `npm run verify`, the relevant Playwright specs, overflow at 320 px, console errors. | Any failure goes back to the builder, with no critic spent. |
| 5 | **Critique** | 1–3 critics, fresh context, read-only, never the builder | Pairwise before/after per screen, information inventory, Nielsen findings rated 0–4, fast-read tests, data-leak check, a contact sheet with at most three decisions. | Any finding rated 3–4, any screen that loses to its before, any leak, blocks. |
| 6 | **Fix rounds** | Builder | One batch of fixes per round, then a new critic with fresh context re-checks. | At most two rounds, then escalate with the open findings. |
| 7 | **Integrate** | One integrator | Units merged in a declared order, one owner per shared component, critic polish applied, old code deleted, full suites run, the final contact sheet. | All suites green; conflicts resolved toward the owner's version. |
| 8 | **Founder review** | Founder | A verdict per screen: accept, change or reject, with a reason. | Nothing is published without his OK. |
| 9 | **Record** | Whoever received the verdict | A dated entry in `founder-verdicts.md` the same day; the rule into `design-system.md`, the copy lint or a test; a calibration example for the critic skill through the catalog. | Done before the next wave starts. |
| 10 | **Ship** | Integrator | PR, CI followed with one blocking wait, merge on green where the founder has delegated merging (he did on 2026-11-30; docs-only PRs merge without waiting for CI). Merge is not installed: the Vercel production deployment for the commit must succeed. | Station "deliver and stop". |
| 11 | **Retro** | Orchestrator | What the critics caught that the skills should have prevented, proposed to the catalog skills (`team-skills propose`). | Skills updated before the next wave. |

Notes from the wave:

- **The founder reviews visually before any PR** (2026-11-30): screenshots or a local run first, then PR and CI. Show screenshots in the conversation as images, not as paths only.
- **Who decides.** The founder decides direction, taste and acceptance. The orchestrator may decide information-architecture and ambiguity calls he delegated, and records each one as an "orchestrator decision" with its date, reversible. Critics recommend; they never decide.
- **Critic count.** The research says 2–3 independent critics ([research 04](research/04-product-process.md), §2.1); in the wave we ran one fresh critic per round per unit, a new one for every re-check. Use two or more for a new surface or a new pattern.
- **Fix-round limit.** Two rounds, matching the station rule. The watchlist needed a third, bounded round for small phones; the orchestrator took that call explicitly and recorded it. Do not drift into a fourth.
- **Commit often.** A builder hit a usage limit mid-round and lost an uncommitted fix round.

## Roles and what each loads

| Role | Is | Loads | Never |
| --- | --- | --- | --- |
| Orchestrator | Captures intent, writes briefs, splits units, assigns shared-component owners, launches critics, shows the founder one sheet, records verdicts | This playbook, `founder-verdicts.md`, `vesconte-ui-orchestrator` | Self-certifies a unit; shows the founder a unit no critic has passed |
| Builder | Implements one unit on a managed task | `vesconte-ui-builder`, `vesconte-ui-writer`, `design-system.md`, the brief; `emil-design-eng` for motion only | Pushes or opens a PR before the founder's OK; invents a state component; drops a visual without a better one |
| Writer | Owns every visible string | `vesconte-ui-writer`; `design:ux-copy` optionally, after the budgets | Explains the page, the build, or why data is missing |
| Critic | Separate, skeptical, read-only evaluator | `vesconte-ui-critic`, the captures, the calibration set in `founder-verdicts.md` | Reviews its own work; edits code; scores out of 10 |
| Integrator | Merges units, applies polish, ships | Builder skills, every critic's open findings | Re-decides a founder verdict |
| Founder | Decides | One contact sheet | Has to restate a verdict already recorded |

## Method: reader questions to visual encodings

This is the step that turned the "boring" watchlist into the accepted one.

1. **Mode and job.** Write the mode in one line: Operate (company tabs, rankings, watchlist, alerts, account, Model Lab), Read (methodology, FAQ) or Persuade (homepage hero only). On Operate and Read surfaces ambition shows as precision and restraint, not novelty. Then the screen's one job, for example "see how my saved companies stand on the five dimensions and open one".
2. **Reader questions.** List the 5–8 questions the screen must answer, from data a verified contract actually serves. The watchlist's: is every company covered; where is each one strong or weak; who leads and trails on one dimension; is the list balanced; how does one company sit against the rest; how fresh are the scores; where do I go next.
3. **One visual per question.** Prefer position and length (bars, strips, dots, ticks) for quantities; use colour for category or direction only, never for magnitude. Name the chart and where it sits. The watchlist answered with a five-petal rose per company and one strip per dimension showing the list's range, its median, the lowest and highest company named at the ends, and "3rd of 11" beside the active company.
4. **Inventory the current screen.** List every fact, chart, meaningful image and control on main, and mark each kept, replaced by something better (name it) or dropped (say why). Anything lost without a better replacement is a regression, however much cleaner the after looks.
5. **Then write the words.** Labels first, a sentence only where removing it loses a fact.
6. **Blank-screen test.** In the first viewport, point to the visual that answers each question. A question answered only by text or a plain table, or a large empty region where a visual could answer one, is a finding.

A confusing chart gets redesigned until it is legible; it is never deleted. The round-1 dot strips were confusing, round 2 deleted them, and the founder rejected round 2 for exactly that.

## Less text is not blank

Short copy focuses the eye; it does not empty the screen. Space should carry information through charts and images. The founder, 2026-12-01: "ao reduzirmos o texto conseguimos concentrar os pontos de visualizacao e criar algo mais focado. mas algo que ocupa espaço e continua a dar a mesma quantidade se nao mais imformação sao graficos e imagens."

- The budgets count words, not information. Axes, legends, scales, units and dates are never cut to meet a budget.
- Unlabelled encodings are not "less text", they are missing text: the rose needed a key (V P H I M), the alert tone shapes needed a one-line legend.
- **Legends name series, values sit at the mark (founder, 2026-12-07; corrects the round-9 and round-10 rules).** Series are named by a names-only legend under the block title, never by words inside the plot (only a clipped bar's true value and a break tag such as a currency change may sit in the plot). In the Growth chart and in any chart with a legend, values never sit in the legend or in a read-out row: they appear only at the hovered or tapped mark, in the label the Revenue chart uses, above the column. (The verdict was about the Growth chart and legends; at-rest totals on the split-year and free-cash-flow bars are kept pending a founder call.) A line that carries meaning is drawn over the bars, not behind them, visible end to end (a thin halo keeps it readable over bar and background).
- **Growth against prices (adopted 2026-12-07, Growth block; dividends will reuse it).** Show reported growth and mark that period's inflation on it; the distance between them is the change after inflation, computed as (1 + g) / (1 + i) − 1, never a subtraction and never called "real growth". Inflation is the reporting currency's own consumer prices; above 10%, or with no price series, nothing is adjusted and the chart says so. A change that cannot be compared (prior period zero or below, a new reporting currency, a fiscal year not 12 months) gets no bar and a reason, not a guess. Growth figures show one decimal. The method sentence sits behind an ⓘ, not as text in the card. Accepted by the founder on 2026-12-07 (round 12). A hover or tap label sits in a band reserved at the top of the plot, with a thin leader to its column, so it never hides a bar; in the Growth chart, the only number drawn inside the plot is the true value above a clipped bar (at-rest totals on split-year and free-cash-flow bars are kept pending a founder call). The full rules are in [`quarterly-view-spec.md`](quarterly-view-spec.md).
- Static decoration in our own language is allowed where a box would otherwise be blank: the header menu tiles got a small constellation glyph instead of 190 px of empty space.
- The budgets themselves (titles, sentences, prose per screen, buttons, PromptPanel slots) and the banned phrases are in `design-system.md`, "Copy". Do not restate them elsewhere.

## States: PromptPanel, always

`components/ui/PromptPanel.tsx` is the only way to show an invite, locked, error or empty state. The statuses, the four surfaces (`dialog`, `page`, `inline`, `overlay`), how to choose between them, the anatomy and the status labels are in `design-system.md`, "States". What the wave taught about using it:

- **No state is a plain card** (founder, 2026-12-01). If no surface fits, add a PromptPanel surface or variant that keeps the constellation and record it in `design-system.md` in the same change.
- **One format, any size (founder, 2026-12-07).** A small space never gets its own chip, sheet or card: when the panel's own width is under 17.5rem, `PromptPanel` draws its small form (reduced constellation and glyph, one `short` line from `lib/state-copy.ts`, the primary action only; status, title and description stay for screen readers). The rule is a container query inside the component, never a page decision.
- **The surface follows the trigger.** A dialog only after the reader did something; `page` when the whole route has nothing; `inline` or `overlay` for one block. A failed ranking under a working header is `inline`, not `page` (nav critic, 2026-12-01).
- **A route that still works keeps its frame**: header, tabs and method stay, the state takes the list's place. Show value before any gate.
- **Every word comes from `lib/state-copy.ts`.** The caller adds behaviour, never words. `/qa/states` (with `STATE_GALLERY=true`) draws every entry for review; `/qa/route-error` exercises the real error boundary.
- **A prospect's way on.** A signed-out locked ranking offers [See plans] [Sign in] and keeps "Weekly picks stay free."; "Sign in to open them with your plan" was a dead end for someone with no plan.
- **One owner per variant during a wave.** Three units built three copies of the inline-with-constellation variant in parallel; the integrator had to fold them into one.
- **`BeingBuilt`** has one use: research data that has not arrived, in its final place on a research tab. It is not a fifth status.

## Locked previews and data safety

The founder wants locked blocks to look rich, with one hard limit: "não podemos de todo chamar a api para este tipo de casos. não queremos tornar num exploit que as pessoas manipulam o javascript para poder ver o que está por trás" (2026-12-01).

- **The picture is fake.** Generated client-side from a fixed seed after hydration (`lib/ranking-preview.ts`, `components/picks/RankingPreview.tsx`): placeholder words, symbols with a middle dot that no exchange lists, random-looking numbers, always six rows. It is `aria-hidden` and `inert`; forced colours drop it.
- **The gated data is never requested for that reader** and never sent to the browser to be hidden. Removing the blur or editing the JavaScript reveals nothing real.
- **Prove it with canaries.** The fixture backend holds canary rows; `e2e/picks-gate.spec.ts` reads the locked page's HTML, flight data and every response against them, and `tests/locked-preview.test.ts` covers the signed-in free reader. The states critic also put a logging proxy between the app and the fixture backend and confirmed the full ranking was never requested. An entitled account must receive the canaries, which proves the test would catch a leak.
- **No fake values next to a real ticker.** The company-limit gate did not get a preview: invented prices beside a real symbol would mislead anyone who removed the blur.
- **Design on fixtures** (`e2e/fixtures/`, `scripts/e2e-backend-stub.mjs`). Never put production data in captures.
- **Never show what the contract does not carry.** The alerts round invented a tone meaning (green/red "Positive/Negative" from an undocumented `ok/warn/bad`) and drew a threshold from the panel's current rule rather than the one in force when the alert fired. Both were removed: show the contract's own words, hide what the backend does not store, and record the gap.

## Finance presentation

From the behaviour research ([research 03](research/03-behaviour-writing.md), §2.6) and the founder's rules. The critic checks them in its finance pass.

- Red only for losses and negative changes, always with a sign. The PromptPanel `error` colour is part of the component contract and is exempt.
- A colour or tone must not read as advice. A green "flagged" alert reads as a buy signal.
- Every change has its base and period; every score its scale, date and a peer reference ("3rd of 11").
- A missing value is never drawn as 0, a blank or "—", on a scale or in a number. Keep it off the track and put the dashed missing-value mark with its reason in its place (FV-19; `design-system.md`, "Missing values").
- Dates are month first, in UTC, from `lib/format-date.ts` only (FV-20; `design-system.md`, "Dates").
- Default to long horizons. No streaks, confetti, leaderboards, flashing prices or a movers hero.
- Only values the backend reports. Growth, ratios and differences wait for the backend (founder, 2026-10-04).

## Test and capture matrix

What a unit hands to its critic, and what the critic re-captures where it can:

- **Before and after** of every changed screen: before from `origin/main`, after from the branch, at 1440×900 and 390×844, in light and dark.
- **Every forced state**: loading, error, empty, content; locked signed out and on a free account; filtered to nothing; long names; 4 and 12 items where a list is involved. A state nobody could force is "Not verified", never "fine".
- **Small phones**: 320×568, 360×640, 375×667 and 390×844 for anything sticky, pinned or fixed. The watchlist's pinned panel passed at 390 and covered 85–100% of the screen at 375 and below; the builder had only measured 390.
- **Layout changes**: the full matrix in `docs/qa/viewport-matrix.md` and the width sweep in `docs/qa/adaptive-layout-qa.md`.
- **Effects over a real page.** Capture a backdrop or overlay over a company page or a ranking, not a blank test page. The founder's request for the menu backdrop came from a capture whose page behind was blank.
- **Both themes designed.** Tune an effect to the same perceived strength in light and dark, and measure it: the dark backdrop at 46% cut the contrast of the page text by two thirds while light cut it by a fifth.
- **Checks**: overflow 0 at 320 px; no console errors; visible focus, and focus returned to its control after a dialog closes or a company is unpinned; touch targets at least 24 px (44 preferred); reduced motion; forced colours.
- **Word count** of the first viewport per screen, recorded beside the captures, measured as the [reference board](reference-board.md) does.
- **Signed-in specs are opt-in** (`E2E_ACCOUNT_SIGNED_IN=1`, `E2E_PERSONAL_SIGNED_IN=1`) because in CI they would create a Clerk user on every run. CI does not cover those paths: run them locally and report the result.
- **Evidence location**: `$VESCONTE_ARTIFACTS/<wave>/<unit>/` with `chmod go-w`. Captures never go into Git.

## Failure modes we saw, and what caught them

| Failure | Where | Caught by | Rule now |
| --- | --- | --- | --- |
| Long explanatory copy, self-justification, internal words ("rather than bolted onto the old screener", "numbers we do not stand behind") | Round 1, every unit | Founder, 2026-11-30 | Copy budgets and banned phrases in `design-system.md`; `tests/site-copy-lint.test.ts`; writer skill |
| Invented state components (`UnpublishedPage`, a dashed `EmptyState`, `AvailableRoutes`) | Round 1 states unit | Founder | PromptPanel only; the copy lint fails legacy state components |
| A plain card where a PromptPanel variant was missing | Round 2 locked ranking | Founder, 2026-12-01 | Add a variant, never a plain card; `overlay` surface |
| Visuals lost when copy was cut (sort control, list chart) | Round 2 watchlist | Founder: "boring" | Information inventory and blank-screen test in the critic; reader questions in the builder |
| Missing score drawn at 0 on a scale | Watchlist A | Critic (A1, severity 3) | Missing stays off the scale |
| Encodings without a key (rose petals, tone shapes) | Watchlist A, alerts | Critics (A2, F1) | Label an encoding once, where it is read |
| Accent lit on load with no reader action | Watchlist A | Critic (A3) | Nothing lit until hover, focus or pin; show the median instead |
| Sticky panel covering the row it pinned, header hidden, no unpin | Watchlist A2 at 390; A3 at ≤375 | Critics (F1, A) | Test 320/360/375/390; stick only when the panel is under ~45% of the screen; an unpin chip; header returns on scroll up |
| Tone colour implying advice; inferred threshold; benchmark from the wrong sentence | Alerts | Critic (F1, F2, F5) | Contract words in ink shapes; hide what the backend does not store |
| Backdrop dim too strong in dark | Header menu backdrop | Critic, with measured contrast | Tune per theme to the same perceived strength (values in `design-system.md`) |
| Empty upper half in menu tiles | Today and account menus | Orchestrator and critic | Compact row with a static glyph and a line of at most four words |
| Wrong surface: a `page` state under a working header | Failed ranking | Nav critic (F4) | Surface follows the trigger |
| Dead-end call to action for prospects | Signed-out locked ranking | Nav critic (F1) | [See plans] [Sign in], value line kept |
| Plan table not matching what the code gates | Account plan | Account critic | Derive the table from the access contract and check each gate in code |
| Builder's skipped tests hid a real bug (double Escape left the atlas panel open) | States round 2 | Critic ran the skipped specs | Critics run the builder's specs; no skips |
| Two units editing the same states and copy keys | Nav and states units | Nav critic (F2) | One owner per shared file or variant, named in the brief |
| Captures with the station's public IP and city (Clerk "Active devices") | Account security | Account critic | Redact before a contact sheet or PR |
| "Reviewed" by tests and contrast only | Round 1 | Founder | A separate critic before the founder, every time |

## Practical pitfalls

- **Shared QA port.** Playwright serves on the fixed `http://localhost:3100` for every checkout on the station. Two units running `npm run qa:browser` at once collide, and the second fails with a `[qa:browser:infra]` occupied-port message. Never kill another agent's process or pick a port to get around it. Run the suites one after the other, or, as the watchlist units did, run your own dev server and backend stub on purpose and point `PLAYWRIGHT_BASE_URL` at it, recording that in your notes.
- **Scratch-size guard.** A managed task has 2 GiB of scratch. Playwright traces, videos and `.next-playwright` fill it fast; the integration session was stopped by the guard and left for recovery review. Put captures in `$VESCONTE_ARTIFACTS`, keep `test-results/` small, and commit often.
- **Clerk Development keys only in the process environment.** Export them for the command that needs them; never write a `.env*` file into the checkout, never use Production keys. The QA preflight refuses missing, incomplete or Production keys.
- **Screenshots with personal data.** Never attach a capture that shows an IP address, a city or a real account to a PR or sheet unredacted.
- **Artifacts are not durable.** Paths under the station's `artifacts/` and any `/tmp` scratch disappear. Record findings, decisions and verdicts in the PR, this directory or `founder-verdicts.md`; cite artifact paths only as "local evidence".
- **Reserved paths.** Check `vesconte work list` before editing shared chrome. `components/marketing` (including `HeaderBar.tsx`) was reserved by the homepage work during the wave; the backdrop's canvas pause for the homepage was reverted for that reason.
- **When Linear refuses new issues** (it hit the free-plan limit on 2026-12-01), list the backend gaps in the PR description so they are not lost.

## Known inconsistencies (open)

- **`EmptyState` survives** in `app/(app)/lab/panels/page.tsx`, outside the wave's scope. Do not copy it; migrate it when that page is redesigned.
- **Founder decisions pending** after the wave: whether the homepage adopts the backdrop's canvas pause, and whether CI gets a signed-in test user with guaranteed cleanup. Account deletion was decided (FV-21): a request to support until a deletion contract exists.

## Future: locale-aware dates and languages (founder 2026-12-01)

Recorded, not planned for now. When he chose one month-first format for the whole site (FV-20), the founder added: "acho que deixa um ponto para o futuro que é a forma como as pessoas à volta do mundo lêem. se calhar deveriamos estar a mudar de acordo onde estás. mas isso também fica uma situação para o futuro. que podemos mudar as linguas e tal". A future initiative may show dates in each reader's own order and language, and translate the site.

- Do not build it, or a per-reader date setting, without a new founder decision.
- What is ready: every date already goes through `lib/format-date.ts`, so a locale changes one module, not its callers. Words on screen are not centralised yet beyond `lib/state-copy.ts`; translation would need that first.
- Questions for then: which signal picks the locale (the browser, an account setting, the site's address), whether times stay in UTC or move to the reader's zone, and how a page rendered on the server matches the browser's locale without a flash.

## Cost discipline

Measured from session logs on 2026-12-01 (founder). One redesign thread used 1.91B context tokens in about 27 h. The 12 agents at `xhigh` used 1.19B (about 99M each); the 45 at `high` used 0.72B (about 16M each). One Model Lab "lead" agent ran four builders plus critics as subagents in one process for 7 h: 574M tokens, 1,495 calls at about 384k context each, 178 Monitor polls, 55 background commands, 153 screenshot reads, and nothing the founder could review. Small single-page units at `high` with a fresh critic produced the merged PRs #154–#160 at 5–30M each.

Rules (full text in `vesconte-ui-orchestrator`, "Cost discipline"):

1. **Effort and model.** Default `high`. Mechanical work (fix rounds, PR/CI/publish, captures) at `medium`, on Sonnet 5.5 where possible. `xhigh` only occasionally, with the reason in the brief; `max` only when the founder asks. Opus 5.5 for orchestrator, design builders and critics; Sonnet 5.5 at `medium` for mechanical work and multi-source reading.
2. **One agent per page or unit.** No lead agent running several builders in its own process; the orchestrator launches units directly.
3. **No polling.** No Monitor loops, heartbeats or "wait until test N/51" watchers; every wake-up re-reads the whole context. One blocking wait, or end the turn and get woken. No background command left pending.
4. **Context hygiene.** Few images read back: build a contact sheet, view it once. Long logs go to files and are grepped, never catted.
5. **Fresh agents for new rounds.** After a rate limit or for a fix round, start a new agent from the branch with a short summary; never resume a bloated context.
6. **Parallelism fits the machine.** At most two heavy UI units (dev server plus Playwright) at once on the 15 GB laptop; one Next server per unit; reuse installed `node_modules` where the station allows.
7. **Cost reporting.** Every unit report states approximate token use (calls and context). The orchestrator stops any unit past about 40M tokens or 2 h without a contact sheet and asks the founder before continuing.
8. **A result to show beats a long run.** First contact sheet within about 1 h.

## Keeping this playbook alive

- A new verdict goes to [`founder-verdicts.md`](founder-verdicts.md) first, the same day; the rule it produces goes to `design-system.md`, the copy lint or a test.
- A new lesson about the process (a failure a critic caught, a pitfall) goes into the two tables above, with where it happened.
- A lesson that changes how agents work goes to the catalog skills through `team-skills propose`, at the end of the wave.
- Keep design numbers (sizes, budgets) out of this file; the cost evidence above is the exception. Link to the section of `design-system.md` that holds them.
