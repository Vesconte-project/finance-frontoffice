# 04 — Product study and design quality process

> Preserved on 2026-12-01 from the redesign orchestrator's temporary scratch directory. The text is as the researcher wrote it on 2026-11-30, except that local machine paths were replaced. It is research, not runtime truth: where it disagrees with [`design-system.md`](../design-system.md) or a dated entry in [`founder-verdicts.md`](../founder-verdicts.md), those win. Index and coverage: [README](README.md).
>
> What changed since it was written:
> - §3.4's "founder judgement library" exists as [founder-verdicts.md](../founder-verdicts.md). The proposed `vesconte-design-review` and `vesconte-product-shaping` skills became the critic skill and the orchestrator skill (`vesconte-ui-orchestrator`, being added on 2026-12-01).
> - The 80% critic–founder agreement threshold in §3.4 is an unvalidated proposal.

Track: product study methods, how far AI agents can run them, and the review loop for Vesconte redesign waves.
Researcher: Claude (research sub-agent), 2026-11-30. Research only; no repository was edited.

## 1. Summary

1. **Quality comes from a ritual someone owns, not from a checklist.** Stripe runs end-to-end "walk the store" reviews, writes friction logs and scores its top 15 journeys on a five-colour scale each quarter. Linear asks one question of every decision, "does this improve quality?", and keeps scope small. The rejected wave had no such ritual. It had tests and contrast checks, which can show that a screen is broken but never that it is good.
2. **Decide the job and the words before drawing.** Shape Up pitches name the problem, appetite, solution elements, rabbit holes and no-gos. Breadboards are written in words, not pictures. Vesconte already has its job in `docs/product/decision-register.md`: "Which asset I already care about deserves my attention now, and what evidence changed?" Every screen brief should start from that sentence, plus a copy deck with word budgets, before any layout.
3. **LLM critics help, but only as one more evaluator.** GPT-4o found 21% of the issues three experts found, and about 24% of its raw issues were false positives (Guerino 2025). GPT-4 had lower precision than experts (0.60 vs 0.83) and missed global and visual issues (Duan, CHI 2024). An agent critic is a cheap first pass, never the final judge.
4. **Calibrate the critic with our own past critiques.** In UICrit, retrieved few-shot human critiques plus coordinate cues raised LLM critique quality by 55%. Expert ratings went from 0.31 (zero-shot) to 0.48, still below humans at 0.75. The founder's rejections from 30/11 are the most valuable calibration data we own and should be kept as examples.
5. **Use several independent passes and score with Nielsen's 0–4 severity scale.** One evaluator's severity ratings "are too unreliable to be trusted"; the mean of three is enough (Nielsen). For agents, that means two or three separate critic passes with fresh context and different lenses, each finding rated 0–4. Anything rated 3 or 4 blocks.
6. **Prefer pairwise judgements to absolute scores.** Designers agree poorly on absolute quality (alpha 0.37). A model trained on pairwise comparisons beat GPT-4V, which was near chance at 52%. Ask the critic "is the after better than the before, and why?" for each screen. Do not ask for a score out of 10.
7. **Synthetic users do not replace real users.** NN/g says "Supplement, don't substitute." Synthetic respondents collapse onto the most common answer, and GPT clicks differed from human clicks in 53% of first-click tasks. Agents may pilot tasks and check learnability with a cognitive walkthrough. Real behaviour still needs the founder and about five real users per round.
8. **Run the cheap mechanical gates before any model call.** Word budgets, a ban on explanations of internals, "states must use PromptPanel" and contrast are all scriptable. `tests/ticker-reader-copy.test.ts` already extracts visible strings from the AST. Extending it would have caught the rejected wave's two main failures without spending a token on a critic.
9. **The founder sees one contact sheet, not prose.** It shows before/after pairs in both themes on mobile and desktop, the critic's severity table and at most three open decisions. Stripe "minimizes presentationing": reviewers go straight to the thing itself.
10. **Close the loop.** Each founder verdict becomes a dated example in a rejection/acceptance library, which feeds the critic's few-shot set and the lint rules. Without this step, the same failure comes back in the next wave.

## 2. Findings with sources

### 2.1 Product study methods (what top teams do)

**Jobs-to-be-Done (Christensen/Moesta, Ulwick, Klement)**
- Moesta's "Forces of Progress" are four forces. The push "is about the circumstance that causes the struggling moment". The pull defines "what progress looks like". Anxiety covers "concerns a customer has about the new future". Habit is "the old thing they must give up". Source: https://therewiredgroup.com/learn/complete-guide-jobs-to-be-done/
- Ulwick's Outcome-Driven Innovation treats needs as desired outcomes, "how a customer measures success". A job map has eight steps: Define, Locate, Prepare, Confirm, Execute, Monitor, Modify, Conclude. Opportunity is `importance + max(0, importance − satisfaction)`. Sources: https://strategyn.com/jobs-to-be-done/, https://strategyn.com/outcome-driven-innovation/understanding-customer-needs/, https://strategyn.com/outcome-driven-innovation/market-opportunity/
- Job stories put the situation and motivation in place of a persona. Paul Adams named them and Klement developed them at Intercom. Source: https://www.intercom.com/blog/using-job-stories-design-features-ui-ux/
- **Vesconte fit:** the decision register already states the job (a self-directed investor monitoring a focused set). Its recurring decision is "which asset deserves attention now, what evidence changed". In ODI terms this is the *Monitor* step of the job map. A screen that does not help answer that question in seconds is decoration. Use it as the top task in every walkthrough.

**Continuous discovery and opportunity solution trees (Teresa Torres)**
- The tree runs from outcome to opportunities (needs and pains from customer stories) to solutions to assumption tests. Torres's rules:
  - Put a product outcome at the root.
  - Work one target opportunity at a time.
  - Compare at least three solutions.
  - "Opportunities must come from customer stories, not from guesses."
  - Have three to four story-based interviews before starting.

  Source: https://www.producttalk.org/opportunity-solution-trees/
- **Vesconte fit:** Vesconte has no interview stream yet. An agent can draft the tree and list the assumptions. It cannot supply the opportunities. Those must come from the founder's own use and from real users.

**Shape Up (Basecamp)**
- Shaped work is "rough, solved, bounded". Wireframes are "too concrete" and words alone "too abstract". Source: https://basecamp.com/shapeup/1.1-chapter-02
- A breadboard has places, affordances (including interface copy) and connections, written in words. Fat-marker sketches are used when the 2D layout is the actual problem. Source: https://basecamp.com/shapeup/1.3-chapter-04
- A pitch has five parts: problem (one specific story), appetite, solution elements, rabbit holes and no-gos. Comments on a pitch "poke holes", and the decision is made separately. Source: https://basecamp.com/shapeup/1.5-chapter-06
- Hill charts separate "figuring out" (uphill) from "getting it done" (downhill), and the riskiest unknowns go first. "Compare down" to the baseline, not to the ideal. Scope hammering marks nice-to-haves with "~" and cuts them. Sources: https://basecamp.com/shapeup/3.4-chapter-13, https://basecamp.com/shapeup/3.5-chapter-14
- **Vesconte fit:** "compare to baseline" is exactly the pairwise before/after check proposed below. No-gos are where "no explanatory paragraphs" and "no new state component" belong.

**Heuristic evaluation (Nielsen)**
- The 10 heuristics:
  1. Visibility of system status
  2. Match between the system and the real world
  3. User control and freedom
  4. Consistency and standards
  5. Error prevention
  6. Recognition rather than recall
  7. Flexibility and efficiency of use
  8. Aesthetic and minimalist design
  9. Help users recognize, diagnose and recover from errors
  10. Help and documentation

  Source: https://www.nngroup.com/articles/ten-usability-heuristics/
- Process: three to five evaluators work independently and do not see each other's work. Scope is narrow (one task, section or device), each pass is timeboxed to one or two hours, and the results are consolidated by affinity. "A violation is not always a problem", and heuristic evaluation "cannot replace user research". Source: https://www.nngroup.com/articles/how-to-conduct-a-heuristic-evaluation/
- Severity runs 0–4: 0 not a problem, 1 cosmetic, 2 minor, 3 major ("important to fix"), 4 catastrophe ("imperative to fix before release"). It combines frequency, impact and persistence, plus market impact. Ratings are given after the evaluation, not during it, and the mean of three evaluators is enough. Source: https://www.nngroup.com/articles/how-to-rate-the-severity-of-usability-problems/
- **Vesconte fit:** the rejected wave violated heuristic 8 (long paragraphs) and heuristic 4 (a new empty/error pattern instead of PromptPanel). Heuristic 2 covers copy that leaks internals: "rather than bolted onto the old screener" speaks the builder's language, not the user's.

**Cognitive walkthrough**
- For each step of a defined task, ask four questions:
  1. "Will users try to achieve the right result?"
  2. "Will users notice that the correct action is available?"
  3. "Will users associate the correct action with the result?"
  4. "After the action, will users see progress toward the goal?"

  Any "No" fails the step. The method suits new or complex flows and checks learnability for a new user. Source: https://www.nngroup.com/articles/cognitive-walkthroughs/
- **Vesconte fit:** Model Lab, the watchlist and Rankings are new flows. The method works on ordered screenshots, so an agent can run it.

**Usability testing**
- Formula: problems found = N(1−(1−L)^n), with L ≈ 31%. Five users find about 85% of problems. Running three rounds of five beats one round of fifteen. Distinct user groups each need three or four users. Source: https://www.nngroup.com/articles/why-you-only-need-to-test-with-5-users/
- Elements: a facilitator, realistic tasks (wording primes behaviour), the design and a realistic participant. A minimal study takes three days (plan, test five, analyse). Source: https://www.nngroup.com/articles/usability-testing-101/

**Competitive teardown**
- Compare 2–4 competitors on the same key tasks, including ones with better UX and adjacent industries. "The main goal… is not to declare a winner. The goal is to improve your design." "You want to beat the competition, not copy them." Source: https://www.nngroup.com/articles/competitive-usability-evaluations/
- **Vesconte fit:** an agent can do a credible teardown from public screenshots of finance research products, e.g. Koyfin, TIKR, Finviz, Stock Analysis, Simply Wall St. It should compare one task, such as "is this company's debt worrying?", and stay within the "principles, never copy" rule of `docs/design/visual-references.md`. Other research tracks may pick the competitor set.

**Product analytics**
- Google's HEART framework (Fu, Rodden, Hutchinson, CHI 2010) maps goals to signals to metrics. Only the abstract was verified; see §4. Vesconte already logs usage events (`lib/analytics-events.ts`), and the decision register says measurement definitions are unresolved. Analytics belongs after release, not in the design review gate.

**Design critique formats**
- NN/g on critique: agree scope and objectives first, hold a conversation rather than give commands, and reframe opinions as questions tied to goals. Avoid sessions that are too long or only negative. Source: https://www.nngroup.com/articles/design-critiques/
- Figma (Noah Levin, 2019) uses six formats: standard (context, clarifying questions, feedback round-the-room or popcorn, then follow-ups), jams, pair critique (no more than three people), silent critique (written, good for volume or remote work), print-out and FYI. Source: https://www.figma.com/blog/design-critiques-at-figma/
- **Vesconte fit:** silent critique is the natural agent format. Each critic writes independently, and a consolidator merges the results.

### 2.2 How quality-obsessed teams keep the bar

- **Stripe (Katie Dill):**
  - Quality has three levels, checked in order: utility, usability, beauty.
  - "Walk the store": PMs, engineers and designers use the product end to end, screenshot it, check language against the style guide and log bugs.
  - Essential journeys: the top 15 flows are friction-logged and scored each quarter on a five-colour scale, "to avoid false precision". The scores sit on a company scoreboard.
  - A quality checklist covers copy, motion, load and transitions, but is "neither comprehensive nor sufficient".
  - Reviews go straight into the prototype, with minimal presenting.

  Source: https://creatoreconomy.so/p/how-stripe-crafts-quality-products-katie-dill
- **Friction-log structure:** context (persona and goal), pros and cons, then a detailed stream of consciousness. Highlight joys too, stay objective and use visuals. Source: https://newsletter.pragmaticengineer.com/p/stripe-part-2
- **Linear:**
  - "We evaluate decisions by asking 'does this improve quality?'"
  - Groups of 3–5 people with taste beat committees. There are no handoffs.
  - Incomplete work is tested internally first.
  - Zero-bugs policy: issues are fixed within seven days.

  Source: https://linear.app/now/why-is-quality-so-rare
- **Linear's design projects:** verify the problem first. Alternate overall-design feedback with detail feedback. Get feedback early and leave polish until later. Source: https://linear.app/method
- **Karri Saarinen's rules** include: the spec is the baseline, not the finish line; reduce scope to increase quality; the best design is opinionated, for a specific user. Source: https://www.figma.com/blog/karri-saarinens-10-rules-for-crafting-products-that-stand-out/
- **Linear has no formal design reviews.** That works because the reviewers are founders with taste who sit in project meetings. Source: https://www.lennysnewsletter.com/p/how-linear-builds-product (partly paywalled). **Vesconte fit:** our founder has the taste but cannot sit in every project. The agent loop must therefore filter work *before* it reaches him, using his past judgements.

### 2.3 What AI agents can do credibly: the evidence

| Method | Agent alone? | Evidence |
|---|---|---|
| Heuristic evaluation of screenshots | **Partly.** A first pass only. | GPT-4o overlapped 21.2% with three experts, and about 24% of its raw issues were false positives. It was better on H2/H8 (copy, minimalism) and weak on H3/H6/H7 (interaction) (https://arxiv.org/abs/2506.16345). GPT-4 precision was 0.60 vs 0.83 for experts, and recall was similar. It missed global and advanced visual issues and grew less useful on revised designs (https://arxiv.org/abs/2403.13139). One 2025 multimodal study reports 73–77% of issues found vs 57–63% for five evaluators, but it is weak on conventions and cross-screen issues (https://arxiv.org/abs/2507.02306, abstract only). |
| Calibrated critique (few-shot) | **Better, not equal.** | UICrit: zero-shot Gemini produced 13% valid comments. Retrieved few-shot examples plus coordinate labels gave +55%. Experts rated it 0.48 vs 0.75 for human critique, and hallucinations remain. Splitting critique and localization into two calls helped (https://arxiv.org/abs/2407.08850). |
| Aesthetic ranking | **Weak in absolute terms. Use pairwise.** | GPT-4V scored 51.6% on pairwise "which UI is better", near chance. Designer agreement is itself low (α 0.37) (https://arxiv.org/abs/2404.12500). |
| Cognitive walkthrough on a screenshot sequence | **Yes, for learnability.** | The method requires no users by design (NN/g). The agent's weakness on interaction heuristics argues for walking real rendered states, not static mockups. |
| Competitive teardown | **Yes.** | A desk method (NN/g competitive review). Agents are good at desk research (NN/g synthetic users article). |
| Copy and consistency checks | **Yes, and mostly by script.** | These are deterministic rules. An LLM is strongest on H2/H8, which are the copy-related heuristics. |
| Synthetic usability tests and personas | **No. Pilot only.** | NN/g: "Supplement, don't substitute". Synthetic users were overoptimistic, listed "seemingly everything" as needs and gave favourable, vague concept feedback (https://www.nngroup.com/articles/synthetic-users/). They also showed mode collapse (84% vs 70%, more than 50 labels collapsing to about 12) (https://www.nngroup.com/articles/synthetic-users-vs-human-respondents/). GPT first clicks differed from humans in 53% of tasks; single personas reached 96% divergence; personas and CoT added "believability" without fidelity (https://arxiv.org/abs/2605.18302). UXAgent was never validated against human data (https://arxiv.org/abs/2504.09407). |
| Discovery: opportunities, priorities, willingness to pay | **No.** | Synthetic users cannot prioritise needs and are sycophantic (NN/g). Torres: opportunities come from customer stories. |
| Taste and acceptance | **No.** | The decision register says "The founder is the accountable Product and Visual Approver"; screenshots and CI never substitute for that. |

**Conclusion.** Agents can credibly do desk work and inspection: teardowns, heuristic passes, walkthroughs, copy and pattern linting, and pairwise before/after critique. They should be calibrated with our own examples and run several times independently. People must decide what matters (opportunities, priorities, taste), and real behaviour must come from the founder and real users.

### 2.4 What went wrong in the rejected wave, mapped to the methods

| Failure (from the brief and founder feedback, 30/11) | Method that catches it | Cheapest catch |
|---|---|---|
| Long explanatory paragraphs | H8; Stripe checklist (copy); Shape Up no-go | Word-budget lint on visible strings |
| Copy that leaks internals ("rather than bolted onto the old screener") | H2 (users' language) | Banned-phrase lint; this extends `ticker-reader-copy.test.ts`, which already bans "canonical", "payload" and similar |
| New empty/error pattern instead of PromptPanel | H4; design-system reuse | Pattern lint: no new `*Empty*`/`*Error*` component; states import `PromptPanel` |
| Reviewed only by tests and contrast | No critic and no walk-the-store | The review loop below |

One more cause: the design docs disagree. `docs/design/synthetic-research.md` still describes "Source Serif headings" and "ochre keyboard focus". `design-system.md` says Plex Sans everywhere, with blue/ocre accents per theme. `visual-references.md` lists Source Serif 4 under the editorial typography exemplar. Agents that read all three get contradictory direction. The design-system track should resolve this. It matters to the process because the critic's rubric must cite exactly one source of truth.

## 3. Proposals for Vesconte

### 3.1 The review loop for redesign waves

The loop has five roles: **Product** (shaper), **Writer**, **Designer** (implementer), **Critic** and **Founder**. Product, Writer and Critic are agent roles that can run in one agent sequentially, except the Critic. The Critic must be a *separate* agent with fresh context, so it cannot defend its own work.

The order is cheapest first. Each stage leaves one artefact in `VESCONTE_ARTIFACTS`.

| # | Stage | Who | Evidence produced | Gate to pass |
|---|---|---|---|---|
| 0 | **Shape** | Product | A one-page pitch: the job (quote the decision-register sentence and name the screen's role in it), one specific story of the current struggle, appetite, a breadboard in words (places, affordances, connections), rabbit holes, no-gos, and a **reuse inventory** of the existing components it must use (PromptPanel for invite/locked/error/empty, SegmentedControl, LeadStat, ChapterNote, Card tones…) | Breadboard covers every state; no-gos include "no explanatory paragraphs" and "no new state component". Founder sees it only if the direction is new ("meaningful" path in `docs/agents/workflow.md`) |
| 1 | **Copy deck** | Writer | A table of every visible string per place, with its budget and actual word count. Budgets are in §3.2 | All strings within budget; no reasons for absence; no internals; buttons are verbs |
| 2 | **Build + capture** | Designer | Implementation on a managed branch (unpublished during this redesign, per the founder's 30/11 rule). A screenshot set: before and after × {390, 1440} × {light, dark} × {default + each state} for changed screens only | Builds; e2e and contrast pass |
| 3 | **Mechanical gates** | Script (no LLM) | Copy lint, pattern lint, contrast, overflow at 320 px, console errors | All green. A failure goes back to stage 2 with no critic spend |
| 4 | **Critic passes** (silent critique) | Critic ×2–3, independent | **A, heuristic:** Nielsen 10, with each finding rated 0–4 and stated as *standard → gap → fix* (UICrit/Sadler format), with the screenshot and region. **B, craft and pairwise:** for each screen, "is the after better than the before? Which wins on hierarchy, density, first glance (2 s squint), consistency with design-system.md?", with a forced choice and one sentence. **C, walkthrough** (new flows only): the four questions per step for the top task, "find which watchlist company needs attention and why". Each critic gets 3–6 few-shot examples from the founder judgement library (§3.4) | No finding rated ≥3 in the consolidated list (mean of passes); every screen wins or ties the pairwise check against "before"; no walkthrough step fails. At most **two fix rounds**, then escalate with the open findings |
| 5 | **Walk the store** | Product (a different agent from the designer) | A friction log for the whole journey in the running app (local or Preview): context, pros and cons, stream of consciousness, a joy or two, and a five-colour score per journey | Journey yellow or better; regressions vs the previous wave score are named |
| 6 | **Founder review** | Founder | One **contact sheet**: before/after pairs in a grid, at most one line per screen, the consolidated severity table (≥2 only) and **at most three** open decisions phrased as choices | Founder verdict per screen: accept, change or reject, with a one-line reason |
| 7 | **Learn** | Product | Verdicts are appended to the judgement library; any new recurring failure becomes a lint rule or a critic few-shot | Verdicts are recorded before the next wave starts |
| 8 | **Real users** (per release, not per wave) | Founder plus 5 users | A 3-day discount study (plan, test 5, analyse) on the top task; afterwards, usage events from `lib/analytics-events.ts` | Founder-owned; agents draft the tasks and the synthesis only |

**Why this order:**
- Copy comes before layout because the failure was words. Shape Up treats interface copy as an affordance in the breadboard.
- Scripts come before models because they are cheap and deterministic.
- Independent critics come before the founder because Nielsen's single-evaluator rule applies to models too, and because the founder's time is the scarcest resource.
- Pairwise before/after uses Shape Up's "compare to baseline" and avoids unreliable absolute scores.

**Keeping it cheap:**
- Critics see only changed screens, at two viewports and two themes. The full six-viewport matrix in `docs/qa/viewport-matrix.md` stays a QA concern, not a critique input.
- Pass C runs only for new flows. Passes A and B can share one model call per screen if the budget is tight, but the critic must still be a separate agent from the designer.
- The rubric is coarse: Nielsen 0–4 and Stripe's five colours, "to avoid false precision".
- Mechanical failures never reach a model.
- The judgement library is reused across waves; nothing is re-derived.
- The founder reads one contact sheet per wave.

### 3.2 Rules and budgets to write into the design system or a team skill

The copy budgets should be checked by script against visible strings, by extending the AST extractor in `tests/ticker-reader-copy.test.ts`. The numbers below are proposals. The writing-focused research track may refine them; the founder should confirm them once.

| Element | Budget |
|---|---|
| Page title | ≤ 4 words |
| Section or chapter heading | ≤ 5 words |
| Lead line under a heading | ≤ 1 sentence, ≤ 14 words, optional |
| Card or LeadStat context | ≤ 10 words |
| Button | 1–3 words, starting with a verb |
| PromptPanel title | ≤ 6 words |
| PromptPanel description | ≤ 1 sentence, ≤ 16 words |
| PromptPanel points | ≤ 3 |
| Any visible paragraph on an app screen | **≤ 25 words**; anything longer is a lint failure unless the file is on an allow-list (FAQ, legal, methodology) |
| Words per screen above the fold at 1440 px (excluding numbers, tickers, table cells) | ≤ 60 (a review metric, reported in the contact sheet) |

**Banned in visible copy:**
- explaining why something is missing ("we do not stand behind", "not yet available because");
- comparisons with the old UI ("rather than", "unlike the old", "bolted onto");
- internal names (the existing list plus "screener v1", "wave", "redesign", "backend", "pipeline", "model registry");
- first-person-plural justification ("we built", "we chose").

**Pattern rules (lint plus critic checklist):**
- Invite, locked, error and empty states use `components/ui/PromptPanel.tsx` inside `components/ui/Dialog.tsx`. There is no new EmptyState or dashed-box component. A block whose data has not arrived uses the existing `BeingBuilt`.
- Any new component under `components/ui/` requires a reuse note in the pitch naming the existing component it could not use and why.
- Each screen has one primary action and at most one accent-coloured area of emphasis, per design-system.md ("should not cover large areas").

**Critic finding format:** each finding has an id, screen, viewport and theme, region, heuristic (H1–H10 or design-system rule), severity 0–4, standard, gap and fix. A finding without a screenshot region is dropped. This follows UICrit's lesson that unlocalised critiques are where hallucinations hide.

### 3.3 Skills: adopt, adapt, drop

Install or publish nothing without approval. Per memory, durable team skills go to the finance-adaptive-agents catalog through the Team Skills workflow.

| Skill | Where it lives | Decision | Why |
|---|---|---|---|
| `design:design-critique` | the `design` plugin's `design-critique` skill (already available locally) | **Adapt as the base of the Critic role.** | Its structure (first impression, usability, hierarchy, consistency) is sound. It lacks Nielsen 0–4 severity, region localisation, pairwise before/after, word counts, Vesconte's design-system and PromptPanel rules, and few-shot calibration. Its emoji three-level severity should be replaced by 0–4 |
| `design:ux-copy` | same plugin, `ux-copy/SKILL.md` | **Adopt for the Writer role**, with §3.2 budgets layered on top | Purpose-built for microcopy, empty states and CTAs |
| `design:user-research` and `design:research-synthesis` | same plugin | **Adopt for stage 8 only** (drafting tasks and synthesising the founder's sessions) | Plans *real* research. Do not use them to generate synthetic participants |
| `design:accessibility-review` | same plugin | Keep as part of the mechanical and A11y check | Already covered by contrast e2e, but adds keyboard and touch review |
| ui-skills `jakubkrehel/better-writing`, `pbakaus/distill`, `dammyjay93/interface-design` | ui-skills CLI (named in founder memory 30/11) | Keep, as the writing and app-screen tracks recommend | Out of this track's scope; listed so the Writer and Designer roles load them |
| **New team skill: `vesconte-design-review`** | to draft in finance-frontoffice `docs/design/review-loop.md` first, then propose to the catalog | **Create** | Encodes stages 3–7: the gate table, critic prompt, finding format, contact-sheet template and judgement-library format. It is the missing ritual |
| **New team skill: `vesconte-product-shaping`** | same route | **Create** | Pitch template (Shape Up five parts plus job sentence plus reuse inventory) and breadboard-in-words format. It replaces free-form briefs; `docs/design/brief-template.md` can link to it |
| Synthetic-persona usability testing (any tool) | n/a | **Drop as evidence.** Allow only for piloting task wording | NN/g, Kuric 2026, UXAgent: no fidelity to humans |
| "Tests + contrast = reviewed" | current practice | **Drop** | `docs/product/decision-register.md` already says technical checks never substitute for acceptance. The loop above makes that operational |

### 3.4 The founder judgement library

This is the cheapest highest-value asset.

- **Location:** proposed as `docs/design/judgements/` in finance-frontoffice, one file per wave.
- **Entry fields:** date, screen, before and after screenshot paths (or Preview URL), verdict, the founder's one-line reason verbatim, and the rule it produced.
- **Seed:** the 30/11 rejection ("slop website", internals leaking, the invented empty state) and the accepted precedents already in design-system.md. Those are the Fundamentals measure colours of 9/11, with washes rejected as "haze", and the Financials flow colours of 4/11.
- **Uses:**
  1. Critic few-shot examples, retrieved by screen similarity (the UICrit method).
  2. A source for new lint rules.
  3. A pairwise test set: before each wave, check that the critic agrees with past founder verdicts. Below about 80% agreement, the critic prompt needs work before it is trusted. The 80% figure is a proposal and has not been validated.

### 3.5 What the founder and real users must still do

- **Founder:**
  - approves new direction at the Shape stage for meaningful work only;
  - gives per-screen verdicts on the contact sheet;
  - confirms the copy budgets once;
  - names three to five real users (self-directed investors) for a five-user round per release.
- **Real users:** the top task and the open opportunities on the tree. Agents may draft the test plan, run the cognitive walkthrough beforehand to remove obvious failures, and synthesise notes. They may not stand in for the participants.

## 4. What could not be verified

- **HEART framework:** only the CHI 2010 abstract was fetched. The five categories and the goals-signals-metrics steps are cited from general knowledge, not read.
- **Moesta switch timeline:** the stage names were not on the fetched page; only the four forces were verified. The exact Intercom "When…, I want to…, so I can…" template was not on the fetched Intercom page.
- **Ulwick's desired-outcome grammar** (direction + metric + object of control + clarifier) was not found on the pages read. The opportunity formula was verified.
- **Partial reads:** Lenny's "How Linear builds product" was paywalled after question 7, and the Pragmatic Engineer Stripe piece after the friction-log section. Figma's critique article was truncated; its last format details rest on a summary.
- **Abstract only:** arXiv 2507.02306 (multimodal heuristic evaluation, 73–77% vs 57–63%) and 2412.16829 (iterative visual prompting). These are not peer-reviewed in the version read, and their numbers conflict with Guerino 2025's 21% overlap. Treat LLM heuristic recall as model- and setup-dependent.
- **Not validated on current models or on Vesconte:** none of the LLM-critique studies used current frontier models or data-dense finance screens. The 80% critic–founder agreement threshold and all word budgets in §3.2 are proposals to calibrate, not sourced numbers.
- **Linear and Notion:** a Linear search for recent "redesign" issues returned nothing relevant (PRD-6, ENG-303, ENG-52 were unrelated). No Notion page was read. The rejected wave's own issue and brief were not read; its failures are taken from the shared brief and the founder memory of 30/11.
- **Repository reads:** in full, `AGENTS.md`, `docs/design/design-system.md`, `brief-template.md`, `synthetic-research.md`, `motion-guidelines.md`, `docs/agents/roles.md`, `workflow.md`, `docs/product/decision-register.md` (38 lines) and `docs/qa/viewport-matrix.md`. In part, `docs/design/visual-references.md` (lines 1–80 of 253), `components/ui/PromptPanel.tsx` (first 40 lines) and `tests/ticker-reader-copy.test.ts` (first 60 lines). Not read: `components/stocks/fundamentals/*` (other tracks).
