# Repository Working Agreement

## Governança (desde 28/11/2026)

The Company OS preflight, its pinned bootstrap, and Airtable governance have
been retired. Use Linear issues and Francisco's requests as the sources of work.
Knowledge lives in Notion, starting at the [Início](https://app.notion.com/p/3c18c18836c881a89630ff71059d1a4a) page.

"Company OS" now names only the governance layer kept in the `company-os` repository
(agent profiles and mandate templates). Its preflight, pinned bootstrap and Airtable
governance are retired. No rule in this repository requires reading `company-os`.

Agents merge their own PRs to `main` once CI is green. Other production
operations, credential changes, and spending remain with Francisco unless he
explicitly delegates them. The rest of this file applies.

## Where things live

- Work and status: the Linear issue. The next step: the PR description.
- Decisions: the Decisões database in Notion, with levels 1–3. Level 1 follows a
  fixed rule, level 2 belongs to the domain's responsible agent, and level 3 to
  Francisco. Level 0 is what an agent decides in its own work; it stays in the PR.
- Rules an agent must follow: this file.
- Current truth of each system: its live page in Notion (listed on Início). Each
  PR updates the live page of the system it changes (content, «Verificado em»,
  evidence) and names it; otherwise the PR says «sem impacto nas páginas vivas».
- Investigations, research, plans, round briefs, critiques, session logs and handoffs:
  Notion, never this repository.
- This repository: code, and documentation that describes the code as it is.

Do not add task lists, plans, handoffs, logs, critiques or research under `docs/` or
anywhere else in the repository. CI rejects files under `docs/` outside the allowlist in
`scripts/check-docs-scope.mjs`.

## UI and page work: start from the design playbook

Before any UI, page or visual change, read `docs/design/playbook.md` and
`docs/design/founder-verdicts.md`, and load the catalog skills `vesconte-ui-builder`,
`vesconte-ui-writer` and `vesconte-ui-critic` (plus `vesconte-ui-orchestrator` when you
run a wave). After any founder verdict on a visual result, record it the same day in the
Decisões database in Notion, in his own words, and turn it into a rule or test in this
repository (`docs/design/founder-verdicts.md`, "How to add a verdict").

## Route the work first

Main is the Product Lead and may work alone. Classify a task before editing:

- **Lightweight:** bounded maintenance or engineering work using an established decision and contract. Proceed with a compact scope and proportional validation; the product-change template is optional.
- **Meaningful:** changes product behavior, user journey, semantics, visual direction, entitlement, or scope. Work must approve the decisions in `.github/ISSUE_TEMPLATE/product-change.md`, then hand Codex the compact `docs/agents/implementation-packet.md`. The packet—not a discovery transcript—is the Work → Codex trigger.

Specialists are conditional, not gates or a mandatory team. Use the smallest set that resolves concrete uncertainty.

## Sources of truth

- Stack: Next.js 16.5 App Router, React 19, strict TypeScript, Tailwind CSS 4, Clerk, and server-side access to `finance-backend`.
- Runtime UI truth is `app/globals.css` and rendered components. `design/` is reference only. Preserve the homepage structure, copy, motion, and identity unless homepage work is explicit.
- GitHub is durable implementation and technical evidence. Vercel Preview is the frontend human-review surface; deployment ownership is routed by `docs/agents/system-topology.md`.
- Before visual work, follow `docs/design/playbook.md` and study `docs/design/visual-references.md`. Tokens alone are not a brief.

## Before editing

1. Check `git status --short --branch`, task-local instructions, the rendered code, direct dependencies, contracts, states, tests, and nearest pattern.
2. Use `rg --files` and targeted `rg`; ignore generated output. Preserve unrelated changes and avoid opportunistic cleanup.
3. Before changing Next.js code, read the relevant guide in `node_modules/next/dist/docs/`.
4. For backend-dependent work, discover contracts progressively: backend `docs/api-contract.json`, then backend `docs/openapi.json`, owning-repository semantic evidence, local route/helper/types/tests, then frontend `docs/api/` consumption notes. Frontend documentation is not primary backend contract truth.
5. If support is missing, classify the owning layer using `DATA_SOURCE_POLICY.md` and record an owned gap as a Linear `[Gap] REQ-0NN` issue listed in the Notion index ["Frontoffice — limites semânticos e referências de contratos"](https://app.notion.com/p/3e48c18836c881659b88d3a18c3be269); gap records do not live in this repository. If Linear refuses a new issue, stop and tell the founder. Never invent product intent, semantics, endpoints, fields, authentication, or response shapes; do not derive, fan out, substitute, or use a third party without explicit approval. Cross into another repository only when the classified gap or authoritative evidence requires it.

## Canonical commands

- `npm run verify`: lint, strict typecheck, and unit/contract tests.
- `npm run qa:browser`: browser preflight plus Playwright on its owned fixed server.
- `npm run qa:frontend`: verify, production build, and browser QA.

Do not manually run a QA server, choose a port, kill processes, or launch Chromium. Use `PLAYWRIGHT_BASE_URL` only for an intentionally external server. Run checks in proportion to the changed surface.

## Engineering invariants

- Use the shared `components/ui/SegmentedControl.tsx` for segmented single-choice controls. Preserve its sliding selection bubble and use the shared component when replacing an existing segmented control.
- Keep pages/layouts server-rendered unless a focused client boundary is needed. Use semantic, accessible React, strict TypeScript, existing primitives, and the current visual language; add no dependency or parallel design system without necessity.
- Design mobile-first through wide desktop. Preserve keyboard, focus, contrast, zoom, touch, and reduced motion. Use CSS for simple transitions, Framer Motion for orchestration, and scoped GSAP scenes only for complex scroll; the root scroll runtime owns the site's single Lenis instance.
- Canvas/3D/force graphs require real data and interaction needs, cleanup, fallback, reduced motion, and browser QA.
- Browser code calls local routes; server helpers call the configured backend. Never expose secrets or call providers directly from the browser. One exception, by founder decision (D-2026-12-29-CHAT-OPENROUTER): the chat's frame (`components/assistant/frame/`), on its own address, calls OpenRouter with the reader's own key, so that neither the key nor the conversation passes through our servers. The frame's policy allows that host alone, and `tests/legal-content.test.ts` lists every file that may name an outside host. No page of the site, no other provider and no market data is covered.
- Search asks the site's own server (`POST /api/tickers/search`), which ranks the one search list with `lib/search/rank.ts`; the browser never downloads the list. What is typed and what was last opened go in the body, and answering never stores or logs them; they never stand in an address, and no event carries what is typed. Suggesting calls no enrichment, scorecard, per-symbol or external lookup endpoint. Read `DATA_SOURCE_POLICY.md` before changing ticker or stock data.
- Cover applicable loading, empty, malformed, unauthorized, upstream error, timeout, retry, unavailable, partial, and stale states while preserving documented fail-open behavior.

## Validation and completion

For visual/interaction work, follow `docs/qa/viewport-matrix.md` and `docs/qa/browser-qa.md`; inspect console errors, overflow, layout shift, focus order, keyboard, touch, bidirectional scroll, and reduced motion. Report infrastructure blockers exactly rather than improvising.

Keep the diff scoped. Inspect every changed file and the final diff. Then publish the branch and open the PR, as in "Deliver and stop". Report only exact checks, results, and deviations; anything still open becomes a new linked issue.

## Deliver and stop

An execution ends when its delivery is recorded, not when the change reaches
production (ENG-248, package P0).

- Once the PR is open and CI has started, write the next action in the PR, then
  end the execution. Another agent resumes the same PR later.
- The PR that completes an issue says `Fixes ENG-123` and its merge closes the
  issue; earlier PRs say `Related to`. New findings are new linked issues, never
  comments on an existing one. Never reopen a Done issue. Done means merged, not
  installed.
- Do not wait for merges, approvals, reviews, installation or deployment windows.
  Leave no background command, watcher or sleep loop polling for them.
- Wait for CI only while it may still require your own fixes, for at most two fix
  rounds. Wait with one blocking call that returns when the runs finish (on the
  workspace station, `vesconte ci wait --pr <n>`), never with your own sleep or
  polling loops. If a third round would be needed, hand off with the failing
  checks and your diagnosis, and stop.
- This repository deploys through the GitHub-connected
  Vercel project, not the self-host release engine. A merge to main is not
  verified until the Vercel production deployment for that commit succeeded.
- Never copy deployment hours or windows into instructions, PRs or issues as rules.
  The installed gate policy in finance-infra is their only source.
