# Design research, 2026-11-30

After the founder rejected the first redesign wave on 2026-11-30 (long explanatory copy, invented state components; [FV-10](../founder-verdicts.md)), and asked that our agents become "os mais profissional que existe em design de websites, human behavior para produto, estudo de produto" ([FV-11](../founder-verdicts.md)), the orchestrator ran four researchers in parallel. Each one was a read-only Claude agent with the same brief, below. Their reports drove the copy budgets, the PromptPanel-only state rule, the site-wide copy lint, the three catalog skills and the review loop in the [playbook](../playbook.md).

These are the reports as written, preserved here because the originals lived in a temporary directory. They contain proposals that were later decided differently; each report starts with a note of what changed. Runtime truth is [`design-system.md`](../design-system.md).

| Report | Track | Its main conclusions | What we adopted |
| --- | --- | --- | --- |
| [01 · Skills](01-skills.md) | Skills for UI and product design; how teams get agents to design well | Our four generic skills pushed the wrong way and covered nothing on copy, reuse or states. Choose the mode (Operate/Read/Persuade) before the style. A separate critic is the proven lever. Founder corrections must become written rules. Don't install the big packs. | Three Vesconte skills (builder, writer, critic) in the catalog; generic skills demoted; critic separate from builder |
| [02 · References](02-references.md) | Design systems, finance products, reference galleries | Every mature system already uses PromptPanel's anatomy. The surface follows the trigger. Copy must not explain the company. Render order loading → error → empty → content. Scores are a glyph plus a value. | PromptPanel as the only state pattern, its surfaces, the copy catalog, render order. Not adopted: a paid gallery ([decision](reference-libraries-decision.md)) |
| [03 · Behaviour and writing](03-behaviour-writing.md) | How people read, cognitive load, behavioural finance, UX writing, AI slop | People scan; concise text is far more usable. Never write about the page, the product or the build. Red, price charts and frequency change investor behaviour. No engagement tricks. | Word budgets, banned phrases, the finance presentation rules, the critic's fast-read tests |
| [04 · Product and process](04-product-process.md) | Product study, heuristic evaluation, how Stripe and Linear keep quality, what AI critics can do | Quality is a ritual someone owns. LLM critics are a cheap first pass, calibrated with our own verdicts, pairwise rather than scored. Synthetic users do not replace real ones. The founder sees one contact sheet. | The review loop, Nielsen 0–4 with 3–4 blocking, pairwise before/after, the contact sheet, the [verdict library](../founder-verdicts.md) |
| [Paid reference libraries](reference-libraries-decision.md) | Mobbin, Refero and alternatives | Not worth paying for now | Free [reference board](../reference-board.md); reassessment trigger |

The wave's own briefs (round 1, round 2 and the round-3 queue) are distilled into [`brief-template.md`](../brief-template.md), next to the playbook rather than here, because it is a working tool.

## The shared brief

Given to all four researchers on 2026-11-30. Local paths are replaced; otherwise verbatim.

> **Why this exists.** Vesconte (vesconte.com) is a market-research website: company research pages (Financials, Fundamentals, Valuation…), rankings, a correlation network, watchlist, saved AI research, Model Lab. Stack: Next.js App Router, React, Tailwind, IBM Plex Sans/Mono, solid surfaces, one accent (blue light / ocre dark). Repo: finance-frontoffice (read-only for you; start with docs/design/design-system.md, docs/design/visual-references.md, components/ui/PromptPanel.tsx, components/stocks/fundamentals/*).
>
> Our AI design agents just produced a redesign wave the founder rejected:
> - pages full of long explanatory paragraphs ("slop website" feel), self-justifying copy that leaks internals ("rather than bolted onto the old screener");
> - invented a new empty/error pattern instead of reusing the existing PromptPanel dialogs (invite · locked · error · empty);
> - design reviewed by tests/contrast only, never by a critical eye.
>
> Agents had only four skills: frontend-design, emil-design-eng, make-interfaces-feel-better, web-design-guidelines (the locally installed skills).
>
> The founder's goal: our agents must become the most professional there is in website design, human behaviour for product, and product study. You are one of several parallel researchers. Learn from the best sources, copy proven practice, do not invent theory.
>
> **Rules.**
> - Research only. Do NOT edit any repository, push, open PRs, publish skills to any catalog, or install anything globally. `npx -y ui-skills list|get|categories` (read-only CLI) and web search/fetch are fine.
> - Prefer primary sources (the people/teams who do the work: NN/g, Baymard, Laws of UX, design-system docs of Stripe/Atlassian/IBM Carbon/GitHub Primer/Shopify Polaris/Apple HIG, published skills' actual SKILL.md text). Cite URLs.
> - Judge everything against Vesconte's case: a data-dense finance product, app screens more than marketing, a founder who wants design and flow, little text.
> - Be concrete: rules an agent can apply and check (budgets, checklists, patterns, examples of before→after), not generic advice.
> - Keep secrets out; no personal data in external requests.
>
> **Deliverable.** A Markdown report: 1. Summary (≤10 bullets): the most important things our agents must learn. 2. Findings with sources. 3. Concrete proposals for Vesconte: which skills to adopt (name + where it lives + why + what to drop), rules/budgets/checklists to write into our design system or into a team skill, and the review loop. 4. What you could not verify.

## What the founder decided from them

Recorded on 2026-11-30 as six decisions and now in the [verdict library](../founder-verdicts.md) (FV-12, FV-13):

1. The copy budgets, as starting values to tune after the first review round (now in `design-system.md`, "Copy").
2. PromptPanel as the only state pattern for invite, locked, error and empty, with the wave-1 `EmptyState` redesign, `UnpublishedPage` and `AvailableRoutes` deleted; render order loading → error → empty → content; missing values never shown as 0.
3. An automated copy lint extending `tests/ticker-reader-copy.test.ts` to the whole site (now `tests/site-copy-lint.test.ts`).
4. Three Vesconte team skills (builder, writer, critic) distilled from the reports, in the `finance-adaptive-agents` catalog; the big third-party packs not installed.
5. The review loop: scripted checks, then independent critics with fresh context comparing before and after, severity 0–4 with 3–4 blocking, calibrated with the founder's accepted screens and the rejected wave; one contact sheet for the founder with at most three decisions; each verdict becomes a dated rule or critic example.
6. Fix the docs' contradiction about Source Serif headings and make them match what the runtime renders (Plex Sans).

## What was not preserved

- The skill texts the researchers fetched with `npx ui-skills get`. Refetch them the same way.
- Screenshots from the wave. They stay on the station under `artifacts/finance-frontoffice-*` and are not durable; the [verdict library](../founder-verdicts.md) lists the folders.
- The critics' contact sheets (HTML and PNG files in the orchestrator's temporary directory). Their findings are summarised in the playbook's failure table and in the PR #156 description; round-2 critiques of the states and personal units existed only as images and survive only as that summary.
