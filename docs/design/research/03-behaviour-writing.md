# 03 — Human behaviour for product, and UX writing / content design

> Preserved on 2026-12-01 from the redesign orchestrator's temporary scratch directory. The text is as the researcher wrote it on 2026-11-30, except that local machine paths were replaced. It is research, not runtime truth: where it disagrees with [`design-system.md`](../design-system.md) or a dated entry in [`founder-verdicts.md`](../founder-verdicts.md), those win. Index and coverage: [README](README.md).
>
> What changed since it was written:
> - §3.1 proposes one `vesconte-content-design` skill and a `content-design.md` doc. The rules went into the `vesconte-ui-writer` skill and `design-system.md`, "Copy"; no separate doc was created.
> - §3.2 proposes "—" with an accessible name for a missing value. That is unresolved across the site: see the playbook, "Known inconsistencies".

Track owner: research sub-agent (Claude), 2026-11-30. Research only; no repository was edited.
Repo context read: `finance-frontoffice/docs/design/design-system.md`, `docs/design/visual-references.md` (copy-related lines), `components/ui/PromptPanel.tsx`, `tests/ticker-reader-copy.test.ts`, and the founder feedback memory of 30/11 (short copy, PromptPanel states).

---

## 1. Summary (what our agents must learn)

1. **People scan; they don't read.** On an average page users read at most 28% of the words, more likely 20%. 79% scan, 16% read word by word. Write for the scanner: front-load the first two words, make headings carry the meaning, and cut prose by half or more (NN/g).
2. **Shorter text measurably works better.** Concise text tested 58% more usable, scannable layout 47%, objective (non-promotional) language 27%, all three together 124% (NN/g 1997). This is the evidence behind the founder's "design and flow, not paragraphs".
3. **Never write about the product, the page or how we built it.** Self-justification ("rather than…", "we do not…"), describing the page ("this view shows…") and internal terms are the clearest slop tells. They are also flagged by Wikipedia's AI-signs list and the humanizer skill (patterns 5, 24, 25). Say the fact or say nothing.
4. **Every element has a word budget, and the critic counts it.** Atlassian: message titles 3–4 words, body 1–2 sentences, CTA 1–2 words. GOV.UK: split sentences over 25 words; titles ≤65 characters; summaries ≤160 characters. Section 3.2 sets Vesconte's budgets.
5. **Error, empty, locked and invite states use one pattern, PromptPanel, with one structure:** what happened → how to continue, one verb button. Leave out apologies, "please", "oops", internals and reasons for absence (GOV.UK, Atlassian, NN/g, better-writing).
6. **How you present a number changes what investors do.** Showing losses in red increases risk aversion (Bazley et al. 2021). Price charts make people extrapolate from the recent past, while return charts make them use the whole history (Glaser et al. 2019). Checking results more often makes investors more loss-averse (Gneezy & Potters 1997). Retail investors buy whatever grabs attention (Barber & Odean 2008). A research product should default to long horizons, give context before change, and use colour only for direction.
7. **Engagement tricks used on traders are a red line.** The FCA tested flashing prices, push notifications, leaderboards, and points with prize draws on 9,000+ people. These features raised trading frequency and risk-taking, most of all among lower-literacy and 18–34 users. Vesconte must not use streaks, confetti, "most moved" hero lists, or red/green flashing.
8. **Trust comes from verifiable facts, not from claims.** Stanford's ten credibility guidelines ask for verifiable sources, a visible update date, restraint with promotion and zero errors, typos included. NN/g adds up-front disclosure and showing value before asking for a sign-in. Fake proof and puffery cost trust.
9. **A good look hides problems, so the critic must test tasks, not admire screens.** NN/g's aesthetic-usability effect: "A pretty design can make users forgiving of minor usability problems, but not of large ones". Review runs as a deterministic lint, then a screenshot critique by an agent that did not write the page, using the removal test.
10. **Copy proven rules and tools; don't invent theory.** Adopt `jakubkrehel/better-writing` (rules plus a detection table), `mengto/no-ai-design-slop` and `mengto/audit-ai-design-slop` (removal test), and humanizer's pattern catalogue for prose. Extend the repo's existing `ticker-reader-copy.test.ts` AST scanner into a site-wide copy lint. Drop `stop-slop` and `anti-ai-slop-writing` as primary skills: they are written for social and blog prose and conflict with UI conventions.

---

## 2. Findings with sources

### 2.1 How people read screens

| Finding | Rule an agent can check | Source |
|---|---|---|
| Users read ≤28% of words per visit, ~20% likely. Only on pages of ≤111 words do they read about half. | Treat every prose word as cost. In app screens, keep prose (sentences, not labels/data) to ~50 words per viewport. | https://www.nngroup.com/articles/how-little-do-users-read/ |
| 79% always scanned, 16% read word by word. Concise +58%, scannable +47%, objective +27%, combined +124% usability. | Halve word count against the first draft. Remove boastful language. One idea per paragraph, conclusion first. | https://www.nngroup.com/articles/how-users-read-on-the-web/ |
| F-pattern appears when the page is a "wall of text" with no bolding, bullets or subheadings. The first words on the left get the most fixations. | Put key points first. "Start headings and subheadings with the words carrying most information". Use information-bearing link text, never "more". | https://www.nngroup.com/articles/f-shaped-pattern-reading-web-content/ |
| Scanning patterns from worst to best: F, spotted, layer-cake, commitment. Layer-cake (reading headings only) is "by far the most effective". Bypassing: people skip list items that all start with the same words. | **Headings-only test:** reading only the headings must give the gist of the page. No list items may share the same first word. | https://www.nngroup.com/articles/text-scanning-patterns-eyetracking/ |
| Users see ~2 words of list items. For 35% of links, the first 11 characters told users nothing. Failures: "bland, generic words", made-up terms, "blah-blah" first (e.g. "Introducing"). | **First-2-words test** on every heading, link, button, menu item and table header. | https://www.nngroup.com/articles/first-2-words-a-signal-for-scanning/ |
| Users often leave in 10–20 s. Pages must state their value within 10 s. | **5-second test:** from a screenshot, a critic must say what the page is and what the primary action is. | https://www.nngroup.com/articles/how-long-do-users-stay-on-web-pages/ |

Caveat: the reading studies date from 1997–2011. NN/g reviewed the F-pattern article in 2026, and the direction still holds.

### 2.2 Cognitive load and the Laws of UX, applied to a dense data product

Sources: https://lawsofux.com/ (individual pages), https://www.nngroup.com/articles/minimize-cognitive-load/, https://www.nngroup.com/articles/progressive-disclosure/, https://www.nngroup.com/articles/aesthetic-usability-effect/

| Law | Vesconte rule |
|---|---|
| **Cognitive load:** extraneous load is processing that doesn't help. NN/g: clutter means "redundant links, irrelevant images, and meaningless typography flourishes". | Every element passes the removal test (§3.4). Explanatory copy counts as extraneous load whenever the UI already shows the same thing. |
| **Tesler (conservation of complexity):** "Designers should absorb as much as possible". | The system absorbs complexity: no paragraphs explaining how a score or chart works on the main surface. Put it behind one disclosure (ⓘ or "How it's calculated"), at most two levels deep (NN/g). |
| **Hick / choice overload** | One primary action per view. Recommended or default options are pre-selected. Long option lists get search or filter. |
| **Jakob** | Use finance conventions (tickers, % change with sign, tables with right-aligned tabular numbers, period selectors like 1Y/5Y/Max). Don't invent new metaphors for standard things. |
| **Miller** | Lawsofux itself says not to use "7±2" to justify limits. Use chunking instead: group by meaning, with visible headings. |
| **Proximity / common region** | Group with spacing before borders. A card only when the boundary means something (no-ai-design-slop agrees: "Use proximity before containers"). |
| **Von Restorff** | One thing stands out per view. The accent marks only where the reader is (this matches the design system). Restraint, "so emphasis doesn't compete or look like ads". |
| **Doherty (<400 ms)** | Show feedback within 400 ms: skeletons that keep layout, never a "No data" flash while loading (NN/g: inaccurate empty-state messages during loading are "particularly harmful"). |
| **Peak-end** | Error, empty and end-of-task moments decide how people remember the product. PromptPanel moments deserve the same polish as the hero. |
| **Zeigarnik / goal-gradient** | lawsofux suggests "artificial progress". **Ethical limit:** don't fake progress or completion meters to drive research or trading volume. Use these laws only for real multi-step tasks (e.g. account setup). |
| **Aesthetic-usability** | Attractive design hides usability problems in review. The critic must run tasks (find X, compare Y) on screenshots and the running page, not judge looks. |
| **Serial position** | Most important item first, second most important last. Navigation keeps key items at the ends. |

### 2.3 Pre-attentive processing for data

Source: https://www.nngroup.com/articles/dashboards-preattentive/

- Pre-attentive attributes: length, area, angle, 2D position, colour. Show quantities with **position and length** (bars, lines, dots).
- "Color should not be used to communicate information about quantitative values or magnitude". Use colour for categories, reinforced by shape or grouping. The Fundamentals measure colours are categorical, which is consistent with this.
- Avoid pie, donut, gauge, 3D and treemap charts for quick comparison. Up to 4.5% of people have some colour-vision deficiency, so never rely on colour alone.
- Not fetched this session, but the same ranking is in Cleveland & McGill (1984): position > length > angle/area > colour saturation.

### 2.4 Trust and credibility

| Source | Checkable rules |
|---|---|
| Stanford Web Credibility Guidelines (Fogg 2002, 4,500+ participants), https://credibility.stanford.edu/guidelines/index.html | 1. Make accuracy easy to verify (cite sources). 2. Show a real organisation. 3. Show expertise. 4. Show honest people behind it. 5. Make contact easy. 6. Look professional for the purpose. 7. Be easy to use and useful. 8. Update often, or at least show it was recently reviewed. 9. Use restraint with promotion. 10. "Avoid errors of all types", typos and broken links included. |
| NN/g trustworthiness, https://www.nngroup.com/articles/trustworthy-design/ | Four factors: design quality, up-front disclosure, comprehensive and current content, connection to the rest of the web. Asking for information before providing value is "a breach of trust", so gating comes after value. |
| Surveys on AI content (commercial sponsors, self-reported): Kinsta https://kinsta.com/blog/ai-discovery-trust/, Optimizely https://www.optimizely.com/company/press/ai-trustworthiness-uk/; counter-evidence arXiv 2309.02524 https://arxiv.org/pdf/2309.02524 | ~58% say they trust content less once they suspect AI, and ~62% of UK consumers trust marketing less since brands began using AI. A controlled study found **no credibility difference** when people judged the actual text. Inference: people don't punish AI text as such; they punish the generic, puffed-up style they associate with it. Fix the style and the tell goes away. |

Vesconte application: every number gets an as-of date (already the `ChapterNote` pattern) and a source a reader can follow. No invented metrics or testimonials. Locked and invite PromptPanels appear after the user has seen value. A copy lint catches typos and duplicate words.

### 2.5 Behaviour models, with ethical limits

- **Fogg B=MAP:** "Behavior happens when Motivation, Ability, and a Prompt come together at the same time". It names three prompt types: facilitator, signal and spark. https://behaviormodel.org/ , https://behaviormodel.org/prompts
  Use it to make **desired research behaviour** easy, such as saving to a watchlist or reading a full filing: raise ability (fewer steps) and give a timely, relevant prompt. Don't use it to raise trading frequency.
- **Hooked (Eyal) / Manipulation Matrix:** the source page returned 404 (not verified). Our test, built from regulator evidence instead: *would this feature make a user trade more often or take more risk without new information?* If yes, don't build it.
- **Regulators on digital engagement practices:**
  - SEC 2021 request for comment on "behavioral prompts, differential marketing, game-like features": https://www.sec.gov/news/press-release/2021-167
  - FCA 2022 survey of 3,000+ app users: confetti, points, badges, leaderboards, lists of the largest 24-hour movers, red/green flashing, and leverage defaulted high. About 1 in 5 showed problem or at-risk gambling scores. https://www.fca.org.uk/publications/research-articles/gaming-trading-how-trading-apps-could-be-engaging-consumers-worse
  - FCA 2024 experiment, n>9,000, testing flashing prices, push notifications, a trader leaderboard, and points with a prize draw: these "can lead to changes in both trading and frequency and investment risk", with larger effects for lower financial literacy, women and ages 18–34. https://www.fca.org.uk/publications/research-notes/research-note-digital-engagement-practices-trading-apps-experiment

### 2.6 Behavioural finance: how a research product should show scores, changes and risk

| Evidence | Implication for Vesconte |
|---|---|
| **Red affects risk.** Eight experiments with 1,451 people found that red for financial data changes risk preferences, return expectations and trading. A university summary reports 15–30% less risk-taking than black. The effect is absent in colour-blind people and muted in China. Bazley, Cronqvist & Mormann, *Management Science* 2021. https://papers.ssrn.com/ab_id=2992812 , https://news.ku.edu/news/article/2021/03/29/red-color-impacts-investor-behavior-financial-research-reveals | Use red only for losses and negative changes, never for categories such as costs (the terracotta exception already handles this) or for warnings unrelated to performance. Always pair colour with a sign (−/+) or arrow. No flashing. |
| **Price vs return framing.** Price line charts lead people to extrapolate "only from the most recent past". Return charts plus return questions lead them to "take the entire available past information into account". The effect is 1.1–2.4 percentage points per month on expectations. Glaser, Iliewa & Weber, *Journal of Finance* 2019. https://ideas.repec.org/a/bla/jfinan/v74y2019i6p2997-3039.html | Next to a price chart, show period returns (annualised, several horizons). Default to a long range, not 1D. Label the period on every change ("+12% · 1Y"). |
| **Myopic loss aversion.** "The more frequently returns are evaluated, the more risk averse investors will be" (Gneezy & Potters 1997; Benartzi & Thaler 1995 theory). https://Rady.ucsd.edu/_files/faculty-research/uri-gneezy/evaluation-periods.pdf | Don't push daily P&L or score changes. Watchlist changes come as an opt-in digest, not real-time alerts. |
| **Attention-driven buying.** Individual investors are net buyers of stocks in the news, with abnormal volume or extreme one-day returns. Barber & Odean, *RFS* 2008. https://ideas.repec.org/a/oup/rfinst/v21y2008i2p785-818.html | No "Top movers" or "Trending" as the homepage hero. If movers appear, they need context (why, which horizon) and must not dominate. |
| **Anchors.** Investors anchor on the 52-week high, which is "often featured in financial websites". Retail investors "naively interpret higher target returns as positive news", although targets are upward-biased. https://cambridge.org/core/journals/journal-of-financial-and-quantitative-analysis/article/investor-behavior-at-the-52week-high/5D1C7CA21396521F3B41D91B06A25BE1 , https://res-certification.cboe.com/resources/education/research_publications/AnalystPriceTarget.pdf | Show the 52-week range as a range bar, not a hero figure. If price targets ever appear, show the dispersion and track record, not one number. |
| **Graphical risk displays and simulated experience** improved how well people understood risk and raised risky allocations. Kaufmann, Weber & Haisley, *Management Science* 2013. https://ideas.repec.org/a/inm/ormnsc/v59y2013i2p323-340.html | Show risk as distributions and ranges (e.g. drawdown history, a band of outcomes), not a single adjective ("Low risk"). |

**Rules for scores and verdicts** (inference from the evidence above; a reasoned proposal, not a tested one):
1. A score always shows its scale, its date and one peer reference: "Quality 58/100 · 41st of 120 peers · 1 Dec".
2. A change always shows its base and period: "58, was 64 on 1 Oct", not "−6" or "dropped sharply".
3. Uncertainty is stated in numbers (range, hit rate, sample size), never in hedging words ("may", "potentially").
4. Model output is never phrased as an instruction to trade ("Buy"). Use a descriptive verdict with its evidence count (the existing "dial + votes in words" pattern).
5. No overconfidence tells: "guaranteed", "will", "clearly", "proven" about future prices.

### 2.7 UX writing / content design: checkable rules

| Rule | Sources |
|---|---|
| **Sentence length:** split sentences over 25 words. Aim for an average of about 15. Paragraphs have at most 5 sentences on content pages. | GOV.UK clear language https://guidance.publishing.service.gov.uk/writing-to-gov-uk-standards/writing-guidelines/clear-language/ ; Australian Style Manual |
| **Plain English, specialists included:** "Even when writing for a specialist audience…everyone can understand". Use buy not purchase, help not assist, about not approximately. | same |
| **Words to avoid (GOV.UK A–Z):** agenda, advance, collaborate, deliver, deploy, empower, facilitate, focus, foster, impact, incentivise, initiate, key, leverage, liaise, overarching, progress, promote, robust, streamline, strengthening, tackle, transform, utilise, going forward, in order to, hub, portal, one-stop shop. (The list came from a model summary; check against the live page.) | https://guidance.publishing.service.gov.uk/writing-to-gov-uk-standards/style-guides/a-to-z-style-guide/ |
| **Titles:** ≤65 characters. Make sense on their own. No content type in them. Sentence case everywhere. Summaries ≤160 characters, active, with a verb. | GOV.UK clear titles and summaries |
| **Sentence case** in titles, headings, menu items, labels and buttons. No periods in headers, titles, tooltips or menu names. | Atlassian https://atlassian.design/foundations/content/language-and-grammar ; Microsoft https://learn.microsoft.com/en-us/style-guide/top-10-tips-style-voice |
| **Message budgets:** titles "three to four words where possible", body "1 to 2 sentences", CTA "1 or 2 words". Empty state: "Include the reason for the empty state and where they can go next". "Avoid repeating content from the title". | Atlassian https://atlassian.design/foundations/content/designing-messages/error-messages , …/empty-state |
| **Errors:** say what went wrong and how to fix it. Never use "please", "sorry", "valid/invalid", "oops", "an error occurred", jargon codes, or blame words ("forbidden", "illegal", "you forgot"). Atlassian adds: "If you don't know the reason for an error, don't make one up". NN/g groups the guidance into visibility, communication and efficiency, with a 12-guideline rubric. | GOV.UK Design System https://design-system.service.gov.uk/components/error-message/ ; NN/g https://www.nngroup.com/articles/error-message-guidelines/ , https://www.nngroup.com/articles/error-messages-scoring-rubric/ |
| **Empty states:** don't leave a state blank. Say what could be here and how to fill it, and give a direct path. During loading, show progress, not "No records". | NN/g https://www.nngroup.com/articles/empty-state-interface-design/ |
| **Buttons:** verb + noun ("Create order"), except common actions (Save, Cancel, Close). One verb per action across the product. Polaris "Don't": "New order", "Buy". | Polaris https://polaris.shopify.com/patterns/common-actions/best-practices ; https://shopify.dev/docs/apps/design/content |
| **Character rules:** no exclamation marks in UI or failure messages. No "e.g./i.e./etc./&". Use digits. "to" in ranges. Avoid gerunds. Avoid truncation. Use contractions. Avoid "there is/there are". | Atlassian; Mailchimp https://styleguide.mailchimp.com/grammar-and-mechanics/ ; Microsoft |
| **Links** describe their destination; no "click here" or bare "learn more". | Mailchimp writing-for-accessibility; better-writing |
| **Voice is one, tone flexes with the stakes.** Errors, destructive actions and money get calm, plain copy with no playfulness. | better-writing (table); Podmajersky's voice chart (secondary sources only, §4) |
| **Patterns over prose:** Podmajersky treats UX text as reusable patterns (titles, buttons, descriptions, errors, empty states, confirmations). A secondary source attributes "≤3 words per button" and "{Verb} the {noun}" to her. | https://www.oreilly.com/library/view/strategic-writing-for/9781492049388/ (preview blocked, 403); https://uxplanet.org/read-this-before-your-next-ux-project-8a755bc25958 |
| **Message hierarchy per state:** (1) the one fact the user needs now, (2) the next action, (3) context only if it changes the decision. "Say each idea once". | `pbakaus/clarify` skill |

### 2.8 "AI slop": what readers perceive, and what can be detected automatically

**Primary evidence on tells**
- **Wikipedia: Signs of AI writing** (WikiProject AI Cleanup), https://en.wikipedia.org/wiki/Wikipedia:Signs_of_AI_writing
  - Importance puffery: "stands/serves as", "is a testament", "pivotal/crucial/vital role", "underscores its importance", "evolving landscape", "indelible mark", "setting the stage".
  - Superficial -ing analyses: "highlighting/underscoring/ensuring/reflecting/fostering…".
  - Vague attributions: "experts argue", "industry reports".
  - AI vocabulary: additionally, boasts, crucial, delve, enduring, garner, intricate, interplay, landscape, meticulous, pivotal, robust, showcase, tapestry, testament, underscore, valuable, vibrant, leverage, multifaceted.
  - Copula avoidance: "serves as/features/offers" instead of "is/has".
  - Negative parallelism: "not only…but", "it's not X, it's Y", "Y rather than X".
  - Rule of three; excessive bold; inline-header lists; emoji; heavy em-dash use (only "in combination with other indicators").
  - Chatbot residue: "I hope this helps"; knowledge-cutoff hedges.
  - **Caveats:** human detection is "no better than random chance" for non-experts. The page says not to treat the signs as the problem, since that "could just make detection harder". Judge several tells together.
- **Kobak et al. 2024/25, excess vocabulary in 15.1M PubMed abstracts** (https://arxiv.org/abs/2406.07016): at least 13.5% of 2024 abstracts were LLM-processed. 66% of excess style words were verbs. Top ratios: delves ×28, underscores ×13.8, showcasing ×10.7. Top gaps: potential, findings, crucial. Common set: across, additionally, comprehensive, crucial, enhancing, exhibited, insights, notably, particularly, within. This is an empirical, frequency-based basis for a flag list (not a ban list).

**Design-level slop** (`mengto/audit-ai-design-slop` and `mengto/no-ai-design-slop`; full text read via `npx ui-skills get`)
- "Slop is not a color, font, gradient, card, or animation. It is a choice made by reflex rather than for the product."
- Flag:
  - decorative stacking;
  - cards on every block;
  - repeated icon-heading-description tiles;
  - headings, labels, pills or eyebrows that restate nearby information;
  - "empty superlatives, vague category claims, and generated filler";
  - long centred paragraphs;
  - motion theatre;
  - fake proof.
- **Removal test:** name the element, state its job, remove it mentally; if clarity improves, delete it. Default to subtraction.

**Self-justification, the founder's main complaint** (humanizer, `blader/humanizer`, built from the Wikipedia list):
- Pattern 5, *arguing with no one*: "This isn't about…", "rather than…", "A tempting approach would be…". The text "answers an objection or rejects an option that appears nowhere else".
- Pattern 25, *writing about the document instead of its subject*: what it replaced, how it was assembled ("anything unconfirmed is flagged rather than guessed"), and describing a layout the reader can already see.
- Pattern 24: a heading restated in the first sentence.
- These match the rejected copy exactly: "rather than bolted onto the old screener" and "numbers we do not stand behind".

**What not to copy from anti-slop prose skills:**
- `stop-slop` says to kill *all* adverbs, *all* passive voice and every sentence starting with a Wh- word, and to score out of 50. That is too absolute and tuned for essays.
- `anti-ai-slop-writing` says to use semicolons, "let sentences be ugly", and "reference time, place". Those rules suit social posts and contradict GOV.UK and Atlassian for UI.
- Take their detection lists. Don't take their voice advice.

**Automatic detection that is proven, not invented:**
- **Vale** (https://vale.sh, packages https://github.com/vale-cli/packages): a prose linter with packages that implement the Microsoft and Google style guides, write-good and proselint. Teams such as Grafana and Elastic run it in CI. Custom rules are YAML: existence lists, substitutions, sentence length, capitalisation.
- **In-repo precedent:** `finance-frontoffice/tests/ticker-reader-copy.test.ts` already extracts every visible string (JSX text and string literals, minus logging) with the TypeScript AST. It fails on internal words (`canonical|contract|payload|finance-backend|endpoint|dataset|Pending integration|ENG-\d+`…). Extending this file costs nothing to install and already runs in CI.

### 2.9 Vesconte examples (before → after)

1. **`components/stocks/StockDataExportButton.tsx:114`** (34 words, 3 sentences; uses "rather than" to describe a refusal that hasn't happened):
   - Before: *"The latest revision of each available line item and period, in its reported currency. Includes source, observation dates and quality flags. Up to 500 rows; larger results are refused rather than cut short."*
   - After (13 words): *"Latest figures per line item and period, with sources and dates. Up to 500 rows."*
   - The refusal moves to an error PromptPanel shown only when it happens: statusLabel *Too large*, title *Too many rows*, description *Choose a shorter period to stay within 500 rows.*, action *Change period*.
2. **Founder-cited:** *"…rather than bolted onto the old screener"* → delete. The heading and the controls say what the page is. Never mention a previous version outside release notes.
3. **Founder-cited:** *"numbers we do not stand behind"* → never explain absence. Use an `empty` PromptPanel: statusLabel *No data*, title *No dividend history*, action *See cash flow*. Leave the description out unless it adds a fact.
4. **Score change:**
   - Before: *"The quality score dropped significantly this month, highlighting deteriorating fundamentals."*
   - After: *"Quality 58 · was 64 on 1 Oct · 41st of 120 peers"*.

---

## 3. Proposals for Vesconte

### 3.1 Skills: adopt, keep, drop

| Skill (ui-skills id) | Decision | Why |
|---|---|---|
| `jakubkrehel/better-writing` | **Adopt (core writing skill)** | Rules match NN/g, GOV.UK and Atlassian: verb-first buttons, errors that say how to fix, empty states that point forward, one capitalisation policy, "successfully" and "please" cut. It ends with a **detection-pattern table** a critic can grep. The founder memory already lists it. |
| `pbakaus/clarify` | **Adopt (as a section)** | Message hierarchy per state (one fact → next action → context), and "say each idea once". Short. |
| `mengto/no-ai-design-slop` (builder) + `mengto/audit-ai-design-slop` (critic) | **Adopt** | Removal test; evidence-based P0–P3 table; "do not guess whether AI made it"; preserves art direction. They cover design slop that writing skills miss (eyebrows, pills, repeated tiles, cards everywhere). |
| `blader/humanizer` | **Adopt for prose only** (Research notes, saved AI research, Model Lab write-ups, FAQ) | Best-sourced catalogue (Wikipedia plus a 2026 cross-model study). Patterns 5, 24, 25 target self-justification. Its "when not to act" section prevents over-correction. |
| `mrstev3n/balise-ux-writing` | **Borrow the review-table format only** | Priority/Location/Current/Proposed/Why, and the review vs rewrite modes. Too long to load every time. |
| `pbakaus/distill` | Adopt in the design track (another researcher's scope) | "Remove redundant copy: no headers restating intros". |
| `hardikpandya/stop-slop`, `jalaalrd/anti-ai-slop-writing`, `petergyang/no-ai-slop`, `elithrar/anti-slop` | **Don't load for UI work** | Written for essays and social posts. Their absolute rules (no adverbs, no passive, semicolons, "ugly sentences", time/place anecdotes) conflict with UI conventions. Their word lists are already merged into §3.3. |
| Existing four (`frontend-design`, `emil-design-eng`, `make-interfaces-feel-better`, `web-design-guidelines`) | Keep (visual scope) | None covers copy, behaviour or finance presentation, which is why the wave failed on text. |

**Where it lives:** one team skill, `vesconte-content-design`. Per memory, team skills go to the finance-adaptive-agents catalog; **propose it there, don't publish without the founder's OK**. It holds §3.2–§3.5, a glossary (one term per object), and pointers to the adopted ui-skills. Mirror the budgets and lint rules into `finance-frontoffice/docs/design/content-design.md`, next to `design-system.md`, so code review can cite them.

### 3.2 Word budgets per element (Vesconte; the critic fails a page that exceeds them)

Derived from Atlassian (3–4-word titles, 1–2 sentences, 1–2-word CTA), GOV.UK (25 words, 65/160 characters), NN/g (≤111 words to get half read), and the founder's 30/11 rule (short title, at most one short line, a verb button). The thresholds are proposals to calibrate after the first review round.

| Element | Budget | Shape |
|---|---|---|
| Page title (H1) | ≤4 words, ≤40 characters | Noun phrase, sentence case, no colon subtitle, no period |
| Section / chapter heading | ≤5 words | Passes the first-2-words test; no "Overview", "Insights" or "Introduction" |
| Lede under a heading | **0 by default**; max 1 sentence ≤15 words | Only if it adds a fact the heading and UI don't show |
| Body sentence (any) | ≤20 words (hard fail >25) | Active, a person or the data as subject |
| Paragraph in app screens | ≤2 sentences | One idea |
| Prose per viewport (sentences, excluding labels, data, tables, FAQ) | ≤40 words | If more, move it behind a disclosure |
| Button / CTA | 1–3 words | Verb (+ noun); common actions alone: Save, Cancel, Close |
| Link | 2–5 words | Names its destination; never "here", "more" or a bare "Learn more" |
| Tooltip / ⓘ disclosure | ≤20 words; first sentence ≤12 | Definition or formula, not marketing |
| Chart caption / `ChapterNote` | ≤12 words | Dates and source only |
| `LeadStat` context | ≤8 words | Finishes the figure's sentence |
| Table header | ≤3 words (+ unit) | Unit in the header, not in every cell |
| PromptPanel `statusLabel` | 1–2 words | "No data", "Pro feature", "Error" |
| PromptPanel `title` | 2–6 words | States the situation, not an apology |
| PromptPanel `description` | 0–1 sentence, ≤20 words | How to continue; never why internally |
| PromptPanel `points` | ≤3 items, ≤8 words each | Only for invite/locked value lists |
| PromptPanel `actions` | 1 primary + ≤1 secondary, 1–3 words each | Verb |
| Empty table cell / missing value | "—" with an accessible name ("Not reported") | Never a sentence in a cell |

### 3.3 Copy lint: what the critic counts and flags (deterministic stage)

Implement by extending the `visibleStrings()` AST extractor from `tests/ticker-reader-copy.test.ts` to all of `app/` and `components/`, with an allowlist for legal and FAQ pages. Optionally add Vale with the Microsoft package plus a `Vesconte` style, run in Docker (no host install, per the "laptop is temporary" rule). Severity: **F** = fail CI, **W** = warn and send to the visual critic.

**Counts**

| ID | Check | Threshold |
|---|---|---|
| C1 | Words per sentence | W >20, F >25 |
| C2 | Sentences per visible string | W >2 (app surfaces) |
| C3 | Words per element type | Per §3.2, using component props (`title`, `description`, `label`, `context`, button children); F above budget |
| C4 | Prose words per route | Sum of strings with ≥1 sentence-ending punctuation mark; W >120 per route |
| C5 | Title case in headings/buttons | ≥2 capitalised non-proper words → W |
| C6 | Trailing period in heading/button/tooltip title | F |
| C7 | Same first word across ≥3 sibling list items (bypassing) | W |

**Pattern lists** (case-insensitive, whole words; strings, not code comments)

| ID | Category | Patterns | Severity |
|---|---|---|---|
| P1 | Internal or implementation language (extends the existing FORBIDDEN regex) | canonical, contract, payload, backend, finance-backend, endpoint, dataset, pipeline, schema, integration, API, cache, fallback, feature flag, model run, job, worker, migration, legacy, V\d, ENG-\d+, REQ-\d+, "old screener", "new version", redesign, rebuilt, "we built", "we added", "we moved" | F |
| P2 | Self-justification / arguing with no one | `rather than`, `instead of`, `not just`, `it's not … it's`, `unlike (other\|most)`, `on purpose`, `deliberately`, `by design`, `we (do not\|don't\|never\|only\|won't) `, `stand behind`, `bolted`, `so (that )?you (can\|don't)`, `designed to`, `built to`, `the goal is` | F (unless allowlisted with a reason) |
| P3 | Describing the page | `this (page\|view\|section\|chart\|table\|tab) (shows\|lets\|is\|helps\|gives)`, `here you (can\|will)`, `below`, `above`, `at a glance`, `in one place`, `welcome to` | F |
| P4 | Explaining absence | `not (yet )?available because`, `data (is )?(pending\|missing) (because\|while)`, `we (could not\|couldn't) (confirm\|verify)`, `until we` | F; route to an `empty` PromptPanel |
| P5 | Puffery / AI style vocabulary (Wikipedia, Kobak, GOV.UK) | delve, showcase, underscore, highlight(ing), pivotal, crucial, vital, intricate, robust, seamless(ly), comprehensive, leverage, empower, unlock, elevate, streamline, holistic, cutting-edge, powerful, effortless, world-class, testament, tapestry, landscape, realm, journey, navigate (figurative), insights, actionable, foster, enhance, notably, additionally, "deep dive", "smart", "AI-powered", "next-level", "game-changing" | W; F if ≥2 in one string |
| P6 | Hedging words where a number should be | may, might, could potentially, possibly, somewhat, relatively, fairly, arguably, "tends to" | W (in score, change or risk copy: F; use a range) |
| P7 | Overconfidence about markets | guaranteed, will (rise\|fall\|outperform), certain(ly), clearly, proven, can't lose, risk-free (unless the instrument is) | F |
| P8 | Error and empty-state hygiene (GOV.UK, Atlassian, better-writing) | oops, sorry, please, unfortunately, invalid, valid, "something went wrong", "an error occurred", "are you sure", successfully, `!` | F |
| P9 | Button labels | OK, Yes, No, Submit, Click here, "Learn more" (bare), Go, Let's go | F |
| P10 | Typography tells in UI copy | em dash `—` in sentences (allowed only as the empty-value glyph alone), `!`, emoji, `&` in prose, "e.g.", "i.e.", "etc.", ellipsis outside loading states | F |
| P11 | Copula avoidance and -ing analysis | `serves as`, `stands as`, `acts as`, `functions as`, trailing `, (highlighting\|reflecting\|underscoring\|showcasing\|ensuring) ` | W |
| P12 | Rule of three | `\w+, \w+(,)? and \w+` adjective triplets in headings/ledes | W (visual critic decides) |
| P13 | Duplicates | Identical string >1× on a route; heading text repeated in the next string (humanizer 24) | W |

**Structural checks** (from source):
- S1: an error, empty, locked or invite state rendered without `PromptPanel` (any new `EmptyState`/dashed-box component, or an `if (!data) return <p>…</p>`) → **F**.
- S2: a component with an eyebrow + heading + subheading triple → **W**.
- S3: in finance copy, a number shown with `--down`/red that isn't a negative value (a category coloured red) → **W** (Bazley et al.).
- S4: a change shown without a period, or a score without scale or date, in a visible string or `aria-label` → **W**.

### 3.4 Visual and behavioural critique (second stage, screenshots and the running page)

A separate critic agent (never the author) reviews both themes at 390 px and 1440 px and returns `audit-ai-design-slop`'s table: Priority / Class / Location / Current / Proposed / Why. It runs five checks:

1. **5-second test:** state the page's purpose and primary action from the first viewport. If you can't, P1 (NN/g, 10 s).
2. **Headings-only test:** read only the headings and first words of each section; the gist must survive (layer-cake). Then the **first-2-words test** on every heading, link, button and column (NN/g).
3. **Removal test, item by item:** for each lede, eyebrow, pill, card, icon tile, caption and paragraph, name its job, delete it mentally, and keep it only if meaning is lost (mengto). Subtraction first; replace only for a real loss.
4. **Read-aloud and portability test:** would a person say this to a colleague (GOV.UK)? Could the sentence be pasted onto another product unchanged? If so, it's filler (no-ai-slop).
5. **Behaviour checks for finance surfaces:**
   - colour only for direction or category, with a sign;
   - long default horizon, with the period labelled;
   - every score with scale, date and peer reference;
   - no streaks, confetti, leaderboards, flashing or "top movers" hero;
   - value is shown before any locked or invite PromptPanel;
   - an as-of date and source are visible.

**Loop:** author → lint (§3.3) → author fixes → critic (§3.4) → author fixes → critic re-checks (**at most two rounds**, matching station policy) → screenshots to the founder. The critic reports at most 8 findings, grouped by root cause, and ends with "the single removal that would improve the page most". It never scores taste numerically and never guesses AI authorship (Wikipedia and mengto both warn against this).

### 3.5 Compact rulebook to paste into the team skill

1. Write for scanners. Front-load the first two words. Headings carry the meaning.
2. Default to no prose. Data, labels and controls explain the page. Add a sentence only if removing it loses a fact.
3. Never describe the page, the product's history, the build or the reasons for absence.
4. Never argue with an option the reader didn't see ("rather than…").
5. One fact, one action. A state = PromptPanel with status, title, ≤1 sentence and a verb button.
6. Errors: what happened + how to continue. No sorry, please, oops, !, codes or blame.
7. Buttons: a verb, 1–3 words, the same verb for the same action everywhere.
8. Sentence case everywhere. No periods in headings or buttons. No em dash, "&", "e.g." or emoji in UI copy.
9. Numbers before adjectives: a score has a scale, a date and peers; a change has a base and a period; uncertainty is a range.
10. Use colour only for direction or category, always with a sign. Red means loss, nothing else. Nothing flashes.
11. Default to long horizons. Show returns next to prices. No attention bait (movers, streaks, confetti, leaderboards).
12. Earn trust with verifiable sources and dates, zero typos, and value before any gate. No puffery, fake proof or invented numbers.
13. Use one term per thing (glossary). Users' words, not ours.
14. When in doubt, remove.

---

## 4. What I could not verify

- **Podmajersky, *Strategic Writing for UX*:** O'Reilly chapter and university PDF returned 403. The voice-chart structure and the "≤3 words per button" / "{Verb} the {noun}" rules come from secondary sources only.
- **Kinneret Yifrah, *Microcopy: The Complete Guide*:** no primary text reached; only secondary summaries (plan the first-use empty state separately). No rule in this report depends on her book.
- **Fogg:** the six simplicity factors and the prompt-type definitions didn't render on behaviormodel.org. Only B=MAP and the three prompt names are verified. **Eyal's Manipulation Matrix:** source 404, not used.
- **Shopify Polaris content pages** redirect to shopify.dev. Button rules are from search excerpts of polaris.shopify.com and shopify.dev, not a full read.
- **GOV.UK "words to avoid":** the list came from a model-extracted summary of the A–Z page. Verify it against the live page before encoding it in the lint.
- **Wikipedia AI-signs:** about half the page came as summaries. The vocabulary list and title-case claim weren't confirmed verbatim. The page itself says the signs change with each model generation.
- **Bazley et al.:** the 15–30% and 25% risk-premium figures come from a university news summary, not the paper. **FCA 2024 experiment:** effect sizes not read (the PDF didn't parse); only direction and subgroups are verified.
- **Kobak et al.:** the ranked list of 291 style words (Figure S6) wasn't read; only the named examples and the 10-word common set are used.
- **AI-content trust surveys** are commercial and self-reported, and a controlled study (arXiv 2309.02524) contradicts them. Treat them as weak evidence.
- **The budgets in §3.2 and the thresholds in §3.3** are my synthesis for Vesconte, anchored to the cited sources. They haven't been tested with Vesconte users and should be calibrated after the first review round.
- Cleveland & McGill (1984) is cited from known literature, not fetched this session.
- I didn't inspect the rejected redesign branches or PRs. The before→after examples use `main` (`StockDataExportButton.tsx:114`) and the phrases the founder quoted.

The skill texts were fetched read-only with `npx -y ui-skills get` into a temporary directory that was not preserved; refetch them the same way.
