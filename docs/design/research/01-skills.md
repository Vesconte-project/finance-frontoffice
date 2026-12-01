# 01 · The skills ecosystem for AI design agents

> Preserved on 2026-12-01 from the redesign orchestrator's temporary scratch directory. The text is as the researcher wrote it on 2026-11-30, except that local machine paths were replaced. It is research, not runtime truth: where it disagrees with [`design-system.md`](../design-system.md) or a dated entry in [`founder-verdicts.md`](../founder-verdicts.md), those win. Index and coverage: [README](README.md).
>
> What changed since it was written:
> - The three skills it proposes shipped under other names: `vesconte-ui-builder`, `vesconte-ui-writer` and `vesconte-ui-critic` (finance-adaptive-agents PR #26, 2026-11-30; revised in PR #27, 2026-12-01).
> - The budgets in §3.3 are proposals. The approved values are in `design-system.md`, "Copy" (founder, 2026-11-30).

Track: skills for UI, web and product design; how the best teams get agents to design well; a recommended skill pack for Vesconte.
Date: 2026-11-30. Researcher: Claude (research sub-agent). Read-only: nothing was installed, published or edited.

**What I read.**
- **In full:** the brief; `docs/design/design-system.md` and `brief-template.md`; the PromptPanel status contract; our four current skills (`frontend-design`, `web-design-guidelines`, plus the top parts of `make-interfaces-feel-better` and `emil-design-eng`).
- **SKILL.md text, in full:** 24 registry skills, listed in §2.3.
- **Impeccable reference files:** three, `craft-floor.md`, `operate.md` and the first part of `critique-rubric.md`.
- **Elsewhere:** the Anthropic harness post (the frontend section in full); Vercel's `command.md` (copy and anti-pattern sections).
- **In part:** `visual-references.md` (first 80 lines); regards-art-direction and taste-skill (first 140 and 90 lines); oil-ui; create-design-md; Figma skills.
- **Not at all:** most skills' `references/*.md` sub-files, ui-ux-pro-max, Mobbin and Refero, which are paid and untested.

---

## 1. Summary

1. **Our four skills point agents the wrong way for Vesconte.**
   - `frontend-design` tells the agent to "take one real aesthetic risk" and pick type families "not the same … you would reach for". Our identity is already decided: Plex, solid panels, one accent.
   - `make-interfaces-feel-better` says "Shadows over borders". Our system says 1 px `--line` borders with no soft shadows.
   - `web-design-guidelines` (Vercel) enforces Title Case. Our UI uses sentence case ("Sign in", "Try again", "Being built").
   - None of the four has any rule on copy length, internal jargon, or reusing existing state components. Those are exactly the three failures the founder rejected.
2. **The best skills choose the mode before the style.** Impeccable splits surfaces into Persuade, Operate, Read and Experience.
   - On Operate and Read surfaces, "ambition shows as precision and restraint".
   - Its product failure mode is "strangeness without purpose", and the bar is "earned familiarity".
   - Most Vesconte pages are Operate/Read. Only the homepage hero is Persuade. Builders should load the Operate framing, not the "originality" framing.
3. **Copy needs checkable rules, not taste.** The strongest copy skills give each rule an id and a broken/fixed pair.
   - raphaelsalaja `copy`: "one line of description or none"; "plain names, never ids".
   - jakubkrehel `better-writing`.
   - impeccable `clarify`: "say each idea once; if the heading already explains the state, the introduction … disappears".
   - Vesconte needs a word budget, a banned-phrases list (meta-copy, internals) and a test. `tests/ticker-reader-copy.test.ts` is the seed.
4. **Reuse-first has to be a proof, not a hope.**
   - interface-design: "Use What Exists".
   - ibelick `improve-ui`: a finding needs a contract, a runtime path and one correction.
   - kemiljk `design-system-evolution`: reuse → compose → variant → change contract → new pattern.
   - Together these make "invent a new empty state" a decision the agent has to justify against PromptPanel.
5. **States are a design job of their own.** raphaelsalaja `states` is the most complete source. It covers three different empties, keeping the frame, showing an error at its source, marking stale values, and never showing a missing number as `0`.
   - The finance-specific rules (stale prices, missing ≠ zero) belong in our system.
   - They should be mapped onto the four PromptPanel statuses.
6. **A separate critic is the proven lever.**
   - Anthropic's harness post: agents "reliably skew positive when grading their own work"; "tuning a standalone evaluator to be skeptical turns out to be far more tractable".
   - In that harness the evaluator used Playwright, written criteria and few-shot calibration.
   - Impeccable's `critique` requires two isolated sub-agents: an LLM design review and a deterministic detector.
7. **The criteria's wording steers the result.** Anthropic weighted "originality" to push away from bland output. The phrase "museum quality" made designs converge.
   - For Vesconte, weight fit-to-system, clarity and copy discipline over originality.
   - Calibrate with the founder's accepted and rejected screens. The rejected wave is the best negative example we have.
8. **Every serious skill looks at the rendered page** (impeccable `shot`, hallmark `sloplint --render`, taste-skill gate, oil-ui, interface-design). Hallmark's budget is a good default: one batched look, one batch of fixes, at most one confirming look.
9. **Founder corrections must turn into written rules.**
   - Emil Kowalski's `learn-taste` turns each correction into a rule with its reason, the date and the founder's own words.
   - Rules go in DESIGN.md, and into a lint or test wherever code can catch the violation ("a check beats a sentence").
10. **Do not install the big packs as they are.** Impeccable, hallmark and taste-skill bring binaries, hooks, telemetry or upsells.
    - Impeccable's live mode can start `codex`/`claude` with approvals and sandbox off.
    - Their bans clash with some of our deliberate choices: mono for data, dialogs.
    - Instead, take the specific rules we need into one Vesconte team skill, with a link to each source.

---

## 2. Findings

### 2.1 Sources surveyed

| Source | What it is | Size / signal |
| --- | --- | --- |
| **ui-skills registry** (`npx ui-skills`, ibelick) | Curated index across 27 categories. Its routing skill says "prefer 1 skill … never more than 3". | 871 unique skills. Largest authors: mengto 225 (mostly illustration and video), arla6ka 85, kemiljk 41, raphaelsalaja 34, figma 20, emilkowalski 19, pbakaus 18, jakubkrehel 18, ibelick 13 |
| **skills.sh** (Vercel leaderboard) | Install counts | frontend-design 1.2M; web-design-guidelines 926K; emil-design-eng 497K; ui-ux-pro-max 482K; impeccable 448K ([skills.sh](https://skills.sh)) |
| **anthropics/skills** | `frontend-design` and `canvas-design` | Our locally installed `frontend-design` skill is a slightly reworded variant of upstream ([upstream](https://github.com/anthropics/skills/blob/main/skills/frontend-design/SKILL.md)) |
| **pbakaus/impeccable** | One skill with 24 commands, PRODUCT.md and DESIGN.md context, and a 62-rule deterministic detector ("no LLM, no API key"); hooks for Claude Code, Codex and Cursor | Began from Anthropic's frontend-design ([README](https://github.com/pbakaus/impeccable)) |
| **jakubkrehel better-\*** | Domain skills (accessibility, layout, writing, typography, colors, ui, motion), an orchestrator (`better-interface`) and a diff reviewer (`interface-review`) | Evidence-first; "a value that differs … is not a finding" |
| **raphaelsalaja** (userinterface.wiki) | House-rule skills: copy, states, restraint, audit, defaults, forms, overlays, stress, viewports | Every rule has an id, a broken/fixed pair and a severity |
| **kemiljk dxe-\*** | Short design-engineering principle skills | Subtractive design, AI-output judgement, design-system evolution, real-content design |
| **ibelick** | `improve-ui` (read-only audit with a proof gate), `baseline-ui` (anti-slop baseline), `create-design-md` | Strictly evidence-based |
| **emilkowalski** | `emil-design-eng`, `learn-taste`, and motion skills (`animate`, `review-animations`, `remove-animations`, `break-ui`) | `learn-taste` is the most relevant one for us |
| **dammyjay93/interface-design** | Dashboards, admin panels and SaaS. "Not for marketing pages." | The only big skill aimed at product UI |
| **leonxlnx taste-skill, filipwojda regards-art-direction, nutlope hallmark** | Anti-slop systems for websites and landing pages | Each one says it is for public pages: "Not for dashboards or app screens" (regards) |
| **rams-design/rams** | WCAG plus a light visual checklist | A thin front for a paid engine; asks to print an upsell footer on every review |
| **Figma** | `figma-design-to-code`, `figma-generate-design`, `figma-generate-library`, `figma-code-connect` (also served by the connected Figma MCP) | Design system first: reuse components and variables, never hardcoded boxes |
| **Reference libraries** | regards.design MCP (website sections), Refero MCP (125K+ screens, 8K flows), Mobbin MCP (600K+ screens, read-only) | Paid. Numbers are vendor claims ([Refero docs](https://doc.refero.design/), [Mobbin MCP](https://mobbin.com/mcp)) |
| **Writing anti-slop** | `stop-slop`, `humanizer` and about 10 clones | Rules for prose, not interface strings |

### 2.2 Our current four skills, judged against Vesconte

| Skill | What helps | What conflicts or is missing | Verdict |
| --- | --- | --- | --- |
| `frontend-design` | Writing section: name things by what people control, not "webhook config"; errors give direction. Self-critique with screenshots. | Tuned for brand pages: "hero is a thesis", "take one real aesthetic risk", pick type the agent wouldn't usually reach for, and a "signature element" on every page. That invites redesigning an identity that is already locked. No word budget. | **Drop for app work.** Use only for a new Persuade surface, with DESIGN.md taking precedence. |
| `emil-design-eng` | Motion and polish craft (ease-out, no `scale(0)`, `:active` 0.97). Before/After review tables. | 679 lines, mostly motion. Its "Initial Response" rule makes an invoked delegate answer only with a course plug. Nothing on hierarchy, copy or states. | **Keep for motion tasks only.** Not a default for builders. |
| `make-interfaces-feel-better` | Tabular numbers, `text-wrap`, concentric radius, hit areas. | "Shadows Over Borders" contradicts our system. It has the same body as jakubkrehel `better-ui` and overlaps Emil. | **Drop.** Its useful rules already live in our system or the critic checklist. |
| `web-design-guidelines` (Vercel) | Good mechanical anti-patterns: `transition: all`, `outline-none`, div onClick, `Intl.*`, `…`. Terse `file:line` output. | Fetches its rules live (they drift). "Title Case for headings/buttons" clashes with our sentence case. Code-only, so it cannot see the screen. | **Keep for the critic's mechanical pass**, with an override: Vesconte uses sentence case. |

So the four skills cover motion and code hygiene twice, and cover copy, reuse, states, hierarchy for dense data, and critique not at all. That matches the founder's three complaints exactly.

### 2.3 The 24 skills read in full, scored for Vesconte

Scale is 1–5. **Quality** is the guidance itself. **Check** is whether a reviewer can verify it mechanically. **Fit** is the inverse of conflict with our system (5 = no conflict). **Maint** is my judgment of active upkeep from version markers and registry presence; GitHub was rate-limited, so I could not check stars or dates.

| # | Skill | Quality | Check | Fit | Maint | Notes for Vesconte |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | **raphaelsalaja/copy** | 5 | 5 | 4 | 4 | Rule ids and pairs. `copy-one-line-description`, `copy-plain-words`, `copy-display-names`, `copy-fewest-words`, `copy-number-not-noun`, `copy-true-symbols` (U+2212 minus, ×). It defaults to Title Case only when a project has no casing of its own. Ours does, so it follows ours. |
| 2 | **raphaelsalaja/states** | 5 | 5 | 5 | 4 | `states-three-empties`, `states-keep-the-frame`, `states-error-at-the-source`, `states-no-raw-values`, `states-degrade-quietly` ("never `0`"), `states-mark-stale`, `states-no-empty-before-load`. Directly relevant to finance data. |
| 3 | **raphaelsalaja/restraint** | 5 | 5 | 5 | 4 | `restraint-no-unrequested-ui` (no sections, badges or captions nobody asked for), `restraint-no-redundant-feedback`, `restraint-delete-dont-defer`. |
| 4 | **jakubkrehel/better-writing** | 5 | 4 | 5 | 4 | Inventory the existing strings first; one voice, one vocabulary; a "Before you finish" grep table (`successfully`, `Please`, `Oops`, `Are you sure`). |
| 5 | **impeccable** (SKILL + operate + craft-floor) | 5 | 4 | 3 | 5 | Modes (Operate: "the tool should disappear into the task"). "Refinement preserves; redesign replaces." Craft floor. Clashes: bans "monospace as a costume" (fine, ours is for data) and "modal as first thought" (our PromptPanel is deliberate). Heavy tooling, and live mode bypasses sandbox. |
| 6 | **impeccable/critique** | 5 | 4 | 4 | 5 | Isolated assessments A and B, Nielsen 0–4 ×10, cognitive-load checklist (≤4 options per decision, chunks ≤4), design-specificity verdict, P0–P3, "Be direct… Cut 'consider exploring…' entirely". Built around its own CLI; the method is portable. |
| 7 | **impeccable/clarify** | 5 | 3 | 5 | 5 | Message hierarchy per state: one fact, the next action, context that changes the decision, tone. "Say each idea once." Errors: what failed, why, how to recover. Never show internal codes as the main message. |
| 8 | **impeccable/distill** | 4 | 3 | 4 | 5 | "Remove redundant copy: no headers restating intros." "Never nest cards inside cards." Some advice ("remove sidebars", "full-width") is too generic for dense data. |
| 9 | **ibelick/improve-ui** | 5 | 4 | 5 | 4 | Proof gate: contract, runtime path, one correction. Falsifies each finding before reporting; max 3 findings; never edits code. Ideal for the critic. Note: it discards accessibility findings unless asked. |
| 10 | **jakubkrehel/interface-review** | 5 | 5 | 5 | 4 | Reviews a PR diff: expands to affected surfaces, reads removed lines for regressions, tags findings Introduced / Regression / Pre-existing. Needs `better-interface` and the domain skills. |
| 11 | **jakubkrehel/better-interface** | 4 | 4 | 5 | 4 | Escalation triggers (always HIGH: contrast fail, colour-only meaning, an error with no recovery…). Cheaper-fix ladder: delete → platform → reuse → correct → add. Max 15 findings. |
| 12 | **jakubkrehel/better-layout** | 4 | 4 | 4 | 4 | Space between groups ≥ 2× space within a group; one primary action per view; more than 3 secondary actions go into a menu; container queries (matches our adaptive-layout rule). |
| 13 | **dammyjay93/interface-design** | 4 | 3 | 2 | 4 | The only big product-UI skill. "Use What Exists" is excellent. But it wants a "signature" and token names that "evoke a world", plus rgba borders and shadow elevation, all of which clash with our locked identity. Take the reuse and hierarchy sections only. |
| 14 | **emilkowalski/learn-taste** | 5 | 4 | 5 | 4 | Corrections become DESIGN.md rules with a reason and a dated quote; "a check beats a sentence"; propose, then stop. Use it after every founder review. |
| 15 | **kemiljk/dxe-ai-output-judgement** | 4 | 4 | 5 | 3 | "Treat generated output as scaffolding." Rubric: semantics, tokens, layout, motion, states, fit. Short and clean. |
| 16 | **kemiljk/dxe-subtractive-design** | 4 | 3 | 5 | 3 | "Is any copy repeating what the UI already shows?" "Cut anything that exists only because it was easy to generate." |
| 17 | **kemiljk/dxe-design-system-evolution** | 5 | 3 | 5 | 3 | Decision table: reuse as-is → compose → variant → change the shared contract → a new pattern. "Visual similarity alone is insufficient evidence." |
| 18 | **kemiljk/dxe-real-content-design** | 4 | 3 | 5 | 3 | Design with real or representative records, missing fields included; tell unavailable apart from not applicable. Matches our `BeingBuilt` rule. |
| 19 | **flornkm/charts** | 5 | 5 | 4 | 4 | Missing is not zero; bars start at zero; at most 3 hues; label series at their ends; never rotate labels or go below 11 px; layout tests at 260–1040 px. Overlaps our own chart kit, so use it as a review checklist, not a dependency. |
| 20 | **ibelick/baseline-ui** | 3 | 5 | 3 | 4 | Mechanical MUST/NEVER list. "NEVER add animation unless explicitly requested" and "empty states one clear next action" are good. Tailwind defaults and `motion/react` assumptions don't all fit. |
| 21 | **nutlope/hallmark** | 4 | 5 | 2 | 4 | Its floor is numbered and enforced by `sloplint`: "about 80 words on any one screen", hero headline ≤7 words, one sentence ≤12 words, never an invented metric. Built for marketing pages and Together-AI branded. Useful for its word budgets. |
| 22 | **leonxlnx/taste-skill**, **filipwojda/regards-art-direction** | 4 | 4 | 1 | 4 | Website art direction with real-browser gates and reference search. Self-declared not for app screens. Only relevant to a future homepage or marketing pass. |
| 23 | **hardikpandya/stop-slop** | 4 | 4 | 4 | 3 | For prose: no em dashes, no "not X, it's Y", no throat-clearing, below 35/50 means revise. Good for `.reading-copy`, PR bodies and Notion. Not for labels. |
| 24 | **rams-design/rams** | 2 | 4 | 4 | 3 | A thin WCAG table plus upsell footer. Skip. |

Also checked:
- **Figma `figma-design-to-code`.** Reuse existing components first, and the screenshot is the target, never an asset. Required only when we do Figma round-trips.
- **oil-ui.** A good north-star-then-screenshot workflow, but Chinese-first and pushes credit-based image generation. Skip.
- **ibelick `create-design-md`.** An evidence pipeline (role → value → source → scope → recurrence → confidence). It follows the Google DESIGN.md format.

### 2.4 How the best teams make agents design well

**1. Separate the critic from the builder.** (Source: [Anthropic, *Harness design for long-running application development*](https://www.anthropic.com/engineering/harness-design-long-running-apps))
- Self-grading "confidently prais[es] the work — even when … the quality is obviously mediocre".
- The fix was a separate evaluator using Playwright MCP that "would navigate the page on its own, screenshotting and carefully studying the implementation".
- It scored four criteria (design quality, originality, craft, functionality), calibrated "using few-shot examples with detailed score breakdowns", over 5–15 iterations.
- Two cautions from the post:
  - "The wording of the criteria steered the generator in ways I didn't fully anticipate."
  - The author "regularly saw cases where I preferred a middle iteration over the last one".
- Impeccable `critique` makes the same separation mandatory: two isolated sub-agents, and a degraded single-context run must carry a banner.

**2. Look at the rendered page, in batches.**
- Impeccable: "Verify by looking at the rendered result at the sizes it ships at … fix what one look shows before looking again."
- Hallmark: "one batched inspection, one fix batch, at most one confirming round".
- taste-skill checks at 1440, 1024, 768 and 390.
- interface-design: "Render the current version and the improved version together so the gap is shown, not narrated."

**3. Record decisions in a file agents load.** (Sources: [Google DESIGN.md](https://blog.google/innovation-and-ai/models-and-research/google-labs/stitch-design-md/), [spec](https://github.com/google-labs-code/design.md))
- Google open-sourced DESIGN.md from Stitch: YAML tokens plus prose about intent, with a CLI for lint, diff and export (Tailwind, DTCG). The spec is still alpha.
- Impeccable splits this into PRODUCT.md (users, jobs, constraints) and DESIGN.md.
- `learn-taste` adds the missing step. Every correction becomes a rule with its reason and a dated quote, and the agent instructions point to it ("Before building or changing UI, read DESIGN.md").
- We already have `docs/design/design-system.md`, which is good on visuals. It lacks copy rules, the state contract and a rejected-patterns list.

**4. Design from references, not from the model's average.**
- regards-art-direction and taste-skill search real sections and name "the one thing it takes from each".
- Refero and Mobbin MCP do the same for app screens and flows (paid; vendor numbers).
- For Vesconte, references come after our own exemplars. `visual-references.md` already lists them (`ScreenerSignalCard`, `ResearchChapter`, `LeadStat`, `Dialog`, PromptPanel).

**5. Use Figma as a round-trip, not as the source of truth.**
- Figma's skills build from the published design system (components, variables) and treat code→Figma captures as references only.
- This is only worth it if the founder wants to review in Figma. Otherwise, screenshots of the real app are a cheaper review surface.

**6. Prefer checks over prose.**
- Impeccable's detector (62 rules), hallmark's `sloplint`, taste-skill's gate, and Emil's "a check beats a sentence" all point the same way.
- Wherever a rule can be grepped or tested, it should be: internal terms, `transition: all`, literal colours, em dashes in UI strings, paragraph length.

---

## 3. Proposals for Vesconte

### 3.1 Recommended skill pack by role

Load order matters. Project context always comes first, and it overrides any skill (impeccable: "The brief wins"; interface-design: "If the project has a design system, use it"). Keep to at most 3 skills per agent (ui-skills-root rule).

| Role | Loads, in order | Why |
| --- | --- | --- |
| **Builder** (implements or changes a screen) | 1. `docs/design/design-system.md` + `visual-references.md` + the new sections in §3.3 (always).<br>2. **`vesconte-product-ui`** (new team skill, §3.2).<br>3. One task skill only when the task needs it: `raphaelsalaja/states` for data regions, `flornkm/charts` as a chart checklist, `emil-design-eng` for motion. | The Operate mode framing, the reuse proof and state discipline. No "aesthetic risk" prompt. |
| **Writer** (every visible string, including what the builder writes) | 1. Same project context.<br>2. **`vesconte-copy`** (new team skill: budgets and blocklist, built from `raphaelsalaja/copy` + `jakubkrehel/better-writing` + impeccable `clarify`).<br>3. `stop-slop` only for `.reading-copy` prose and Notion or PR text. | Copy is the founder's first complaint. Budgets and rule ids make it reviewable. |
| **Critic** (separate agent, fresh context, read-only, never the builder) | 1. Project context + the before screenshots.<br>2. **`vesconte-design-critique`** (new team skill: impeccable critique method + ibelick improve-ui proof gate + jakubkrehel interface-review statuses + kemiljk ai-output-judgement checklist).<br>3. `web-design-guidelines` as the mechanical pass, with the sentence-case override. | The Anthropic and impeccable evidence: separation plus written criteria plus looking at the page. |
| **After a founder review** (coordinator) | `emilkowalski/learn-taste` | Turns each correction into a DESIGN.md rule or test. |

**What to drop from the current four:**
- **Drop** `frontend-design` from app work. Allow it only for a declared Persuade surface (homepage hero, marketing), and even then below DESIGN.md.
- **Drop** `make-interfaces-feel-better`. It duplicates Emil and `better-ui`, and its "Shadows over borders" breaks our system.
- **Demote** `emil-design-eng` to motion-only tasks.
- **Move** `web-design-guidelines` to the critic.

**Not to adopt:**
- rams (upsell).
- Hallmark, taste-skill and regards as builders (marketing-only; they would put signature moments on app screens).
- Impeccable installed wholesale (binary, hooks, and live mode that bypasses approvals). Take its rules and method; keep the attribution link.

### 3.2 Contents of `vesconte-product-ui` (builder)

Proposed. Each rule names its source.

1. **Mode first.** State the mode in one line: Operate (company tabs, rankings, watchlist, Model Lab), Read (methodology, FAQ) or Persuade (homepage hero only). On Operate and Read, use the existing vocabulary. "Strangeness without purpose" is the failure. *(impeccable operate.md)*
2. **Refinement preserves.** Keep the incumbent identity, copy and behaviour outside the scope. Ask before replacing factual copy or adding claims. *(impeccable)*
3. **Reuse ladder, with written proof.** Before any new component, variant or style, write one line per step:
   - native element → `components/ui` primitive → an existing exemplar → compose existing pieces → a variant → a new pattern;
   - say why each earlier step fails.
   - "Visual similarity alone is insufficient evidence." *(interface-design "Use What Exists"; kemiljk design-system-evolution; better-interface cheaper-fix ladder)*
4. **States contract.** Map every non-data state to the existing patterns:
   - an account unlocks it → PromptPanel `invite`;
   - paid → `locked`;
   - failure → `error`;
   - nothing yet → `empty`;
   - data not yet supplied by the backend → `BeingBuilt`;
   - filtered to zero → inline: name the query and offer Clear filters, keeping the frame.

   A new empty or error pattern is a design-system change and needs founder approval. Before building, list every state, or mark it n/a with a reason. *(raphaelsalaja states)*
5. **Finance data rules.**
   - Missing is not zero, and a failed count is hidden or shown as unavailable, never `0`.
   - Values that age show when they were updated.
   - Bars start at zero.
   - Use the U+2212 minus sign.
   - Tabular figures in tables. *(states `states-no-raw-values`, `states-degrade-quietly`, `states-mark-stale`; charts; copy `copy-true-symbols`)*
6. **Restraint.** No section, badge, caption, count or explanation the brief didn't ask for. No toast when the screen already shows the result. "Remove" means delete, including the old UI. *(raphaelsalaja restraint)*
7. **Hierarchy.**
   - One focal element per view, named before building.
   - One primary action per view; more than 3 secondary actions go into a menu.
   - Space between groups is at least 2× the space within a group. *(interface-design; better-layout)*
8. **Look before handing over.**
   - Capture the page at 390, 768, 1280 and 1440 px in light and dark, before and after the change.
   - Do one batch of fixes, then at most one confirming capture.
   - The screenshots go into the PR. *(impeccable; hallmark; taste-skill)*

### 3.3 Rules, budgets and checks to add to `docs/design/` (proposal for the founder)

The budgets below are **proposals**. Hallmark caps marketing pages at about 80 words per screen. raphaelsalaja allows one line of description or none.

**Copy budget, app screens:**
- **Page or chapter intro:** at most 1 sentence, at most 20 words, and it must add information the heading lacks.
- **Description under a control or setting:** at most 1 line.
- **Paragraphs outside `.reading-copy`:** at most 2 sentences.
- **Prose per viewport:** at most 80 words, excluding data, labels and table cells.
- **Buttons:** verb first, at most 3 words, sentence case.
- **PromptPanel:** title at most 6 words; description at most 2 sentences; `points` at most 3.

**Banned phrases** (testable with grep and a Playwright text dump):
- Meta-copy about the design or the build: "rather than", "instead of the old", "we rebuilt", "redesigned", "bolted onto", "this page now", "new and improved".
- Internals: the existing list in `tests/ticker-reader-copy.test.ts` plus "screener", "pipeline", "endpoint", "model run id", "feature store", "backend".
- Filler: "successfully", "Please", "Oops", "Something went wrong" without a fix, `...` (use `…`).
- No em dash in UI strings, if the founder agrees. Our docs already avoid them.

**Checks:**
- Extend the ticker copy test to every route.
- A lint rule for literal colours outside `globals.css` (our system already says this in prose).
- A test that each `error`/`empty` render goes through PromptPanel, `BeingBuilt` or the inline filtered state.

**Rejected patterns log**, a new section with the date and the founder's words, `learn-taste` format:
- explanatory paragraphs;
- self-justifying copy;
- an invented empty/error pattern;
- background washes (rejected 2026-11-09, already in the system doc);
- translucent panels and glow.

**Agent entry point:** `AGENTS.md` in finance-frontoffice says "Before building or changing UI, read docs/design/design-system.md and visual-references.md".

### 3.4 Review loop

1. **Brief.** Use `brief-template.md`, plus one line each for mode, focal element and the states list.
2. **Build.** Builder plus writer rules. Capture before and after screenshots (§3.2.8).
3. **Mechanical gate.** Tests (copy blocklist, contrast, layout sweeps) plus `web-design-guidelines` findings in `file:line` form. Any HIGH blocks.
4. **Critic.** A fresh-context, read-only sub-agent that drives the running app through the T3 preview or Playwright. It outputs:
   - the method header (dual or degraded);
   - a design-specificity / system-fit verdict;
   - Nielsen 0–4 ×10 plus the 8-item cognitive-load checklist;
   - the copy-budget count per viewport;
   - a reuse audit (every new component or style with its ladder proof);
   - a state matrix (every state forced open, or marked Not verified);
   - at most 5 priority issues P0–P3, each with one concrete fix and evidence (screenshot or `file:line`), falsified before reporting *(improve-ui)*.

   Weighting, unlike Anthropic's: fit to the Vesconte system 30%, clarity and copy 30%, functionality and states 25%, craft 15%. Originality is not scored on Operate surfaces.
5. **Calibration.** Give the critic 2–3 annotated examples from the founder: one accepted screen (e.g. Fundamentals chapters) and the rejected redesign wave with "why rejected". Update after each review.
6. **Fix.** The builder does one batch. The critic re-checks once. If it still fails, hand over to the founder. Two fix rounds at most, matching the station rule.
7. **Founder review.** Then `learn-taste` turns the corrections into rules or tests (§3.3) before the next task.

### 3.5 Where the new skills should live

Per memory and the station agreement, team skills belong in the finance-adaptive-agents catalog through the Team Skills workflow. Three skills: `vesconte-product-ui`, `vesconte-copy`, `vesconte-design-critique`.
- Each is short (100–200 lines), with rule ids and broken/fixed pairs in the raphaelsalaja style.
- Each links to its upstream source and licence (MIT or Apache-2.0 for impeccable).
- Publishing needs the founder's approval. This report does not do it.

---

## 4. What I could not verify

- **GitHub stars, last commits and issue activity.** The GitHub API was rate-limited, so Maint scores are judgments from version markers and registry presence.
- **Impeccable's detector on our code.** I did not install it, per the brief. I have neither its false-positive rate nor the full 62-rule list. I read 3 of its ~40 reference files.
- **The reference files of the other skills.** For most skills I read the SKILL.md only, not `references/*.md` (e.g. better-writing `patterns.md`, hallmark `gates.md`, regards `regards.md`).
- **Refero, Mobbin and regards MCP quality and pricing.** All three are paid, untested, and the figures are vendor claims.
- **Rams' hosted engine** and **ui-ux-pro-max** (482K installs), which I did not read.
- **Whether the founder agrees with the proposed budgets** (§3.3) and the "no em dash in UI" rule. These are proposals drawn from hallmark and raphaelsalaja, not founder decisions.
- **The full Anthropic harness post.** Only its frontend section was read in full. The grading weights there were tuned for originality on generic sites, so our weighting in §3.4 is an inference that needs calibrating against the founder's reviews.
