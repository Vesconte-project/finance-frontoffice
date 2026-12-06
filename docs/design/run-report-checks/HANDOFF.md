# Model Lab and Research UI: handoff (2026-12-06, ~15:45 UTC)

This file lets a new chat continue the work without the previous conversation. It records the
mandate, the decisions taken, what is merged, what is in progress, and what comes next.

## 1. Mandate (from Francisco, still in force)

- **Goal.** Implement the Model Lab and Research UI from the round-3 design canvas
  (claude.ai artifact `Srsy1cy3vqgKdQuvxyA8Hz`). Work across frontoffice, backend, ml-lab,
  orchestrator and infra as needed, until it runs as a working site.
- **Authority.** Commit, push and merge to `main` are authorized permanently ("Nunca para de
  existir").
  - A PR to main needs green CI. Only docs or very small changes may merge while CI is still
    running.
  - A merge deploys to Vercel production, and he accepts that.
- **Merge gate.**
  - Green CI.
  - APPROVE from an independent reviewer who did not build the change.
  - Tests on backend-shaped data.
  - After every merge, check main's Frontend QA and the Vercel production deployment.
- **Agent effort.** Implementation and review agents run at Opus or Sonnet **medium** only; high
  effort is for orchestration only. Fable may be used for precise decisions, and its
  recommendation is followed.
- **Team skills.** Give subagents the skills in `finance-adaptive-agents/team-skills/skills/`. For
  UI work that means vesconte-ui-builder, vesconte-ui-writer, vesconte-ui-critic and
  vesconte-ui-orchestrator, plus independent-review-of-agent-work, guards-that-pass-blindly and
  failure-mode-self-review.
- **Language.** Answer Francisco in Portuguese.
- **Installations.** Installs, migrations and `worker.env` changes go through the **server agent**,
  via Francisco. Give him the text to pass on. Never run production operations, change credentials
  or spend money.
- **Flags.** "Se já está construído, não vale a pena deixar às flags desativadas... Ativa quando
  der". Once the frontoffice reader is live, turn the backend flag on.
- **FV-42.** Finish the units already running before starting new ones. Record every
  investigation and decision in a durable place as soon as it lands.
- **FV-41.** Do not bring him choices between options nobody has researched. Investigate (Fable for
  statistics), decide, and build backend and frontoffice together. Nothing is left for later.

Founder verdicts FV-36 to FV-41 are in `docs/design/founder-verdicts.md`. The ones that matter
most here:
- **FV-36.** Data the backend doesn't serve shows "Being built" in place, at full size. Production
  never invents or derives values; fixtures may.
- **FV-37.** Pro sees the checks; only the luck block is locked.
- **FV-38.** Leakage audit and timing stay; the Guided/Advanced/Full depth modes are gone.
- **FV-39.** Builders never invent information architecture; evaluate the design first.
- **FV-40.** A phone layout may differ, but it carries the same information.

## 2. Release and process facts

- **Backend.** Releases automatically on merge. Verify the check-runs named
  `finance-prod/backend-api/<id>/g<N>`: the highest generation must show success.
- **Backend tests.**
  - Unit tests: `uv run --frozen --extra dev pytest -q`. CI skips the PG tests, so run them locally
    with the PG runner (scripts at `scratchpad/pg/run*.sh`; they target a named worktree).
  - Also run `scripts/generate_api_contract.py --check`,
    `scripts/export_model_lab_capabilities.py --check` and `lint-imports`.
- **Frontoffice.** Run `npm run verify` and `npm run qa:frontend`. Use placeholder Clerk keys in
  the process environment only, never in a file.
- **ml-lab.** A merge is NOT installed by itself. The chain is:
  1. An orchestrator PR that pins `runtime-lock.json` (`sources.finance-ml-lab`).
  2. A verified research-runtime release for that orchestrator merge.
  3. A finance-infra PR that binds it in `deploy/research-datasets/reviewed-runtimes.json`
     (`orchestrator_merge_sha`, `runtime_lock_file_sha256`, `runtime_lock`).
  4. The server agent updates `FINANCE_RESEARCH_PYTHON`, `PYTHONPATH`, `RESEARCH_RUNTIME_LOCK` and
     `PATH` in `worker.env`, runs the guard checks, and restarts
     `finance-research-native-pull`.
- **Branches.** Push only to `claude/youthful-tesla-kitdgc` in each repo. Merge with
  `gh api -X PUT repos/Vesconte-project/<repo>/pulls/N/merge -f sha=<head> -f merge_method=merge`.
- **Linear.** The workspace has hit the **free issue limit**, so new issues are refused. Record
  gaps as comments on existing issues. REQ-059 is recorded as a comment on ENG-352.

## 3. Merged and live

- backend #211 (7187a19, released g284).
  - Step-3 fields: per-variant `worst_fall`, the thesis `context` block, `GET /runs` filters
    (ticker, from, to), and compare `calendar_years[].unavailable`.
- ml-lab #30 (825ff07). The lead-lag guard now compares lag 0 against lags h..h+max_lag-1
  (`LEAD_LAG_AUDIT_VERSION` 2), and the planted input's `shift_days` equals the label horizon
  (`PLACEBO_SUITE_VERSION` 2). This is ENG-376.
  - **Not installed yet**: it needs the install chain in section 2.
- frontoffice main 87989b8 (#222).
- Branch `claude/youthful-tesla-kitdgc` in frontoffice carries FV-40 and FV-41 and this folder.

## 4. In progress, by unit

### A. Backend check_summary + plan gates (branch pushed: backend `claude/youthful-tesla-kitdgc`)

Commits on 7187a19:
- 2a44e8d: `check_summary` on the variant detail, behind `CHECK_SUMMARY_ENABLED = False`.
- c2fe0fa: `leakage_audit` and the placebo family are Pro and above.
- 65fa660: `prediction.luck` is internal only.
- 3e9d045: docs note that the bundle download is an open gap.

Status:
- The independent review gave 2a44e8d and c2fe0fa **APPROVE**. Report:
  `scratchpad/fidelity/reviews/CHECK-SUMMARY.md`.
- The review of 65fa660 and 3e9d045 also gave **APPROVE**. Its should-fix is in 4cc4807.
- **Merged and released:** [finance-backend#212](https://github.com/Vesconte-project/finance-backend/pull/212)
  merged as a6f7107, release g286 success. Next: once unit C is live on Vercel, flip
  `CHECK_SUMMARY_ENABLED` in a small PR.

### B. Backend bundle gate (REQ-059, comment on ENG-352)

- **Built.** Commit 56ba351 is merged with main as a6c9bc4 and pushed to backend
  `claude/youthful-tesla-kitdgc`.
- **What it does.**
  - Below Pro, `/content` serves a rebuilt zip without `ml-placebo.ndjson`. Its manifest lists
    the dropped member under `withheld` and records `source_sha256`.
  - `/download` returns `mode: authenticated`, so no signed URL is issued, and the listing sets
    `requires_revalidation`.
  - A member with no mapping is served only to Internal.
  - The mapping lives in `app/model_lab_plan_gate.py` (`BUNDLE_MEMBER_BLOCKS`).
- **Founder can overrule.** `predictions.ndjson` stays downloadable on every plan, because it is
  the run's own core dataset.
- **Merged and released:** [finance-backend#213](https://github.com/Vesconte-project/finance-backend/pull/213)
  merged as 2ea4db6, release g288 success. The review's should-fixes are in a452d1a.
- **Optional frontoffice follow-up.** For a filtered bundle, the SHA-256 shown in
  `NativeComparison` belongs to the stored bundle, not to the downloaded file.

### C. Frontoffice WAVE1B: Checks from the boards

- **Spec.** `RUN-REPORT-EXPERT-CONTENT.md` in this folder: §9 C2, §10 phones, §11 Checks. The last
  subsection of §11, "Fixes after the second FV-41 critique", **is the build spec** and wins over
  earlier rows.
- **Supporting files.**
  - `FABLE-CHECKS.md`: the tally and phone decisions.
  - `CRITIQUE-FV41-2.md`: GO, with build-time conditions.
  - `check-summary-served.json`: the served shape.
  - `generator/gen4.py`: exact copy and structure.
  - `sheets/`: founder sheets. The full board PNGs were container-local; regenerate them with the
    generator.
- **What to build.**
  - A reader `lib/model-lab/check-summary.ts`. It accepts 3 or 4 groups, null with a reason, or
    absent; malformed input fails closed.
  - Three counts (Claims / Stress tests / Guards), no total.
  - The guard warning: "{first} and {n} more", worst first, counting guards that do not hold and
    guards not run.
  - Pro: luck rows locked. Free: `leakage_audit` locked.
  - Hold-out card: "No hold-out in this run".
  - Pro evidence index.
  - Phones: five closed PhoneLine lines. Below 380 px, an inline "See the guards ›" link with a
    44 px target.
  - With no `check_summary`, the tally shows "Being built". It is never computed in the
    frontoffice.
  - Fix the stale fixture `capabilities-rich.ts` (`honesty.leakage_audit` plan "pro").
- **Tests.** Focus order, `aria-expanded`, the stat opening its line, 44 px targets, no overflow at
  320/360/375/390/1440, and the full "Picked after results" sentence in the Claims stat's
  accessible name.
- **Branch.** Local `wt/wave1b` (26dad80, 3a03a4b on aa5f119) also has to merge origin/main and
  `wt/plan-reasons` (94a5cc2, a test that pins every plan reason). A builder was running there.
  Its commits are container-local: if they are lost, rebuild from the spec.

- **State (17:40 UTC).** Built on local `wt/wave1b`: 09ad5c9, f770cbe, f2a3927, f50c486, not pushed.
  - `npm run verify` passes.
  - The affected specs pass, apart from Clerk-placeholder noise.
  - The canonical browser QA is blocked by the placeholder Clerk keys.
  - A fix round was sent:
    - phone line summaries come only from served `check_summary` groups, with no counting of row
      marks;
    - wording for guards that were not run;
    - the leak evidence page re-laid for phones (1932 px, against a 1700 px limit);
    - evidence pages follow the C2 boards;
    - a red guard warning edge;
    - focus returns on Back;
    - page titles;
    - the drivers status;
    - then a merge of the branch with the step-3 readers, with conflicts in RunReport,
      CompareBlocks, compare page and package.json.
- **Founder question pending.** The board draws a "See plans" link, against the earlier decision 5
  ("no upgrade button"). It is kept switchable until he rules.
- Then: independent review, then one PR to main with C and D together.
- **State (18:25 UTC).** The fix round is done on local `wt/wave1b`: 05a8dc1 (the fixes), 29d077f
  (every evidence entry says what was served, or Being built). 11a594e and 5b9ae8d merge
  `claude/youthful-tesla-kitdgc` (up to 721a6b5). Not pushed. `npm run verify` passes (1070 unit
  tests). Of the browser specs, 109 passed, 6 were skipped and 1 failed. The failure is Clerk
  placeholder console noise.
  - **Plan.** D (PR #223) merges first, as its own PR. Then `wt/wave1b` merges into the claude
    branch, and a new PR follows for C.
  - **Builder deviations, for the founder:**
    - The red guard-warning edge goes against the design-system rule "a warning is ink, never
      red". It is recorded in `docs/design/design-system.md` as pending.
    - `CHECKS_PLANS_ACTION` in `ChecksTab.tsx` (true) switches every "See plans" action.
    - On Free, the Under stress line reads "Locked · plan".
    - Document titles are "Page · Run", not "Page · Dec 4 run · Model Lab", which would need a
      second read in metadata.
  - **Still differs from the boards:** the audit page keeps the shared `breakit` rows. It has no
    C2b per-row rules, and no delay column chart.
  - **Review.** The independent review took three rounds:
    1. REQUEST CHANGES. Blocker: `guards_incomplete` was drawn as "None asked for". There were also 8
       should-fixes, fixed in 1a84d36.
    2. REQUEST CHANGES. Blocker: the Overview dropped the served row marks. There was one should-fix,
       a "null run" title. Both are fixed in 8ea855c.
    3. **APPROVE** on 8ea855c.
  - **PR open (19:55 UTC).** wt/wave1b and main are merged into the claude branch (08214b2), and
    `npm run verify` exits 0.
    [finance-frontoffice#224](https://github.com/Vesconte-project/finance-frontoffice/pull/224) is open.
  - **Next steps:**
    1. Wait for CI and Codex, then merge.
    2. Check Vercel production and main's QA.
    3. Open a small backend PR that sets `CHECK_SUMMARY_ENABLED` on (the reader is live), then merge
       it and verify its `backend-api` release.
  - **Merged (19:38 UTC):** [#224](https://github.com/Vesconte-project/finance-frontoffice/pull/224)
    as `522f6a8`, with green CI (6/6 browser) and an independent APPROVE.
  - **Follow-up for two Codex P2s:** 8b6aba2 keeps "All evidence ›" next to a tally that is still being
    built. It also sends `dest('timing')` to the evidence page; only `falls-timing` still goes to
    Worst fall. Independent APPROVE; checks-tally e2e 22/22. Its own PR follows, and it must merge
    before `CHECK_SUMMARY_ENABLED` is switched on.
  - **DONE (20:00 UTC).** #225 merged as `b9b11a4`. Main: Vercel production success and Frontend
    QA all green.
    - The 522f6a8 run had one failure: `segmented-control.spec.ts:140` was a strict-mode miss on the
      ticker page, which #224 does not touch.
    - That test passed on the PR head and again on `b9b11a4`.
  - **Flag.** [finance-backend#214](https://github.com/Vesconte-project/finance-backend/pull/214)
    turns `CHECK_SUMMARY_ENABLED` on (8b1abf3). `pytest -k model_lab` gave 1071 passed. An
    independent review is running.
    - **DONE (20:13 UTC).** #214 merged as `68cb589` with green CI, an independent APPROVE and a
      clean Codex review. Release `finance-prod/backend-api/19d7b30315828405/g290` is `R_VERIFIED`.
      `check_summary` is live in production.
    - **Leftover nit:** the docstring of `tests/test_model_lab_check_summary.py` (line 5) still says
      "off by default". Fix it with the next backend change.
  - **Coordination note (S8).** An unknown guard id fails the whole summary closed, so every stat
    reads Being built. When the backend adds a guard, the frontoffice words for it must ship first.

### D. Frontoffice step-3 readers

- **Scope.** Composer run-context, Runs search (ticker/date/q), the compare picker search,
  per-variant worst fall, and compare calendar-year reasons. All of them read fields that backend
  #211 already serves.
- **State (18:25 UTC).** The fixes are reviewed, and
  [finance-frontoffice#223](https://github.com/Vesconte-project/finance-frontoffice/pull/223) is
  open from `claude/youthful-tesla-kitdgc`.
  - **Codex P1.** `niceTicks` looped forever on near-equal worst falls during server render. It is
    fixed in 721a6b5: an epsilon on the bounds, a bounded loop, and tests. The thread is answered.
  - **DONE (18:50 UTC).** #223 merged as `ff903a7` with an independent APPROVE (the fix re-reviewed,
    300k-case fuzz), green CI and 6/6 browser shards. On main: Vercel production success and
    Frontend QA green.
- **History.** b867088 was merged into the branch at cd4e551. The first independent review
  returned REQUEST CHANGES (below); everything listed there is now fixed.
  - **Blocker B1.** The Composer's last-run line labels the served benchmark return with the
    benchmark chosen in the live composer state (`Composer.tsx:760`). It must use the served
    symbol, or "vs benchmark".
  - **Should-fix:**
    - The Free semicolon spacing.
    - The scatter fall axis is clamped at 0, with decimals chosen from the tick step.
    - The dots' accessible names include the setting value.
    - The context reader degrades one part at a time instead of failing whole.
    - The search error is announced.
    - The "Lands in <thesis title>" wording.
- **Deviation for the founder.** The board RunSet.dc.html draws a v1…v12 label next to each
  scatter dot. The build has no visible dot labels; each id is in the dot's accessible name and
  tooltip, because 30 labels collide.
- The builder was applying the fixes in `wt/step3-readers`. After them: a re-review, then the PR,
  then the merge, then a check of Vercel and main QA.
- **Infrastructure note.** The canonical `npm run qa:browser` is blocked here: the placeholder
  Clerk keys redirect the runtime setup. Builders and reviewers ran a production build, a stub
  backend and Playwright by hand.

### E. Install ml-lab 825ff07 (it also brings ml-lab #28, the Prudent guard, and #29, P3a)

- **Merged:** [finance-research-orchestrator#63](https://github.com/Vesconte-project/finance-research-orchestrator/pull/63)
  merged as 3ebbe42005e882c862ebf9ec7dfb71ddee0066a6. It had an independent APPROVE, green CI and a
  clean Codex review. The canary is in the PR body.
- **Release verified:** `finance-prod/research-runtime/16a9e0d36a0ceb03/g99` = success on 3ebbe42.
- **Binding merged (06/12 ~18:25 UTC):** [finance-infra#290](https://github.com/Vesconte-project/finance-infra/pull/290)
  (63ba248) merged as `2241f12696250e72240b995af8d47cdfe6d85a80`. It had an independent APPROVE,
  green CI (schema-proof included) and a clean Codex review. That merge is the `$SHA` of the
  server-agent text.
- **Server-agent text given to Francisco** (`install/SERVER-AGENT-825.md` in this folder, with
  `$SHA` = 2241f12…). **Open:** the install by the server agent, then the canary result recorded
  on ENG-376 and ENG-338.
- **Canary.** `audit_version` and `comparison_lags` cannot be read after a run. Prove the install with:
  - a strict run at h=10 whose lead-lag audit is ok;
  - a thorough single-variant run at h=10 whose planted row has `shift_days` = 10 and
    `caught: true`.
- **Then:**
  1. (done) Merge.
  2. Wait for a verified `research-runtime` release of the merge sha.
  3. Open the finance-infra PR on `deploy/research-datasets/reviewed-runtimes.json`:
     - `orchestrator_merge_sha`: the merge sha.
     - `runtime_lock_file_sha256`: `b09f4946b339bb4109872fedb327b1f1cd4cccb633b6e9ac4d0e56e45e5b1f86`.
     - `runtime_lock`: ml-lab 825ff07, backtest 3a8c189, strategy-lab aebc199, and the orchestrator
       merge sha.
     - Redo the delta in `docs/RESEARCH_INSTALLED_PROFILE_CONTRACT.md`. Only
       `diagnostics/runner.py` and `research/{lookahead_audit,placebo_suite,feature_scout}.py`
       change.
     - The binding also carries orchestrator #60 and #62; review that delta too.
  4. Give Francisco the server-agent text: update `worker.env` (`PYTHONPATH`,
     `RESEARCH_RUNTIME_LOCK`, `PATH`), check that `configure_market_template.py plan` reports
     unchanged, run `gate.py worker` and expect passed, then restart
     `finance-research-native-pull`.
- **Behaviour change.** Strict runs at h=10 now compare lags 10–12. A run can fail as
  `not_available` when those lags have too few pairs. The canary should check that.
- **Acceptance.** A thorough run with horizon ≥10 shows the planted input's `shift_days == h`,
  `caught: true`, and `audit_version: 2`.

### F. Placebo family v3 (ENG-375): the leakage-audit verdict

- **Deferred by the founder (FV-42).** Do not start it until units A to E are merged. A builder
  for step 1 was started and then stopped; none of its work was kept.

- **Decided.** `fable-thresholds/FABLE-THRESHOLDS.md` replaces Decision 2's thresholds. It is
  summarised on ENG-375. There are **four** checks:
  - `skill_beats_permutation`: holds at p ≤ 0.05/N, where N is the thesis's completed trials;
    unclear up to 0.05.
  - `shuffled_labels_at_chance`: holds at p > 0.05, unclear down to 0.01, and does not hold at
    p ≤ 0.01.
  - `skill_survives_input_delay`: holds when retained ≥ 0.5 from the null mean and the delayed
    model's p ≤ 0.05; otherwise unclear.
  - `planted_input_caught`.
  - Label shift is no longer a check.
- **Build, in order:**
  1. ml-lab engine, suite v3: the null on the delay rows, and 200 order statistics.
  2. Compiler and orchestrator: `n_permutations` 2,000.
  3. The quote warning for the 21×h sessions the nulls need.
  4. Frontoffice reader: policy v3, a fourth `placebo` group, and the page wording from the doc.
  5. Backend policy v3, behind `PLACEBO_CHECKS_ENABLED`.
  6. Flip the flag.
- **Defect found.** A draft without `hyper` and with embargo 0 compiles `purge.enabled: false`,
  which inflates AUC at h=10. It needs its own fix (see ENG-375).

## 5. Other follow-ups

- Duplicate `[data-chart-footer]` on /stocks.
- N1: pence ambiguity (D8 / ENG-138).
- Data-model decisions D1–D10, and the step 4 plan gate.
- SIGNAL_TEST, through the ENG-338 server-agent steps (waiting on Francisco).
- Nit: loose date parsing in `GET /runs`.
- Nits from the check_summary review (`CHECK-SUMMARY.md`):
  - A possible 500 if claim or stress is ever withheld.
  - The detail returns 500 if `load_exchange_sessions` fails while the flag is on.
  - The "2 locked" wording for luck rows that were never evaluated.
- Optional question for Francisco: create a `finance-ml-lab` Linear label.

## 6. Where things were (container-local, may be gone)

The scratchpad was `/tmp/claude-0/s/804574487318/scratchpad`. It held:
- `log/AUTHORITY.md`: the merge and authority log.
- `design-eval/`: the boards, PNGs and generator.
- `planted/`: the Fable work and simulations.
- `fidelity/reviews/`.

Worktrees were under `/home/user/wt/`. The durable copies are this folder, the pushed branches,
Linear, and the Notion handoff page.
