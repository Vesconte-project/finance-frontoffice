# Founder verdicts

Every visual verdict the founder gave on frontoffice work: what he accepted, rejected or adjusted, in his own words, and the rule each one produced. Builders read it to know his taste; critics use it as their calibration set. The rules themselves live in [`design-system.md`](design-system.md); this file records where they came from. Process: [`playbook.md`](playbook.md).

## How to add a verdict

Required for every agent that receives one. Do it the same day.

1. Add an entry at the end of [Verdicts](#verdicts), with the next number. Never rewrite an old entry; if a later verdict reverses it, say so in the new entry and add "Superseded by FV-NN" to the old one's **Rule** line.
   - **Parallel branches do not pick FV numbers.** On 2026-12-02 two branches both took FV-22. Either take the next free number when the PR merges (write `FV-??` on the branch and renumber against `main` just before merging), or the orchestrator reserves a range per branch in the brief (for example "this unit uses FV-40 to FV-44"). Before merging, check that `main` has not used the number meanwhile.
2. Quote the founder **verbatim, in the original language** (Portuguese), typos included, then give a one-line English gist. If he attached images, say what they showed.
3. Fill every field: **Verdict** (accepted · rejected · adjusted · direction), **Screen**, **Words**, **Gist**, **Changed**, **Rule** (and where it now lives), **Evidence** (PR, commit; station artifact paths are local and not durable).
4. Turn the rule into `design-system.md`, the copy lint or a test wherever code can check it, in the same PR when you can.
5. Add the screen as a calibration example to the `vesconte-ui-critic` skill (`references/calibration.md` in `finance-adaptive-agents`) through the Team Skills workflow.
6. Calls the orchestrator took on the founder's delegation go under [Orchestrator calls](#orchestrator-calls), not here. They are reversible until he confirms them.

Sources for the entries below: the redesign orchestration conversation (2026-11-30 to 2026-12-01) for FV-08 onwards; for FV-01 to FV-07, `design-system.md` and `visual-references.md`, which recorded the decision but not his words.

## Verdicts

### Before the redesign wave

**FV-01 · 2026-10-04 · accepted · company page tabs**
- **Words:** not preserved. Recorded as the founder-accepted Spec "Página de ticker — leitura em camadas V1" (PRD-78), and the rule for Fundamentals and Financials.
- **Gist:** the company page is read in layers of research chapters; only values the backend reports are shown.
- **Changed:** `ResearchChapter`, `LeadStat`, `ChapterCard`, `ChartFrame`, `BeingBuilt` (PRD-78 phases 1–5).
- **Rule:** growth, changes on the year before, ratios and differences between line items stay "Being built" until the backend sends them. Lives in `visual-references.md`, "Ticker Fundamentals and Financials".

**FV-02 · 2026-10-07 · accepted · light theme and network light**
- **Words:** not preserved. Recorded as founder choices H9 and B.
- **Gist:** light mode is neutral paper (white panels on a grey page, near-black ink, one blue accent); each ETF is a light source whose accent fades along the links; the universe continues faintly behind every company page.
- **Rule:** `design-system.md`, "Color roles" and the network paragraph under "Components".

**FV-03 · 2026-10-08 · adjusted · events calendar**
- **Words:** not preserved.
- **Gist:** no large title and no introductory copy on the calendar.
- **Rule:** `visual-references.md`, "Events calendar week view". An early instance of the later copy budgets.

**FV-04 · 2026-10-18 · accepted · weekly market atlas**
- **Words:** not preserved. Recorded as the founder-approved atlas prototype, version 18.
- **Rule:** `visual-references.md`, "Weekly market atlas". Superseded in part by FV-10: the atlas's locked Pro control now opens a PromptPanel dialog.

**FV-05 · 2026-11-04 · accepted · Financials flow colours**
- **Words:** not preserved; "requested and approved the colour proposal in conversation".
- **Gist:** sales in the theme accent, results in `--up`, costs in a soft terracotta derived from `--down`; terracotta names a category, not a worsening.
- **Rule:** `design-system.md`, "Scoped exception — Financials flow and selected history".

**FV-06 · 2026-11-05 · rejected, then rebuilt · company Events and Relationships tabs**
- **Words:** not preserved except "it should sit in a corner, not take a whole row" (next earnings).
- **Gist:** the Events tab was plain (a lone date, an empty month grid, a table half "Not reported", raw form codes). Relationships should read like the atlas, and signed-out readers should see that locked ties exist.
- **Changed:** event timeline, earnings against estimate, plain filing names; the relationship orbit with locked ties behind an invite.
- **Rule:** no amount computed in the frontend; a measure the source does not carry is one sentence, not a column of "Not reported". `visual-references.md`, "Events tab" and "Relationship orbit".

**FV-07 · 2026-11-09 · adjusted · Fundamentals identity**
- **Words:** not preserved; background washes "read as haze".
- **Gist:** the tab should carry identity and read at a glance. One measure colour per chapter, on marks and hairlines. Washes behind charts were tried and rejected.
- **Rule:** colour on marks and hairlines, never on areas; the page stays a clean canvas. `design-system.md`, "Scoped exception — Fundamentals measure colours". Critics cite it as "haze" (the locked overlay preview was tuned against it on 2026-12-01).

### 2026-11-30

**FV-08 · 2026-11-30 · direction · the whole frontoffice**
- **Words:** "gostava de trabalhar contigo no design das nossas paginas em frontend. eu diria que as unicas paginas que estão de acordo com o estilo que queremos estão em paginas como financials, fundamentals, home page ... [two images] . pelo menos em cores e organizacao. no geral precisamos de trabalhar imenso em melhorar o nosso website. como paginas como watchlist [image] que estão a usar coisas antigas e precisa de um design mais interessante. [image] nem vamos falar das tabs que temos que nem fazem sentido, tipo community nem é uma feature que temos nem está em desenvolvimento.... investiga sobre o assunto. precisamos de elevar a qualidade do nossso webstite"
- **Images:** the Financials and Fundamentals tabs (good), the old watchlist and the account menu with a Community tile (bad).
- **Gist:** the company tabs, the homepage and the Rankings header are the target style; everything else is old; Community does not exist.
- **Changed:** the wave-1 brief named those exemplars; Community was deleted (D1).
- **Rule:** new pages start from the company-tab, homepage and Rankings exemplars ([visual references](visual-references.md)).

**FV-09 · 2026-11-30 · direction · process**
- **Words:** "precisamos de mudar compeltamente a versao antiga. tipo mudar para a nova completamente e apagar a antiga. https://www.vesconte.com/markets/network também precisa de rework mas é outro tipo de rework por isso nao tocava nesse para já. mas o resto gostava que tu como agente orchestrador arranjasses vários subagentes com skills de design e profissionais em design para trabalhar nas mudanças. acho que a ideia depois seria eu poder ver visualmente aqui localmente antes de criarmos os prs e metermos o ci a correr. ver localmente ou por screenshots"
- **Gist:** replace the old UI completely and delete it; leave `/markets/network` for a separate rework; the orchestrator runs several design subagents; he reviews visually before any PR or CI run.
- **Rule:** delete, don't keep beside; visual review before PR (playbook, "The loop").

**FV-10 · 2026-11-30 · rejected · wave 1 (states, `/markets`, `/screener`, navigation, personal area)**
- **Words:** "em relação a [the old `/screener` capture], eu gostava que as nossas paginas de erro e warnings e isso tudo fossem oficialmente aqueles pop ups que criámos. não consigo encontrar mas sei que existem diferentes variações e tal. outra coisa que reparei na maior parte das paginas que criaste, tem todas muito texto longo. não percebo o porque? ttipo uma pessoa vê isso e pensa automaticamente em slop website. um website é suposto ter design, ser fluido,... os teus agentes não devem ter as skills necessários para o trabalho profundo que queremos. faz uma investigação nisso"
- **Gist:** every error, warning and empty state must be the existing PromptPanel pop-ups; long text reads as a "slop website"; the agents lack the skills.
- **Changed:** four research tracks ([research](research/README.md)); PromptPanel became the only state pattern with `dialog`, `page` and `inline` surfaces; all state copy moved to `lib/state-copy.ts`; the site-wide copy lint; the wave-1 branches were never pushed (PR #154).
- **Rule:** `design-system.md`, "States" and "Copy"; `tests/site-copy-lint.test.ts`. Rejected examples for critics: "Signal monitoring is moving onto the scorecard readings rather than being bolted onto the old screener. Until it is worth reading, this page shows no numbers we do not stand behind."

**FV-11 · 2026-11-30 · direction · agent capability**
- **Words:** "pede para fazer investigação de skills, de templates,... a ideia é aprenderem e se tornarem os mais profissional que existe em design de websites, human behavior para produto, estudo de produto,...."
- **Gist:** research skills and templates so the agents become the most professional in web design, human behaviour for product and product study.
- **Changed:** the four reports in [research/](research/README.md).

**FV-12 · 2026-11-30 · accepted, with a question · budgets, skills, reference libraries**
- **Words:** "aprovo os limites e as skills. em relação a mobbin ou refero... tipo o mobbin ou refero... não sei se estou disposto a pagar algo que nem sei o que é. investiga melhor isso. vale mesmo a pena pagar por isso? sassframe ou outros que seja gratis poderão ser melhores? ou aliás pensa no que esses websites fazem extamente e se precisamos mesmo do que eles fazem e não de outras coisas que eles fazem"
- **Gist:** approves the copy budgets and the three skills; doubts paying for Mobbin or Refero and asks what they actually do and whether we need it.
- **Changed:** the budgets entered `design-system.md` as starting values to tune; `vesconte-ui-builder`, `-writer` and `-critic` went to the catalog (finance-adaptive-agents PR #26); the paid libraries were not bought ([decision](research/reference-libraries-decision.md)).
- **Rule:** `design-system.md`, "Copy" (approved 2026-11-30).

**FV-13 · 2026-11-30 · accepted · state foundation and reference board**
- **Words:** "concordo contigo em tudo"
- **Gist:** agrees with every recommendation in the state-foundation review: the watchlist star dialogs take the short catalog copy (replacing copy he had approved earlier); `BeingBuilt` stays only for research data that has not arrived; the new catalog copy is approved; wide `inline` blocks centre their words in a reading column; a free reference board replaces a paid library.
- **Changed:** PR #154 (states foundation), PR #155 ([reference board](reference-board.md)).
- **Rule:** `design-system.md`, "States" (the `BeingBuilt` paragraph, the star dialogs, `inline` width); the "Empty" status label.

### 2026-12-01

**FV-14 · 2026-12-01 · rejected · watchlist round 2 and the locked ranking**
- **Words:** "é assim... o watchlist ficou muito mais feio. tipo tiraste coisas como [the round-1 segmented sort] e [the round-1 dot-strip chart] que tornam o design muito mais engraçado. tipo em termos do que tem que estar lá está lá mas está tao boring... tipo um watchlist é suposto me dar certas imformações, né? tens que pensar quais sao e como as posso ver. por exemplo o grafico da segunda imagem, em termos de imformação é basicamente inutil porque é muito confuso mas pode-se pensar em algo que seja semelhante e consiga transmitir bem a imformação. tipo nao basta simplesmente reduzirmos o texto. ao reduzirmos o texto conseguimos concentrar os pontos de visualizacao e criar algo mais focado. mas algo que ocupa espaço e continua a dar a mesma quantidade se nao mais imformação sao graficos e imagens. têm que pensar como ir para além do básico."
  "em relação aos picks bloqueados nao percebo porque é que está a usar um método diferente do que tinhamos dito que era o oficial [the locked ranking drawn as a plain inline card]. se nao tens a variante que queres, cria mais variantes. tipo nao tem que ser sempre em pop up. é só engraçado usar esse formato porque a imagem é sempre engraçada e bonita de se ver. possivelmente até diria que podia fingir que tem coisas escritas nos picks mas estão a baço porque temos o "pop up" por cima. ou outra ideia. só no sentido de enriquecermos o website visualmente em vez de ser tudo tão blank. mas aviso se fores para fazer isso, não podemos de todo chamar a api para este tipo de casos. não queremos tornar num exploit que as pessoas manipulam o javascript para poder ver o que está por trás e tal."
- **Gist:** the round-2 watchlist has the right content but is boring: it lost the sort control and the chart; a confusing chart should be redesigned, not removed; less text should focus the eye, and charts and images should fill the space. The locked ranking must use PromptPanel: create a variant (for example, the panel over blurred made-up rows), and never call the API for the picture.
- **Changed:** watchlist round 3 with two directions, A "Profiles" (a rose per company, a strip per dimension) chosen; the PromptPanel `overlay` surface over a fake, client-generated ranking, with canary leak tests; the `inline` surface kept a compact constellation band; the builder, writer and critic skills gained the reader-questions, information-inventory and locked-preview rules (finance-adaptive-agents PR #27).
- **Rule:** `design-system.md`, "States" ("no state is a plain card", the `overlay` surface, "Scoped exception — locked overlay preview"); playbook, "Method" and "Less text is not blank". Calibration: round 2 is the rejected "boring" example; round 1's sort and chart are the liked parts.

**FV-15 · 2026-12-01 · direction · header menu backdrop**
- **Words:** "aproveito para lançar um tema já agora. em [the account-menu capture, open over a blank test page], temos o header e dpeois está tudo a branco. o que está a branco nao deveria estar a branco. deveria ser a pagina onde estavamos mas a baço. estilo transição que quando clicamos para expandir coisas nesse header, o resto nao interessa e fica a baço"
  "e nao é simplesmente escurecida do tipo tudo igual, devia ser em forma de gradiente de cima para baixo, do tipo onde temos o header naao nos interessa o fundo entao fica mais escurecido. o gradiente acho que é daqueles casos que melhora o design mas tem que ser feito de forma discreta de forma a que só notas se tiveres a prestar atençao, e nao ser marcante para os olhos de forma a achar estranho para quem vê"
- **Gist:** behind an open header menu, the page should stay visible, blurred, as a transition; the dim is a top-to-bottom gradient, darkest by the header, so discreet you notice it only if you look.
- **Changed:** `.site-header__backdrop`; the critic measured the dark theme as too strong and it was retuned; canvases pause while a menu is open; weak devices drop the blur.
- **Rule:** `design-system.md`, "Scoped exception — header menu backdrop" (values there). Capture effects over a real page.

**FV-16 · 2026-12-01 · direction · alerts and account pages**
- **Words:** "gostava que se tiveres tempo e tal também dessem uma vista de olhos na pagina de alertas e desenhassem como deverá ficar para o futuro. e também a pagina de manage account. ambas estão muito más e precisam de complete overall"
- **Gist:** redesign `/models/alerts` and "Manage account" from scratch; both are very bad.
- **Changed:** the alerts inbox (timeline by day, tone in ink shapes, a 30-day chart, a card per source); `/account` inside the site with our own tabs and a PromptPanel invite on the Free plan.

**FV-17 · 2026-12-01 · accepted · the integrated wave**
- **Words:** "está bastante bom. posso dar nitpicking de algumas coisas mas em geral está bastante bom e diria queu está pronto para fazermos pr e metermos merge para depois passarmos para outras tópicos e páginas"
- **Gist:** the integrated wave (states with the overlay, navigation and backdrop, watchlist A, account, alerts) is good and ready for PR and merge; nitpicks to follow.
- **Changed:** PR #156, merged 2026-12-01 (`4961415`).
- **Rule:** the whole of [`design-system.md`](design-system.md) as of `4961415`. Calibration: the final contact sheet is the accepted example for Operate screens. The orchestrator calls listed below were part of what he accepted; account deletion stayed open.

**FV-18 · 2026-12-01 · accepted, with a mandate · after testing the shipped wave**
- **Words:** "testei e honestamente está muito fixe. há coisas que podem ainda melhorar para além do que está em aberto que dizes. quero levantar o team das skills outra vez. skills ou outras coisas como prompts ou outros. design é daqueles fields que é muito dificil para agentes acertarem e de melhorarem. acho que estamos num otimo caminho na ideia dos agentes conseguirem fazer um bom trabalho, mas certamente conseguirao fazer melhor e vamos continuar a testar e tentar melhorar com o trabalho que nos falta fazer em paginas. isto para dizer que preciso que este tipo de knowledge e até aprendizagem de conseguir melhorar são coisas que tem que ficar muito bem documentadas e registadas. tipo num futuro posso estar a falar com outro agente para fazer uma pagina nova, eu nao quero ter que começar do inicio em algo que requer muita dificuldade para agentes de compreender o "abstrato", o que os humanos gostam de ver/sentir"
- **Gist:** tested it, it is really good, and it can still improve. Design is very hard for agents; this knowledge and the way we learned it must be documented so a future agent building a new page does not start from zero.
- **Changed:** this file, [`playbook.md`](playbook.md), [`research/`](research/README.md), the `AGENTS.md` rule, and a catalog round for the skills plus `vesconte-ui-orchestrator`.
- **Rule:** read the playbook and this file before any UI work; append every verdict the same day.

**FV-19 · 2026-12-01 · direction · missing values, the whole frontoffice**
- **Words:** "o C é capaz de ser o melhor. retira todo o tipo de confusoes acho."
- **What he chose:** option C as put to him by the orchestrator: a dashed empty mark in the value's place, in the same dashed language as "Being built", with the reason ("Not scored", "Not reported"). The other options are in the orchestration conversation, not here.
- **Gist:** C. A missing value is a dashed empty mark with its reason; it removes every confusion between "missing", "zero" and "punctuation".
- **Changed:** `components/ui/MissingValue.tsx` (reasons in `lib/missing-value.ts`), used wherever one value is missing: watchlist cells and strip heads ("QAS —" became "QAS" and the mark), the earnings table ("Not reported" became the mark labelled "Not reported"), chart readouts, the account facts, Model Lab tables, the atlas test table and the ranking method rail. Formatters return `null` for a missing value instead of "—" (`lib/currency.ts`, `lib/technicalSignals.ts`, `lib/atlas-pro.ts`, `lib/model-lab/alerts-view.ts`).
- **Rule:** never "—", a blank or 0 for a missing value. The reason is in the accessible name, in a tip on hover and keyboard focus, on a tap for touch, or written on the mark where the space allows. `BeingBuilt` keeps its meaning: a feature or block that has not arrived; the mark is for one value. Lives in `design-system.md`, "Missing values"; held by `tests/format-guard.test.ts` (no value drawn as a dash) and `e2e/missing-value.spec.ts`. Resolves the playbook's "a dash for a missing value" inconsistency.
- **Evidence:** finance-frontoffice PR for FV-19 and FV-20 (branch `codex/fv19-fv20-missing-dates-4a041d36`).

**FV-20 · 2026-12-01 · direction · dates, the whole frontoffice**
- **Words:** "podes seguir com o A para deixarmos tudo igual. mas acho que deixa um ponto para o futuro que é a forma como as pessoas à volta do mundo lêem. se calhar deveriamos estar a mudar de acordo onde estás. mas isso também fica uma situação para o futuro. que podemos mudar as linguas e tal"
- **What he chose:** option A as put to him by the orchestrator: month first everywhere. The other options are in the orchestration conversation, not here.
- **Gist:** A, so every page reads the same. Reading dates the way each reader's country does, and changing languages, is a point for the future, not for now.
- **Changed:** `lib/format-date.ts`, the only module that formats a date, always in UTC: `Nov 28, 2026` (full day), `Nov 28` (current year, where the surface already omits it), `Nov 28, 14:12 UTC` (with time, 24-hour), `Nov 2026` (month), plus compact chart ticks (`Nov`, `Nov '26`, `2026`). Every `toLocaleDateString` and `Intl.DateTimeFormat` in `app/`, `components/` and `lib/` moved to it, including the en-GB ones in Model Lab, alerts, account and admin. `components/stocks/StockEventsResearch.tsx`, `SignalFlowStream`, `StockChart`, `TemporalLineChart`, `AtlasNotebook`, `AccountView` and `lib/finance.ts` formatted without a time zone and could show the day before to readers west of UTC; they now read UTC.
- **Rule:** month first, English month names, UTC, through `lib/format-date.ts` only. Lives in `design-system.md`, "Dates"; held by `tests/format-guard.test.ts`. Locale-aware dates and languages: playbook, "Future: locale-aware dates and languages (founder 2026-12-01)". Record it, do not build it.
- **Evidence:** the same PR as FV-19.

**FV-21 · 2026-12-01 · direction · account deletion, `/account` Security**
- **Words:** "sim manda fazer o Apagar conta"
- **What he chose:** the option the orchestrator put to him after the wave (FV-17 left it open): replace Clerk's self-serve "Delete account" with "Request deletion". Deleting the Clerk user alone removed the sign-in but left a paid Stripe plan billing and the account's data on the platform.
- **Gist:** yes, do the account deletion change: no self-serve delete until a real deletion exists; the reader asks support.
- **Changed:** Clerk's delete section is hidden through its keyed element, `profileSection__danger`, on the account page and on the global Clerk appearance, by code only (the Clerk instance setting is unchanged). Security gets our own row under Clerk's card, on the grid of its rows: "Delete account" · [Request deletion], a mailto to the support address from `components/marketing/site-config.ts` with the account ID in the subject and body, and one line, "Opens an email to support@vesconte.com with your account ID." The action is the quiet underlined style of Clerk's rows, not red: nothing is deleted on the page. Words in `lib/state-copy.ts` (`ACCOUNT_DELETION_COPY`), built by `lib/account-deletion.ts`.
- **Rule:** no surface offers self-serve account deletion until a deletion contract cancels the plan, closes the platform account and purges its data; until then, Delete account is a request to support. Held by `tests/account-deletion.test.ts` and `e2e/account-page.spec.ts` (signed in, opt-in). Lives in `design-system.md`, "Account deletion".
- **Evidence:** finance-frontoffice PR for FV-21 (branch `codex/account-request-deletion-664b386c`). The backend gap is listed in that PR.

### 2026-12-01 (round 4, listing states)

**FV-22 · 2026-12-01 · direction · company tabs for a suspended or not-tracked listing**
- **Words:** relayed by the orchestrator from the founder's decisions of 2026-12-01 (his own words are in the orchestration thread, not preserved here): do not lock Financials, Events and the other tabs for a listing that is not tracked (inactive, removed, rejected), and do the same for a suspended one.
- **Gist:** those tabs stay open and show the history they have, each with its own "as of" or last-reported date in month-first format (FV-20), a missing value as the `MissingValue` mark (FV-19). Only figures presented as current (price, live signals, scores) must not read as current. The lifecycle band and the chart zone stay.
- **Changed:** the layout no longer replaces the tabs with the history view; only the Overview draws it. The disabled-tab behaviour and its "reason" tip (`PausedResearchTab`, `CLOSED_TAB_REASON`) are deleted. Fixtures QASUSP and QAENDED report ten years of statements and events up to their last session. Supersedes the round-4 orchestrator choice of "history only, as built".
- **Rule:** a lifecycle state never disables a tab. `e2e/listing-lifecycle.spec.ts` holds it (no `aria-disabled` in the tab bar; Financials and Events open on both states). Lives in `docs/operations/listing-lifecycle.md`.
- **Evidence:** finance-frontoffice branch `codex/round4-listing-states-r4-bc8bcf32` (unpushed; the founder reviews it visually first).

**FV-23 · 2026-12-01 · direction · labels on the hourglass status**
- **Words:** relayed by the orchestrator: keep the "Paused" and "Not tracked" labels.
- **Gist:** the PromptPanel hourglass status keeps "Paused" for a suspended listing and "Not tracked" for one that is not tracked; no fifth status, no rename to "History only".
- **Rule:** `design-system.md`, "States" (status labels) and `lib/state-copy.ts` (`company.paused`, `company.ended`).

**FV-24 · 2026-12-01 · direction · newly listed**
- **Words:** relayed by the orchestrator: infer it from the price history, show "Prices since …", and put no mark in the header.
- **Gist:** a listing is read as new from its own history (first session less than about a year before its last); its chart says "Prices since Aug 3, 2026"; nothing is added to the header until the contract serves a listing date. A listing resumed after a long suspension is not new.
- **Changed:** `dailyYearIsWholeHistory` guards the reading; short-history technicals count only the indicators that can be calculated (N6); the expanded chart follows the same ranges (N7).
- **Rule:** `docs/operations/listing-lifecycle.md`, "Newly listed"; held by `tests/listing-lifecycle.test.ts`, `tests/technical-votes.test.ts` and `e2e/listing-lifecycle.spec.ts`.

### 2026-12-02

The words below reached the header unit through the orchestrator's brief, in English except for the one Portuguese sentence quoted in FV-26; the orchestrator should replace the summaries with his original words.

**FV-25 · 2026-12-02 · direction · company logos in search results**
- **Words:** via the orchestrator: the search is better than before, with one fair mistake: nobody had told the builder that the circles in the search results were there on purpose, as placeholders for each company's brand logo next to its name. He thinks logos would look great but has not evaluated how to implement them; agents should evaluate how we could have logos, and put them in if they really look better.
- **Screen:** the round-4 contact sheet (search open, 1440 and phones).
- **Gist:** the old letter circles meant "a logo goes here". Find a way to have logos; show them only if they are really better.
- **Changed:** an optional `logo` on index rows, accepted only as a `/logos/…` path on our own origin; a 24 px decorative tile before the plate in the internal header's search only (`HeaderSearch` with `compactHeader`, at the top of the page and compact), only in a list at least 27rem wide, from the index (not the rows on show); no box where a company has none; phones, the homepage hero and pill, the phone sheet and the ticker controls keep the plate (held by `e2e/header-compact.spec.ts` and `e2e/homepage-search.spec.ts`). Dormant until the backend sends logos. Two critics: a tie or a small win on desktop light with the fixes, the plate on phones and, in the second critic's view, in dark.
- **Rule:** logos are stored and served by us, never hotlinked from a logo CDN; decorative, the name is read once; no letter avatar and no empty box as fallback. `design-system.md`, the compact-header paragraph under "Components".
- **Evidence:** finance-frontoffice branch `codex/round4-header-d-0ebc1f96`; open for him: whether real marks (about ten, local only) earn the column before paying for a source.

**FV-26 · 2026-12-02 · rejected · "Tracked" on search rows**
- **Words:** "Nem fica bom ter isso nem faz sentido." (on "Tracked", shown on some search rows; he did not know why)
- **Screen:** the round-4 contact sheet, search open.
- **Gist:** it neither looks good nor makes sense.
- **Changed:** the cue is gone. It was drawn from the index's `hasSignals`, which the backend has sent as `false` for every row since 2026-10-17 (finance-backend `d0f2ccf`): production never showed it, only the review sheets' synthetic index did. And every company the search lists is tracked, so the word distinguished nothing.
- **Rule:** a search row carries no status word that every row would deserve. `design-system.md`, same paragraph; held by `e2e/header-compact.spec.ts`.
- **Evidence:** finance-frontoffice branch `codex/round4-header-d-0ebc1f96`.

**FV-27 · 2026-12-02 · accepted · compact header direction A**
- **Words:** via the orchestrator: direction A, the context bar, is taken; remove the review-only omnibox.
- **Screen:** the round-4 contact sheet: direction A (context bar) against B (omnibox, `?header=omnibox`).
- **Gist:** the compact bar names where the reader is beside a short readable search; the omnibox (place written inside the field) is dropped.
- **Changed:** `?header=omnibox`, its sessionStorage key, its CSS and the `HeaderContext` branches deleted. Same branch.
- **Rule:** `design-system.md`, the compact-header paragraph (unchanged by this verdict, now accepted).
- **Evidence:** finance-frontoffice branch `codex/round4-header-d-0ebc1f96`.

**FV-28 · 2026-12-02 · adjusted · search result rows**
- **Words:** "é suposto ter o logo do lado esquerdo e depois ter o nome em relevancia porque é o que as pessoas conhecem. ou seja diria para ficar igual mas o ticker vai literalmente à direita do nome com o nasdaq e isso onde está agora por baixo"
- **Screen:** the round-4 follow-up contact sheet, header search open with logos (rows were `[logo] [ticker plate] Name`, venue below).
- **Gist:** search rows lead with logo + name; ticker inline right of the name; venue below.
- **Changed:** the ticker column between the logo and the name is gone. Line 1 is the name, then the plate right after it; line 2 the venue, under the name. A long name truncates, the plate never truncates or wraps; rows without a logo keep the empty logo column, so names line up; a row without a venue keeps the row height (phones raised from 48 to 50 px to match the two-line rows). The option's accessible name reads "Name, TICKER, Venue". Applies to every search that uses `TickerSearchCombobox` (header, phone sheet, homepage); logos still show in the internal header's search only (FV-25).
- **Rule:** the name leads a search row; the ticker follows it inline; the venue goes below. `design-system.md`, the compact-header paragraph under "Components"; held by `e2e/header-compact.spec.ts`.
- **Evidence:** finance-frontoffice branch `codex/round4-header-d-0ebc1f96`.

**FV-29 · 2026-12-02 · direction · Model Lab top bar, every navigation control**
- **Words:** "não gosto de continuar a ter ai a tab quando não tem significado, tipo nem dá para escolher... e depois nem gosto da posição onde está esses guided, advanced,... e para lançar novos. tipo fica mal quando fazemos scroll e tudo isso. investiga lá isso"
- **Screen:** `/lab` at desktop width on the Model Lab IA shell branch (`88b26aa`). His screenshot showed one bar: on the left a single underlined tab, "Theses"; on the right Guided/Advanced, "Allowance [bar] 78/100 coins renews Dec 24" and "New thesis".
- **Gist:** a tab that cannot be chosen means nothing; Guided/Advanced and New thesis are in the wrong place; the bar looks bad on scroll. Investigate.
- **What was chosen:** the investigation put three options to him (A: controls live where they act; B: a sticky page header; C: the setting in the account menu). He answered "vai como achares melhor"; the orchestrator chose A, the recommended one (orchestrator call, 2026-12-02, below).
- **Changed:** no Lab bar. The tab row renders only with a choice (admins: Theses · Review). New thesis and the allowance sit in the Lab home's title row at every width; on phones the allowance takes its own line. Guided/Advanced/Full is a compact "Detail" switch in the header of the block it changes: Latest run on a thesis, a single run's Outcome (a set has none), the composer's title row, and for admins "How it was calculated" on a thesis and a panel. Same cookie, no phone select. The thesis page drops New thesis, so Test again is its one primary action. The allowance also sits beside Run in the composer.
- **Rule** (his objection, generalised by the orchestrator to every navigation control): a navigation control with fewer than two options does not render, on every page: tab rows, segmented controls, selects and switchers. With one option the page title says where the reader is. A control that changes content sits next to the content it changes, never in a section's navigation. Lives in `design-system.md`, "Navigation"; held by `tests/navigation-choice.test.ts` (a one-item tab row or segmented control renders nothing).
- **Evidence:** the options investigation (station artifact `finance-frontoffice-lab-bar-options/options.html`, local) and the finance-frontoffice PR that ships the IA shell with option A.

**FV-30 · 2026-12-03 · rejected · `/markets/network`: signed-out sketch, Browse panel, page identity**
- **Words:** "a veremlho não está bom... não gosto da forma como está, tem que se fazer scroll tipotem que se repensado. e aliás deveria seguir o resto da identidade do website. esta página falta em algumas coisas de identidade do website. […] se eu nao tiver conta mostra assim tipo.... algo está muito mal aqui. […] basicamente a ideia é quando não tens conta, para nao poderes ter toda a data por segurança quando fazes zoom nao carrega as bolas com mais detalhe e tal. […] mas da forma que ficou é horrivel, nós nunca podemos dar isto como produto." Then: "temos que pensar em uma solução mais imaginativa de influenciar as pessoas a quererem criar conta. tipo nessa propria pagina por exemplo eles podem fazer search, imagina que esse nao está no grupo que foi carregado inicialmente. como é que se resolve isso? […] melhorar a experiencia para todos e não tornar algo chato que me faz querer mudar de website. tipo imagina poderia dizer só a zona onde está ou dar um range ou algo do genero, algo que continua a dar interesse de cotninuar a usar. algo que dê interesse a querer criar conta e ver o que acontece. uma experiencia premium."
- **Screen:** production `/markets/network` at desktop width. Signed in (admin): the bottom-left Browse card (Regions · Links · Groups) scrolls inside a short box. Signed out: dashed circles per region, companies in a sunflower pattern, and the paragraph "You are seeing a sketch: …".
- **Gist:** the signed-out "sketch" was never his intent: he asked for the same real map with deeper zoom levels withheld. A plain "Sign in to see all companies" wall is also rejected: signed out must stay a premium, curious experience that makes an account desirable (e.g. a searched company outside the loaded set still answers with its region or a range). The Browse panel must not need inner scrolling, and the page must follow the site's identity.
- **Also decided:** Atlas Pro is active for Pro, Premium and internal (admin) plans; Free sees only the current week (Notion spec updated the same day).
- **Rule:** no fake or schematic map for signed-out readers; locked depth is shown as something to discover, never as a wall or a long explanation. Lives in `docs/features/market-atlas-weekly.md` once the signed-out rework ships.
- **Evidence:** this session's investigation (ENG-232 comment of 18/10 vs `finance-backend` `app/atlas_weekly.py` `_signed_out_overview`).

## Orchestrator calls

Taken by the orchestrator under the founder's delegation, recorded so nobody mistakes them for his verdicts. The 2026-11-30 and 2026-12-01 calls shipped in PR #156, which he accepted as a whole (FV-17); none was confirmed individually. Change one by asking him, then record his answer as a verdict.

**2026-11-30**
- **D1–D5, information architecture.** Community deleted. One "Today": the header's market menu; `/dashboard` redirects to the watchlist and its sub-navigation is gone. "Alerts" points to `/models/alerts`. `/dashboard/research` lists saved AI research. The account menu has four destinations (Watchlist, Research, Alerts, Model Lab), each with a short line.
- **Status labels.** "Being built" only for a whole feature no reader has yet; "Empty" for data empty for this reader or query (`design-system.md`, "States").
- **The atlas Pro control** opens a PromptPanel dialog; the 30/11 state rule supersedes the October prototype's upsell card.
- **Unavailable chart indicators** are disabled controls with their reason in the tooltip, not a panel inside the chart.

**2026-12-01**
- **The company Signals tab is hidden** until signals are published, and returns by itself when they are (critic's proposal, put to the founder, not answered individually).
- **404 is an `error`** labelled "Not found", in red: the hourglass of `empty` would promise the page is coming.
- **Correlation is a direct link** to the network. Pairs, Sectors and Signals left the header and stay in the footer, the homepage and `/product`.
- **Ranking states are owned by the states unit.** Signed out and locked: [See plans] [Sign in] with "Weekly picks stay free."; one term, "ranking".
- **Watchlist direction A** over B (the critic's recommendation; B is in Git history at `481d47a`). The pinned panel stays, with the small-phone rule; desktop research links appear on hover and focus. One extra fix round, beyond the two-round limit, for phones under 380 px.
- **Account.** Clerk keeps Profile and Security inside our own tabs; no direct upgrade while `/pricing` has no checkout; "Pro has no checkout yet." dropped; Lab credits only where the Lab is open; signed-in account specs are opt-in.
- **Alerts.** Tone uses the contract's words (OK, Warning, Problem) in ink shapes with a legend line; the per-alert threshold is hidden until the backend stores the one in force; the "why" line is always visible, at most 14 words (it wraps to two lines on phones, accepted by the critic).
- **Backdrop.** Dark dim retuned to the lighter values now in `design-system.md`; Today and account tiles compact, with a static glyph; the blur drops only after two slow openings; animated canvases pause while a menu is open, except the homepage's (reserved path).
- **The `overlay` surface stays rankings-only** for now; the expanded chart's events notice drops the constellation band; the overlay is short enough to keep the ranking disclosure in the first viewport at 1440 × 900.

**2026-12-02** (on "vai como achares melhor", after he approved the IA shell: "segue … parece bom")
- **Model Lab top bar: option A** (FV-29). B (a sticky strip under the header) needs new motion code and a second floating layer; C hides what the setting does.
- **Model Lab plan, section 6: all eight recommendations.** The Lab lives at `/lab` and one execution is a "run" (`lib/model-lab/ia.ts`; `/models/*` redirected with 307 while reversible, and with a permanent 308 since the orchestrator made the rename final on 2026-12-02); hold-out stays off until Phase 3; the trial ledger keeps its planned scope; counsel before any external display; retention as planned; one integration branch; the tab row lists only collections with a backend.

**Still open for the founder:** whether the homepage adopts the backdrop's canvas pause; whether CI gets a signed-in test user with guaranteed cleanup. Self-serve account deletion was decided on 2026-12-01 (FV-21).

## Calibration set

For critics: compare a new screen with these before judging it. The captures are local station evidence under `artifacts/` and may be gone; the PRs and the descriptions above are the durable record.

| Kind | Screen | Founder's reason | Local evidence |
| --- | --- | --- | --- |
| Accepted | Company Financials and Fundamentals tabs, homepage, Rankings header | The target style, "em cores e organizacao" (FV-08) | The live site |
| Accepted | The integrated wave: watchlist A, locked ranking overlay, Today menu with backdrop, alerts, account | "está bastante bom", "honestamente está muito fixe" (FV-17, FV-18) | `artifacts/finance-frontoffice-redesign-integration-r1b-99a63af5/redesign-final/` |
| Rejected | Wave 1: `/screener`, `/markets`, `/signals`, the personal area | Long text, "slop website", invented states (FV-10) | `artifacts/finance-frontoffice-redesign-states-c43deac0/`, `…-redesign-nav-bdbfd997/`, `…-redesign-personal-ba7278f4/` |
| Rejected | Watchlist round 2 | "está tao boring": sort and chart lost (FV-14) | `artifacts/finance-frontoffice-redesign-personal-r2-polish-233a3562/` |
| Rejected | Locked ranking as a plain card | Not the official pattern; "cria mais variantes" (FV-14) | `artifacts/finance-frontoffice-redesign-states-r2-fix2-bbe2ac0b/` |
| Adjusted | Fundamentals with background washes | Washes read as haze (FV-07) | Not preserved |

**FV-31 · 2026-12-04 · direction · `/markets/network` signed out: same geometry, density instead of balls**
- **Words:** "as zonas continuam com o circulo estranho não? tipo deveria ter as geometrias estranhas que existe nos outros, tipo só assim é que o atlas se torna interessante. ter umas bolas gigantes a cores não é interessante de ver. não só isso como não faz sentido ter uma diferença visual tao diferente de algo sem conta e com conta. tipo como user a primeir pergunta que faço é se estou a ver a mesma coisa e se posso confiar no que vejo"
- **Screen:** the P5/P6 contact sheets (fixture regions drawn as near-octagons; signed-out companies placed by capitalisation rank inside a coarsened outline).
- **Decision:** asked to choose, he picked "Densidade, sem bolas": signed out shows the real region geometry, identical to signed in (irregular shapes, islands), and inside it the real density of companies as unnamed patches, with no company balls. Everything shown signed out is true, only less detailed; nothing invented moves after sign-up. Names live in search, the region strip and panels.
- **Rule:** signed out and signed in share one visual language and one geometry; a lower tier removes detail, never substitutes invented detail. Fixtures used for screenshots must have realistic (irregular) region geometry, so a contact sheet never shows shapes production would not.

**FV-32 · 2026-12-05 · direction · the whole Model Lab and Research: home, tab row, composer, thesis, run, compare**
- **Words:** "preciso da tua ajuda a reimaginar o ui do model lab do nosso website. não mete os standards do resto do webstie nem a identidade visual. em termos de features tem basicamente tudo o que poderiamos querer mas simplesmente não está bom nem para os mais iniciantes como também para os que tem mais experiência. começando por primeira imagem falta cores, falta interesse em querer poder comparar os que eu corri. e depois temos estas coisas no topo de tabs tipo que primeiro nao seguem as tabs que já temos estabelecidas noutras paginas de tickers e tal e depois tipo deveriamos ter esse tipo de tabs aqui? e depois falando da secção inteira da imagem 3, tipo está horrivel visualmente. não dá para perceber nada do que lá está. não há sense of priority. não segue a identidade criada nas outras paginas do website. tipo nem percebo se esta 4 imagem é suposto se tipo apenas imformações ou se sao configurações. depois nem vamos falar dos advanced ou full . cada um é mais confuso que o outro. tipo é suposto podermos isto ser mais completamente novatas ou super expert nisto tudo mas tipo meter assim como está é horrivel para todos. tipo aqui sim poderia ter tabs ou botoes de next and back ou outra coisa qualquer. não só para falar que a forma como é tudo apresentado é horrivel, tipo deveria ser mais facil de ler, de conseguir escolher configurações, de perceber as coisas. isto precisa de um redesign completo também... e uma coisa que me faz imensa confusao, a seleção de palavras. tipo a minha ideia quando criei isso era na ideia de ajudar facilmente a criar teorias mas parece que tem 0 relevancia e o contrário também acontece que eu mudo configurações e nao faz nada no texto. tipo em teoria faria sentido. depois a pagina de examinar o modelo de forma simples nem percebo porque é que existe e nao vai logo para o detalhado nem percebo a estupidez que existe entre os modos guided, full,... tipo retira e adiciona uns textos? para nao falar do design horrivel que nem segue a identidade e as cores e o texto e o layout. depois as runs em detalhe again estao horriveis de se olhar. não ajudam nada. também preciso de um completo reimaginar. a mesma coisa com o compare . basicamente é tudo o que tem a haver com model labe e research. as features estão lá. os dados estao lá no backend. mas no frontoffice está attroucious. aliás tipo o compare até diria que como está nem serve para nada. tipo não é suposto eu comparar coisas? estaria a comparar o que com o que está lá? é preciso pensar bem nisso. e depois no topo temos sempre estas Theses Models Review, tipo nem tem nada a haver umas com as outras. porque raio é que estao como tabs aí? deveriam estar integradas naas paginas ou aliás já estão no header, não? no today .... tipo olha a identidade nas ultimas imagems. isso sim dá vontade de querer usar o website"
- **Screen:** the live Model Lab (`/lab` home, Theses/Models/Review tab row, composer in Guided, Advanced and Full, checks block, sentence picker, thesis page, run of Dec 4, compare), set against the company Financials, Relationships, Events and Fundamentals tabs and the network atlas, which he named as the identity to follow.
- **Decision:** a full redesign, proposed first as a design canvas (four boards: Lab home, New thesis in steps, Thesis with its runs and report, Compare runs) before any code. Open questions for him are listed in the session's reply.
- **Rule (proposed, pending his review of the canvas):** the Lab follows the company-page identity (colour carried by marks, charts first, short copy); no depth modes that only add or remove text; the thesis sentence and the settings edit each other; a compare names what differs between the two runs and leads with that; no tab row of unrelated collections.

**FV-33 · 2026-12-05 · adjust · Model Lab redesign canvas, round 1**
- **Words:** "tipo está melhor mas eu acho que falhaste em muitas coisas. tipo falta montes de configurações possiveis para alguem que quer fazer experiencias a serio. tipo por exemplo associaste que só temos 4 tipos de possibilidade para treinar em benchmarks mas tipo e se nao temos?  e se tivermos a fazer 3 class models? já no ambo de identidade eu nao gosto de tudo a azul e branco e alguns verdes e vermelhos. tipo e o resto das cores? porque nao por titulos ou coisas relevantes com cores? e outras cores? e isto é em dark mode. ainda tens que pensar em light mode também. mais importante eu perferia que fizesses trabalho de orchestrador e lançasses agentes oopos medium para fazerem as analises de codigo e as analises que forem precisas para examinar o que fica a faltar no teu design. o que faz sentido. o que nao faz sentido. tipo por exemplo é suposto podermos treinar imensos tipos de modelos tipo eu seriamente não percebo o que é que a primeira imagem tem a haver com um modelo que quero treinar para ver quando é que ele é bom para eu comprar ou vender. nem sei o que cada botao faz. outro tipo de modelo que tinha pensado era para poder treinar modelos com base nas avaliações que temos dos stocks e com isso perceber se os numeros que metemos nas plataformas atuais fazem sentido, se seguem os modelos. mas depois também não percebo o que é que isso tem a haver com poder ter muitos carregados. tipo tem várias coisas que não fazem sentido e precisam de ser investigadas em frontend e quero que uses subagentes para isso. depois ai no frontend parece que nem tem configurações do 2 class, 3 class,... e certamente que deve haver muito mais"
- **Screen:** the four-board canvas of FV-32 (home, steps composer, thesis report, compare), dark only; set against the composer's "Signal families" chips, the research-score glyph and the Long term ranking page.
- **Decision:** direction kept ("está melhor"), round 2 required: investigate with sub-agents the full experiment surface (targets without a benchmark, 2-class and 3-class labels, every other setting), what each signal family does for a buy/sell model, a model kind trained on our own ratings, and a richer palette with light mode.
- **Rule (pending round 2):** the composer must expose every experiment the backend supports, with each control saying what it changes in the model; colour may mark titles and key elements, not only up/down; every Lab screen is designed in dark and light.

**FV-34 · 2026-12-05 · direction · Model Lab round 2 scope: built to grow**
- **Words:** "mas sim, podes já lançar a ronda 2. com a ideia de tudo o que vamos fazer. tipo "feature lab" poderá ser outra coisa se quisermos como outras que houver. ou pode fazer parte" · "mas é para dizer que a ideia é sempre paraa ir para lá do que já temos. ideia de termos que acresentar novas coisas, coisas difierentes de pensar,..." · correcting the orchestrator, who had read this as "add new ideas": "eu nao estou a dizer para construir novas ideia, estou a dizer que a pipeline e o frontend tem que estar prontos para crescer"
- **Screen:** none (scope for round 2, after the code investigation of the Lab's blocked options).
- **Decision:** round 2 designs the whole Lab we intend to build, with each option's availability shown honestly (available, coming soon, needs data, needs a decision). The pipeline and the frontend must be ready to grow: new experiment kinds, settings, features and result blocks must fit as data or plugins, without a redesign or a change across three repos. The Feature Lab may be its own surface or part of the Lab. Speculative "new idea" options added in round 2 are removed.
- **Rule:** a Lab screen is built from a structure that grows (a composer drawn from the capability catalogue, results drawn from blocks per task type), never hand-placed for today's options only; what is not built is shown honestly, never hidden and never pretended.

**FV-35 · 2026-12-05 · adjust · Model Lab redesign canvas, round 2: colour, length, universe, runs at scale**
- **Words:** "já agora proveito para dizer, tem atenção às regras de quantidade de palavras e isso tudo para design e depois diria para teres cuidado com as cores. parace nao tarda nada um show de palhaços com a quantidade de cor. mas isto para dizer que gosto imenso da direção de tudo. agora diria que depois a ideia seria converter no sistema da pagina de redesign que criaste iniclamente, ou rever o que foi feito de bom lá porque como eu disse antes, nao queremos paginas de scroll infinito e tal. um problema que notei de estranho tho nas tuas novas versoes, existe muitas vezes analises especificas para 6 ou 7 stocks. eu nao percebo o porque... tipo a nossa plataforma tem tipo 1000 stocks, a ideia acho que é poder fazer modelos para os sets que quiser, se quiser só analisar para apple, ou se quiser fazer de etf, ou se quiser fazer rotação entre stocks ou rotação entre stock com ouro ou outra coisa, ou só na área de tech ou só stocks portugueses,... temos inumeras possibilidades. e vejo também paginas a mostrar todas as runs e a comparar e tal. imagina que faço 500 runs no total? vai se comparar tudo? imagina que faço um modelo para ver se outperforma o s&p e outro para acidentes muito graves ou tentar ver quando exitste um rebounce, ou modelos para tentar ver o valor que seria justo para pagar pela empresa como undervalued ou overvalued,... existe inumeras possibilidades honestamente. servem todas para coisas diferentes. nao dá propriamente para comparar batatas com maças. um pode ser para tentar gerir profit/risco e outro só para medir risco"
- **Screen:** the round-2 canvas (24 boards × dark/light: home, composer, Feature Lab, results, models and panels).
- **Decision:** the direction is kept ("gosto imenso da direção de tudo"). Round 3 cuts colour back hard, holds the copy budgets, and moves the boards into the round-1 page system (one screen per state, steps and tabs instead of long stacked pages). The universe a model trades is an open choice over the whole platform (one stock, a hand-picked list, a sector, a country, ETFs, rotation across assets such as gold), never a fixed handful of tickers. Runs and models are organised by the job they do (beat a benchmark, catch a crash, catch a rebound, judge fair value, measure risk); a compare only pairs runs that answer the same question, and no page lists or compares every run.
- **Rule:** colour is a mark, not a theme: at most one family hue per element, titles and prose in ink, no screen that reads as many colours at once. No Lab page scrolls without end: a page is about one screen of content plus at most one fold, reached by steps, tabs or links. Copy budgets are checked by a test on every board, not by eye. The universe is a setting the composer draws from the catalogue. Compare and run lists are scoped to one question and scale to hundreds of runs (search, filter, group), never "all runs".

**FV-36 · 2026-12-05 · reject · Model Lab as implemented vs the official round-3 canvas**
- **Words:** "Desculpa lá mas o trabalho não foi feito bem.... A versão da esquerda está longe do modelo que tinhas construído inicialmente. O que é que aconteceu? E não foi a única página. São basicamente todas... Ainda pior vejo atras na conversa uns screenshotd que concordas te que estavam bons quando não seguiam o target goal que queríamos. Construiste a v3 para que se não a vais construir? Tens que meter reviewers independentes a avaliar...." · "Têm que usar as skills do adaptive agents... No \"não mostrar o que backend não tem\" não é bem assim.... Devia ser como as páginas dos tickers que têm being build no que é relevante"
- **Screen:** production `/lab` on his phone (one column of thesis rows with a single number, no per-thesis run strip, no legend or price stamp, no "Worth comparing", no "Start by job", "+5112.5% vs +3936.7%" beside "+51.1%" for the same run in Recent runs), set against the round-3 board "1.1 · Lab home".
- **Decision:** rejected as built. Every Lab page is reviewed against its round-3 board by independent reviewers using the team skills, then corrected to the board. The orchestrator's own screenshot approvals do not count as review.
- **Rule:** a page built from a board is accepted only when an independent reviewer, who did not build it, compares it side by side with the board and approves it. Rule checks (heights, word counts, hues) and CI do not replace that comparison. A board element whose data the backend does not serve stays in its place at its final size as "Being built" (components/stocks/research/BeingBuilt.tsx), as on the ticker pages; it is never dropped and never replaced by a small tag. Values are checked once against production-shaped data, so a unit error cannot pass on fixtures alone.

**FV-37 · 2026-12-05 · decision · Model Lab: what the corrected pages serve and show**
- **Words:** answers to four questions after the independent review of FV-36: Pro sees the checks "Sim, como no board"; on explainer charts with made-up data, "Constroi is gráficos e tudo isso. Podes testar com fatos inventados. Mas na versão que vai para prod se não existem dados para isso então não vais inventar"; "From the Dec 4 run" reuses "Todas as definições"; backend gaps go to "Linear + backend". Also: "A autorização do merge continua. Nunca para de existir."
- **Screen:** the five fidelity reviews (Home/Runs, Composer, Results, Models/Panels, Feature Lab) against the round-3 boards.
- **Decision:**
  - The Pro plan receives the run checks as the board shows them, and only the luck block stays "Locked · plan", drawn at full size without values (ENG-352).
  - Every chart and block on the boards is built. Fixtures and tests may use made-up facts, but production never shows invented values. Where data is missing, the element is "Being built" in place.
  - "Test again" from a run reuses all of that run's settings and retrains (ENG-354).
  - Missing backend data is recorded as [Gap] issues and built in finance-backend behind flags, readers first: ENG-351 (points ahead, luck range, model and horizon per run), ENG-353 (full feature catalogue with source, "Used by"), ENG-355 (panels API, today's calls).
- **Rule:** "Being built" is the Lab's word for an element whose data is not served, at the element's final size. Small "Not yet" or "Needs data" tags do not replace a board element. Sample data appears only in fixtures and tests, never as a production value.

**FV-38 · 2026-12-06 · correct · Model Lab Wave 1: content the boards left out, depth modes, and backend gaps**
- **Words:** "Como assim tiramos o "auditoria de fuga de dados (leakage audit) e a linha temporal de timing"? Tipo isso não é conteúdo? O seletor Guided/Advanced/Full é para sair completamente... É estupido existir o que é para pessoas mais advanced ou conhecedoras no tópico tem que ser bem implementado visualmente para poderem trabalhar bem como os novatos." · on the backend gaps: "tem que ter mais cuidado porque parece me que muitos dos dados são usados para páginas como tickers e isso. Significa isto que tem que pensar sobretudo no uso de dados e pipeline de forma escalável, usável para todas as partes. Não cries sítios novos só para coisas específicas. Pensar em grande primeiro como já fazemos para muitas coisas e o frontoffice fica dependente disso"
- **Screen:** the Wave 1 report after PR #220, where the round-3 run report no longer drew the leakage audit or the timing track, and the thesis page still had the Guided / Advanced / Full switch.
- **Decision:** the leakage audit and the timing track return to the run report as content, designed in the round-3 identity. The depth switch is removed everywhere. The backend gaps (REQ-043 to REQ-058) are reviewed for one scalable data model shared by the ticker pages and the Lab before any is built.
- **Rule:** a board that leaves out served content does not remove it: content the platform serves stays on the page, designed so an expert can work with it and a beginner can read it, in one reading for everyone (no depth modes). A backend gap is built as part of the shared data model and pipeline that other pages can use, never as a route made for one page.

**FV-39 · 2026-12-06 · correct · Model Lab Wave 1b: where the leakage audit, the timing track and the expert tables live**
- **Words:** "É preciso fazer uma avaliação no design. Não se pode simplesmente \"tentar meter\""
- **Screen:** the Wave 1b run report, where the leakage audit and the timing track came back on a new "Leakage and timing" tab that no round-3 board draws, still over the FV-35 length limit when the audit is fully served, and where removing the depth switch left the former Full-only tables (bootstrap, folds, drivers, bins, rows at each step, hashes, envelope facts, settings) drawn nowhere.
- **Decision:** content that does not fit the boards is not squeezed in by the builder. It goes through a design evaluation first: inventory of the served content, options drawn in the round-3 identity, critique, and a recommendation the founder decides on, before implementation.
- **Rule:** a builder never invents information architecture (a new tab, page or fold) to make content fit. When served content has no place on a board, or a board's place breaks a length limit, the unit stops and asks for a design evaluation; the result becomes a board before it becomes code.

**FV-40 · 2026-12-06 · decision · Model Lab run report: the C2 design evaluation (evidence pages under Checks)**
- **Words:** on the structure (C2 evidence pages under Checks, B one "Evidence" tab, A two new tabs): "Como acharem melhor" · on the audit verdict the backend does not serve: "Vejam se nos registos já existe algo sobre isso e adicionem a coisas a fazer. Não vale a pena deixar para depois" · on the planted future input never caught at horizons of 10 days or more: "Faz melhor research nisso por favor. Porque é que é diferente para um interval de 10 ou mais?" · on Checks running about 48 px over the length limit at 390 px: "Procura formas de mudar para ecrãs mais pequenos. Não vamos retirar informação possivelmente útil porque o ecrã é mais pequeno. A forma como se vê em ecrãs maiores e menores são simplesmente diferentes e tem que se aceitar isso"
- **Screen:** the C2 boards (Checks with "All evidence ›", the "Placebo and leakage" evidence page as served at horizon 10 and with the planted input caught, the same pages at 390 px in dark).
- **Decision:**
  - The orchestrator's recommendation, C2, is taken: the four round-3 tabs stay, each Checks row opens its own evidence page, an "All evidence" index lists them, the audit is a Guards row and the timing track goes on Worst fall.
  - The audit verdict is built now, not left as a later gap: the records already reserve it (backend `checks.placebo`, unit B4.1, "the same family shape… the policy gets the list and thresholds in a new version").
  - The planted-input limit at long horizons is researched before any state is drawn for it.
  - Small screens get their own layout for the same content. Nothing is removed from a phone because the screen is smaller.
- **Rule:** a phone layout may differ from the desktop layout (order, stacking, disclosure, paging), but it carries the same information; a length limit is met by re-laying the content for that screen, never by dropping content from it. A measured limit of the platform (a guard that cannot see something) is investigated and fixed at its source before the interface is designed around it.

**FV-41 · 2026-12-06 · correct · Model Lab run report: phone Checks, the Checks tally and the audit thresholds**
- **Words:** on P2 (segments) or P1 (one scroll) for Checks on phones: "Tem que investigar bem como fazer..." · on replacing the board's "5 of 8 hold" with three family counts: "Investiga melhor isso. Vai como a investigação aceitar. Já disse varias vezes que a ideia é ter o backend e o front-end bem. Não deixes coisas para depois" · on the skill-retained threshold for the input-delay test: "Manda o agente de fable fazer essa investigação" · on the placebo alpha and "Unclear" for low retention: "Vai para as mesmas analises e investigações"
- **Screen:** the P2 phone sheet (Checks in five segments, one card at a time) and the phone evidence pages, with four questions put to him.
- **Decision:** none of the four is his to pick from options. Each is investigated in depth (Fable for the statistics; prior art, evidence and the served data for the layout and the tally), and the investigation's answer is built, in the backend and the frontoffice together, with nothing left for later.
- **Rule:** a question of method or layout reaches the founder only after an investigation has answered it with evidence; the orchestrator does not hand him a choice between options it has not researched. When the right answer needs the backend to serve something new, that backend work is part of the same unit, not a later gap.

**FV-42 · 2026-12-06 · correct · Orchestration: finish the running units before starting new ones**
- **Words:** "Preferia que não mandasses fazer esse e fica trabalho para depois. Preferia que os que já estão a correr acabassem" · on the Fable investigation: "Garante só que as investigações do fable são registadas mas pode continuar" · on the context running out: "Estamos a ficar sem tokens garante que as coisas estão todas muito bem registadas para quando tivermos que passar a continuação depois para outros chats"
- **Screen:** the status update where, after the Fable thresholds decision, the orchestrator started a new builder for the placebo suite v3 engine (ENG-375) while four units were still running.
- **Decision:** the placebo v3 builder was stopped and its uncommitted work discarded. Placebo v3 (unit F in `docs/design/run-report-checks/HANDOFF.md`) is left for later, with its decision recorded in `fable-thresholds/FABLE-THRESHOLDS.md` and on ENG-375. The running units are finished first: the bundle gate, frontoffice Checks (WAVE1B), the frontoffice step-3 readers, and the ml-lab pin in the orchestrator.
- **Rule:** while units are running, the orchestrator does not start new ones; it brings the running units to merge first. Every investigation and decision is recorded in durable places (the repository, Linear, Notion) as soon as it lands, so a later chat can continue from the records alone.

**FV-43 · 2026-12-06 · direction · Header menus: the switch, the account card on phones, and sign out**
- **Words:** on switching from Today to the account menu: "tipo simplesmente quando carrego no outro dropdown, só muda as coisas... podia ter tipo uma animação do tipo subia para cima" · "pensa no futuro, na versao para manter. pensa em ser escalavel se um dia fossemos para adicionar mais dropdowls lá" · on the account menu at 390 px: "em telemovel não gosto da forma como temos [...] a parte do texto em cima com o manage account fica estranho nesse tipo de formatos. deveria ser repensado. outra coisa, para todos os tipos de ecrãs. não se deveria ter ai o log out... ingfluencia ou pode se carregar sem querer para dar log out. isso deveria estar dentro do managed account"
- **Screen:** the Today and account menus open over a page (desktop), and the account menu on a phone (eyebrow, email in mono on two lines, Manage account and Sign out).
- **Changed:**
  - **Switch motion.** The panel measures the menu in view (`--menu-height`), so a switch resizes it smoothly and a longer menu never clips at the old fixed ceilings. The open menu rises a little and fades, and the new menu's cards rise in, intro first. Reduced motion keeps a short crossfade with no travel and no wait. A switch is not a closing and an opening: the backdrop, the canvas pause and the phone scroll lock hold.
  - **Sign out** left every header menu, including the phone ticker menu. It sits in the account page's title row.
  - **The account card on phones** is a row like the destinations under it: the viewer's mark (as the header trigger draws it), "Manage account", the address as a one-line description. Tablets and desktop keep the card, without Sign out.
- **Rule:**
  - A menu is data in `components/header-menu/header-menus.ts`. Motion values are the `--menu-*` tokens on `.site-header__dropdowns` (`app/globals.css`, "menu switch").
  - No session-ending action sits in a navigation menu; it lives on the account page.
  - Held by `e2e/header-menu-switch.spec.ts`, `e2e/header-account-menu.spec.ts`, `e2e/account-page.spec.ts` and `tests/header-menu.test.ts`.
- **Evidence:** finance-frontoffice branch `codex/header-menu-switch-b7c94492`. Frames at 0–400 ms in both themes, on desktop and phone, are in the task's artifacts (not in Git).
- **Verdict on the result:** accepted after the frames and a local run: "está otimo" (2026-12-06).

**FV-44 · 2026-12-07 · rejected · Model Lab home: the title that announces the page**
- **Words:** "poiss primeira coisa temos que parar com estes titulos estupidos tipo. eu já sei em que pagina cliquei... não preciso de uma coisa a anunciar."
- **Screen:** production `/lab` at desktop width: the "Model Lab" eyebrow over the display title "Your theses", then the counts line ("6 theses 8 runs ✓ 0 kept") with a dashed "Being built" box at its right end and "Chance range · Being built" in the legend.
- **Gist:** a page does not announce itself; the reader knows which page they opened.
- **Changed:** the Lab home draws no eyebrow and no display title. The counts line and the coins open the page. The `h1` stays in the document for screen readers and the compact header (`sr-only`).
- **Rule:** a destination the reader opened from a menu does not open with a display title naming itself; the first thing on the page is content. Applied to the Lab home; the other Lab pages follow as each is reviewed (ENG-347). Lives in `design-system.md`, "Navigation".
- **Evidence:** finance-frontoffice branch `claude/nifty-hypatia-xvldkz`.

### 2026-12-07 (quarterly or annual statements)

The words below reached the builder through the coordinator, translated into English; his original Portuguese is in the orchestration thread and should replace these translations. Numbers are `FV-??` on this branch and are renumbered against `main` before merging.

**FV-?? · 2026-12-07 · adjusted · split-year bars (variant C of the quarterly exploration)**
- **Words (translated):** "I really like the idea, but it has to be thought through: it is very hard to read the differences between quarters. It is good for comparing the same quarter across years, so I'd say it works well in YEAR mode. But without the legend — find a way to have no legend. By colour or shading, and when I hover it highlights the same quarter in the other years and says the amount and which quarter it is."
- **Screen:** variant C, Free cash flow on Fundamentals (each year's bar split into four shaded quarters, with a Q1–Q4 key under the chart).
- **Gist:** keep the year bar made of its quarters as the Years view; drop the key; tell quarters apart by shade; hovering a quarter highlights that quarter in every year with its amount and name.
- **Changed:** round 2 of the exploration (`?qv=1`): legend-free split-year bars, cross-year highlight on hover, focus and tap.
- **Rule (pending his review of round 2):** an encoding is read where it is drawn (on the bar or on hover), not from a separate key, when the chart can carry it.
- **Evidence:** branch `codex/quarterly-design-7a50ef08` (local), round-1 and round-2 screenshots in the task's scratch (not durable).

**FV-?? · 2026-12-07 · rejected · a Years/Quarters switch on each chart (variant B)**
- **Words (translated):** "I don't like having a button on each chart."
- **Screen:** variant B, each chart card with its own Years/Quarters control.
- **Gist:** one period choice per page, not one per chart.
- **Changed:** variant B deleted from the prototype.
- **Rule:** the statement period is chosen once for the page.
- **Evidence:** same branch.

**FV-?? · 2026-12-07 · adjusted · one page switch (variant A) beside the unit switch**
- **Words (translated):** "In theory good, but we have two buttons [Years/Quarters next to $B / % growth]; it has to be rethought how both can live on the page and look right." · "I think growth is not working for every chart on the page."
- **Screen:** variant A, the page's Years/Quarters switch above Revenue's own $B / % growth switch.
- **Gist:** the page-level period is right in principle; the period choice and the unit choice must be arranged so both read well; growth should not work for one chart only.
- **Changed:** round 2 shows two arrangements and a growth audit.

**FV-?? · 2026-12-07 · direction · quarters over long histories**
- **Words (translated):** "Imagine 15 years: we cannot have 15×4 bars in a single chart. Too much. Think how it can be shown properly — a scroll or some other more interesting way. Think, iterate and show."
- **Screen:** variant A in Quarters, ten years drawn as 40 bars.
- **Gist:** a quarterly series of 60 bars in one chart is too dense; find a readable treatment (scroll or better) and show options.
- **Changed:** round 2 shows three treatments at 15 years.
- **Rule (pending):** a chart never draws more bars than its width can label; long series are windowed, folded or split.

**FV-?? · 2026-12-07 · rejected · growth as an annotation instead of a chart (round 2, `qc=annotate`)**
- **Words (translated):** "I don't like it, at least the way you did it, because there is a difference between seeing the number and seeing it in the chart like this [the existing % growth bar chart: bars above and below zero, red negatives]. You feel a completely different dynamic. At most you could think of a line… but even so? Because I'd also like to investigate whether this kind of thing could be seen as a logarithm, or a derivative, or another way — to see whether it is growing at a steady rate or not, whether it is only keeping up with inflation… interesting information."
- **Screen:** round 2, Revenue in Years with growth as a row of labels under the split bars and no unit switch.
- **Gist:** growth keeps its own chart; labels do not replace it. Explore other lenses of the same series: log scale (steady rate), growth line, against inflation.
- **Changed:** round 3 renders the lenses for Revenue and two ways to pick one.
- **Rule (pending):** a derived reading of a series (growth, rate, real terms) is drawn as a chart, not reduced to numbers beside another chart.

**FV-?? · 2026-12-07 · adjusted · quarters window with an overview strip (round 2, `qm=window`)**
- **Words (translated):** "Can be interesting but it has to be well made, and with the idea we used on the Today pages: if we are beyond the tier's limits, show fake data behind, blurred, with the tier pop-up in front."
- **Screen:** round 2, Quarters mode, 20 quarters in view with a brush strip under the chart.
- **Gist:** keep the window; finish it (labels, handles, drag, wheel, keyboard); history beyond the plan's window uses the Today pages' locked preview: fake data, blurred, with the tier PromptPanel in front.
- **Changed:** round 3 finishes the window and reuses the locked preview.

**FV-?? · 2026-12-07 · rejected · free cash flow as stacked quarters with net ticks (round 2, Years)**
- **Words (translated):** "Has to be much better thought through. I understand nothing of what is there."
- **Screen:** round 2, Free cash flow in Years: each year's bar a diverging stack of four quarters with a tick at the year total when a quarter is negative.
- **Gist:** a series that can go negative is not drawn as a diverging stack; start from the year's figure and which quarters added or took away.
- **Changed:** round 3 compares grouped quarters, a bridge on the selected year and plain year bars.
- **Rule (pending):** quarters are stacked only when they are all on the same side of zero.

**FV-?? · 2026-12-07 · adjusted · the hover read-out on Revenue's split years (round 2)**
- **Words (translated):** "I think that is the idea, yes, but I want none of this [the footer chip 'Q4 FY2019 $30.8B +4% on Q4 FY2018 · Worked out: the year less Q1 to Q3']. Think better."
- **Screen:** round 2, Revenue in Years with Q4 highlighted across years and a read-out chip under the chart.
- **Gist:** keep the shaded quarters and the cross-year highlight; no footer chip or sentence; the hovered values appear on the highlighted bars and a short label near the pointer names the quarter.
- **Changed:** round 3 moves the read-out onto the chart and strengthens the quarter shades.
- **Rule (pending):** what a hover reveals appears where the reader is looking, not in a separate line.

**FV-?? · 2026-12-07 · adjusted · free cash flow as a quarter-by-quarter bridge (round 3, `fcf=bridge`)**
- **Words (translated):** "Quite interesting, but I'd prefer this to have the style we are going to use for the rest, which shows everything by quarters."
- **Screen:** round 3, Free cash flow in Years: plain year bars with a four-step bridge of the selected year beside them.
- **Gist:** free cash flow uses the same visual language as Revenue in Years (year bars made of their quarters, tonal steps, cross-year highlight); negatives are solved inside that language, not with another device.
- **Changed:** round 4 draws free cash flow with the split-year bars and compares a diverging stack with quarters side by side.
- **Rule (pending):** one visual language for every flow chart in Years mode.

**FV-?? · 2026-12-07 · accepted · the quarters window at the plan's edge (round 3)**
- **Words (translated):** "It's good. It is exactly what we want."
- **Screen:** round 3, Revenue in Quarters, signed out: the window dragged before the plan's first quarter, made-up bars blurred behind, the tier prompt in front, the locked part of the strip dimmed.
- **Gist:** the finished window and its locked edge are accepted.
- **Exception to "No fake values next to a real ticker" (playbook, "Locked previews and data safety"):** granted for locked statement history beyond the reader's plan window, within these limits: the bars carry no labels, values, dates or axis of their own; they are generated in the browser from a fixed seed; nothing is requested from the API for them; they are blurred, hidden from assistive technology and inert; their count comes from the plan window definition, never from the real history.
- **Changed:** round 4 only fixes the phone layout (prompt below the chart) and derives the count from the plan windows.

**FV-?? · 2026-12-07 · rejected · lens tabs inside the Revenue chart (round 3, `lc=tabs`)**
- **Words (translated):** "It's horrible. We don't want it like this… it doesn't all need to be in the same block, you can think of creating new blocks. Think carefully about how a user wants to see things."
- **Screen:** round 3, Revenue with tabs $B · % growth · Pace · vs inflation in the chart's header, Pace drawn on a log scale with a caption.
- **Gist:** growth, pace and inflation are not modes of one chart; each answers its own question in its own block, composed like the chapters' existing side cards.
- **Changed:** round 4 renders two block compositions for Revenue.
- **Rule (pending):** one idea per block; a block reads alone in three seconds with a headline in words; no tab strips and no instructional captions.

**FV-?? · 2026-12-07 · rejected · the locked quarters window on phones (round 4, `qlock=1`, 390 px)**
- **Words (translated):** "It's horrible. You have to make it better for phones."
- **Screen:** round 4, Revenue in Quarters, signed out at 390 px: the prompt card under a squeezed chart, the blurred bars narrower than the real ones, the strip's caption wrapping onto two lines.
- **Gist:** on a phone the chart keeps its full height and its own bar spacing; the locked part is a blurred stretch of the same chart with a small lock chip; the prompt opens only when the chip is tapped; the strip's line never wraps. The desktop locked window stays as accepted.
- **Changed:** round 5 draws the phone lock inside the chart and opens the prompt as a bottom sheet.
- **Rule (pending):** on a phone a lock never takes more room than the content it hides.

**FV-?? · 2026-12-07 · rejected · free cash flow quarters side by side within each year (round 4, `fl=side`)**
- **Words (translated):** "I still don't understand. How does that make sense? Does it reset every year?"
- **Screen:** round 4, Free cash flow in Years: four tonal quarter bars per year, Q1 below zero and Q2 to Q4 rising every year.
- **Gist:** a rising run inside every year reads as a counter that resets; a tonal ramp suggests accumulation, which is wrong for signed values. Years mode shows one bar per year (red when negative) with the quarters on hover or tap; Quarters mode shows one continuous series in one colour.
- **Changed:** round 5 replaces the split years for free cash flow and makes the fixture's quarters irregular, as real discrete quarters are.
- **Rule (pending):** no tonal ramp inside a year for a value that can go below zero.

**FV-?? · 2026-12-07 · rejected · the Pace card (round 4)**
- **Words (translated):** "You have to think about how to do this properly. Is this what we want to show? Is this how we want it for the future?"
- **Screen:** round 4, Revenue, the Pace card: "Slowing" over two bars, since 2011 and the last three years.
- **Gist:** two bars in a small card is not an answer; growth over time horizons must be a pattern that scales to every metric and comes from the pipeline.
- **Changed:** round 5 checks how other research sites show growth by horizon and folds the rates into the Growth block.

**FV-?? · 2026-12-07 · accepted · free cash flow as year bars with the quarters on hover, one series in Quarters (round 5)**
- **Words (translated):** "Looks good to me."
- **Screen:** round 5, Free cash flow: one bar per fiscal year (red when negative) with the year's four quarters in a tag above the bars on hover or tap; in Quarters one continuous series in one colour with light year lines.
- **Gist:** closed. A value that can go below zero is drawn without a tonal ramp inside the year.

**FV-?? · 2026-12-07 · rejected · a lock chip that opens a bottom sheet on phones (round 5)**
- **Words (translated):** "We are always supposed to use the pop-up panel. If we don't like it, you change how it works for smaller screens. It always has to use the same format. We can't go changing case by case, because then it's a mess to maintain and it doesn't scale."
- **Screen:** round 5, Revenue in Quarters at 390 px: blurred locked bars with a chip "Free account: 5 years" that opened the prompt as a sheet.
- **Gist:** the PromptPanel is the only locked/invite surface; small areas get a compact form of the same panel, decided once inside the component, never a per-page chip or sheet. His suggestion: over the blurred bars, the panel's own network-and-lock visual, the line "Free account: 5 years" and the Create account button under it.
- **Changed:** round 6 adds a container-size rule to PromptPanel and removes the chip and the sheet.
- **Rule:** one PromptPanel format everywhere; small containers are handled inside the component.

**FV-?? · 2026-12-07 · rejected · growth rates by horizon as a table under the growth bars (round 5, `gr=table`)**
- **Words (translated):** "Think better. Imagine a company already has data since 1990, are you going to put 'since' that? And if the currency changed? You have to do things properly. And a little table underneath doesn't improve it and makes it ugly."
- **Screen:** round 5, Revenue's Growth block: the yearly growth bars and a table of 1/3/5/10-year and since-2011 rates, as reported and after inflation.
- **Gist:** fixed horizons only (never "since <first year>"); the design must hold for 35 years of history and for 3, and stay right across a change of reporting currency; it stays visual, no table.
- **Changed:** round 6 draws a rolling trend and inflation on the growth chart itself and marks currency breaks.

**FV-?? · 2026-12-07 · adjusted · Growth as one chart: bars, a 5-year trend and an inflation line (round 6, `gi=line`)**
- **Words (translated):** "It could be good, but it has to be done well."
- **Screen:** round 6, Revenue's Growth block: yearly growth bars, a solid 5-year trend line, a dashed inflation line, a currency-change mark, a window over a strip for long histories.
- **Gist:** the direction is accepted; the execution must be finished quality (labels that cannot be confused, hierarchy, a y reference, one read-out, edge cases).
- **Changed:** round 7 polishes the chart and adds the edge cases and Quarters mode.

**FV-?? · 2026-12-07 · accepted (provisional) · PromptPanel's small form by container width (round 6)**
- **Words (translated):** "Looks good." He will judge it live later.
- **Screen:** round 6, the quarterly locked window at 390 px: the panel's own constellation and lock reduced, "Free account: 5 years", the Create account button, over the blurred bars.
- **Gist:** one PromptPanel format at every size, decided inside the component; provisional until seen live.
- **Changed:** round 7 also replaces the desktop chip on a small locked stretch with the small panel.

**FV-?? · 2026-12-07 · rejected (repeat) · a legend / read-out row above the Growth chart (round 8)**
- **Words (translated):** "I told you I didn't want this... it doesn't look good visually."
- **Screen:** round 8, Revenue's Growth block: a row above the plot naming the series at rest and filling in "FY2020 Growth −7.3% · 5-yr +1.6% · Infl. 1.2%" on hover.
- **Gist:** this repeats the round-1 verdict: no legend; colour names the series and hover shows the value. A read-out row is a legend by another name.
- **Changed:** round 9 removes the row; the two lines get small direct labels in their colours, and hover/tap uses the Revenue chart's label above the column. The coordinator also set the trend to the 3-year compound rate, with the header word read from the line.

**FV-?? · 2026-12-07 · clarified + decided · legends, values and the trend line on the Growth chart (round 9)**
- **Words (translated):** "It can have a legend saying what the lines are. What I don't want is the numbers there. I want the numbers to appear where I hover, or where I tap on phones." / "And why is the dashed line behind the bar?" / "Take out the trend line." / "If you take out the trend line, then don't put a legend just for inflation."
- **Screen:** round 9, Revenue's Growth block: bars, a 3-year trend line and a dashed inflation line drawn behind the bars, each named by a direct label; values in the hover label.
- **Gist:** a legend that only names series is allowed; values never sit in a legend or a read-out row, only at the hovered or tapped mark. A line that carries meaning is drawn over the bars, not behind. The trend line goes. With a single extra series, no legend: one direct label names it. This corrects the round-9 rule, which banned names-only legends.
- **Changed:** round 10 removes the trend line, draws inflation over the bars with a halo, names it with one direct label, and reads the header word from average growth (last 3 years against the 3 before; quarters: last 4 against the 4 before).

**FV-?? · 2026-12-07 · rejected + question · the in-plot "Inflation" label (round 10)**
- **Words (translated):** "I don't like having the word in the middle of the chart... maybe put a legend." / "Would showing something like a difference between growth and inflation be relevant?"
- **Screen:** round 10, Revenue's Growth block: growth bars, a dashed inflation line over them, named by the word "Inflation" placed inside the plot.
- **Gist:** no words inside the plot (beyond clipped values and the currency tag); a names-only legend under the title is the way to name series, even for one extra series (this overrides "no legend just for inflation"). The coordinator answered his question yes: growth after inflation, (1+g)/(1+i)−1, is the meaningful figure.
- **Changed:** round 11 shows two options: A, the line with a legend and "after inflation" in the header and hover label; B, two-tone bars split at inflation, no line.

**FV-?? · 2026-12-07 · accepted with changes · two-tone growth bars split at inflation (round 11, option B)**
- **Words (translated):** "I really liked the idea of B." Negative growth has to be thought through better, and he asked for economic advice so that nothing misleads.
- **Screen:** round 11, Revenue's Growth block, option B: bars light up to the year's inflation and full above it, a tick where inflation sat above a short or negative bar, the legend "Inflation · Above inflation".
- **Gist:** the split-bar idea stays; every case (below inflation, negative growth, deflation, very high inflation, no price series) needs one consistent, honest rule.
- **Definitions adopted (coordinator, with economic advice):**
  - One rule for every year: the bar is reported growth; a short dark tick marks that year's inflation on every bar; the distance from the tick to the bar's end is the change after inflation.
  - Above inflation: light up to the tick, full tone above. Positive but below inflation: light bar; the gap from its top to the tick is a quiet hatched "Below inflation" area in the negative colour family. Negative growth with positive inflation: red bar below zero and the same hatched area from zero up to the tick. Deflation: the tick sits below zero; positive growth is full tone from the tick up; negative growth is a red bar and the hover label says it in words. Within 0.5 points of inflation: no sliver, the label says "In line with inflation".
  - After inflation = (1 + g) / (1 + i) − 1, never a subtraction; never called "real growth". All growth figures show one decimal.
  - Inflation is consumer prices in the reporting currency's area, averaged over the fiscal year. Above 10% it is not adjusted for ("High inflation: not adjusted", plain bar). No price series for the currency: plain bar, no legend.
  - No bar (open circle, reason in the label): prior year zero or below; reporting currency changed; fiscal year not 12 months.
  - Header word on growth after inflation: median of the last 3 years against the median of the 3 before; dead band the larger of 1.5 points and a quarter of the earlier median; "Growing faster" / "Steady" / "Growing slower", or "Shrinking" when the recent median is below zero; no word with fewer than six valid years or a non-comparable year among them.
  - Legend names only: "Up to inflation", "Above inflation", "Below inflation" (the last only when drawn). The method sentence sits behind an ⓘ, not in the card.
  - Free cash flow keeps no growth block; dividends will reuse this block later.
- **Changed:** round 12 implements these definitions as one version and fixes the fixture (no fall beyond −100%).

**FV-?? · 2026-12-07 · accepted · the Growth block against prices (round 12)**
- **Words (translated):** "The view is good now."
- **Screen:** round 12, Revenue's Growth block: two-tone bars split at a dark inflation tick on every bar, the hatched "Below inflation" area for a shortfall, the names-only legend, "after inflation" and the pace word in the header, the method sentence behind an ⓘ.
- **Gist:** the definitions adopted in round 11 are accepted as drawn. What follows is polish, not a new direction.
- **Coordinator decision (recorded as the coordinator's, not the founder's):** the true value above a clipped bar stays, and it is the only number inside the plot. Every other value appears only in the hover or tap label.
- **Changed:** round 13 polishes the block: a two-line header on phones with no line ending on a separator, short legend names on phones, the hover label in a reserved band at the top of the plot with a thin leader to the column, words for falling prices in the label, a quiet dashed tick for high inflation, the reason for a missing pace word in the ⓘ, a stronger light tone and the latest bar highlighted again. The accepted design is written up as `docs/design/quarterly-view-spec.md`.

**FV-?? · 2026-12-07 · coordinator decision, pending the founder's confirmation · "Years only" for companies with no quarters**
- **Decision (the coordinator's, not the founder's):** a company with no quarterly rows shows the mark "Years only" in place of the Years/Quarters control, not "Reports yearly". Half-yearly reporters exist, and the feature store only knows annual and quarterly periods, so "Reports yearly" could state something false; "Years only" is already the wording used for chapters without a quarterly view. When the quarterly read fails, the page shows neither the control nor a mark.
- **Changed:** `PeriodControl` and `quarterly-view-spec.md`, section 1.

**FV-?? · 2026-12-07 · coordinator decision, pending the founder's confirmation · reason words on a quarter's growth**
- **Decision (the coordinator's, not the founder's, after a critic's "fix first"):** in Quarters, a quarter with no growth bar names its reason in quarter words; the annual words stay as they are. `transition` → "Fiscal calendar changed" (the feature store sends it for a fiscal year not 12 months and for quarters more than 20 days apart); `negative-base` → "Year-ago quarter zero or below"; `after-transition` → "Follows a calendar change"; `first` → "First year of quarters"; before the plan → "Year-ago quarter not on your plan". "Definition changed", "Reporting currency changed" and "Not comparable" read correctly on a quarter and are kept. A served `first` stays first on a plan-cut history (the feature store saw the full history); only a quarter with no served row and nothing a year back on the plan reads "Year-ago quarter not on your plan". A value across quarters of different lengths adds "14 weeks vs 13" to its label.
- **Changed:** `QUARTER_REASONS` and `reasonWords` in `lib/revenue-growth.ts`, used by `GrowthChart.tsx`; `quarterly-view-spec.md`, section 4, "No bar".
- **Evidence:** finance-frontoffice PR #234 (branch `codex/fo-qg-e12c887e`).
