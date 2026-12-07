# Design brief: <unit or page>

One brief per unit of work, written by the orchestrator before any building. Copy this file into the task notes, fill every line, or write "n/a" with a reason. Shared rules for a whole wave can sit in one common brief that each unit brief points to. Derived from the 2026-11-30 and 2026-12-01 redesign briefs: round 1 was rejected, and the rounds that passed added the reader-question, inventory, ownership and evidence sections below. Method: [`playbook.md`](playbook.md).

## Founder intent

- His words, verbatim, in the original language, with the date:
- Screens he named as good or bad (route, capture or exemplar):
- Founder verdicts that bind this work (FV numbers in the Notion Decision Register; their rules in `design-system.md` and `playbook.md`):
- Existing plan or spec read in full (Linear, Notion, repo), and what it constrains:

## Outcome

- Mode: Operate / Read / Persuade (Persuade is the homepage hero only):
- The screen's one job, in one line:
- Audience and context:
- Primary action:
- Success signal (what the founder must see on the contact sheet):

## Reader questions and visual answers

| # | Reader question | Data that answers it (verified contract and field) | Visual encoding | In the first viewport? |
| --- | --- | --- | --- | --- |
| 1 |  |  |  |  |

At least one visual per question. Position and length before colour; colour for category or direction only. A question answered only by text or a plain table is a gap to solve, not a design.

## The current screen

| Fact, chart, image or control on `origin/main` | Keep · replace with (name it) · drop (why) |
| --- | --- |
|  |  |

Nothing is lost without a better replacement (FV-14).

## Inputs

- Verified contracts (backend `docs/api-contract.json`, `docs/openapi.json`) and their states:
- Data we would like but no contract serves (record a gap; design without it; never derive or invent it):
- Exemplars to study, code and CSS module (see [`visual-references.md`](visual-references.md)):
- Reference-board entries that apply: id, the principle borrowed, what is left out ([`reference-board.md`](reference-board.md)):
- Routes, components and behaviour to preserve:

## Reuse ladder

For every new component, variant or style, one line per step: native element → `components/ui` primitive → an exemplar → a composition of existing pieces → a variant → a new pattern, and why each earlier step fails. A new pattern needs the founder's approval. A state with no fitting PromptPanel surface gets a new PromptPanel variant, recorded in `design-system.md`; never a plain card.

## States

| State | PromptPanel status and surface, or `BeingBuilt` | `lib/state-copy.ts` id |
| --- | --- | --- |
| Loading | Skeleton in the content's shape | n/a |
| Error |  |  |
| Empty |  |  |
| Filtered to nothing |  |  |
| Locked or invite |  |  |
| Partial, stale, missing value |  |  |

Render order loading → error → empty → content. A missing value is never 0. A locked block with a picture uses made-up data generated client-side, never requested for that reader: say how it is generated and which test proves nothing real reaches the browser.

## Copy

- Budgets and banned phrases: `design-system.md`, "Copy" (cite; do not restate).
- Copy deck: every visible string with its word count, filled before building.

## Ownership

- Files this unit owns:
- Files it must not touch (other units, reserved paths in `vesconte work list`):
- Shared components touched this wave and their single owner:

## Responsive, input and themes

- Phones 320×568, 360×640, 375×667 and 390×844 (all four for anything sticky, pinned or fixed); tablet; 1440×900; wide:
- Light and dark, both designed; reduced motion; forced colours:
- Keyboard, including where focus returns after a dialog closes or a selection clears; touch targets at least 24 px, 44 preferred:
- Effects captured over a real page (company page, ranking), not a blank test page:

## Evidence and process

- Station: claim a key, work in a managed task, commit often. No push, no PR, until the founder has approved the screens.
- Captures: before (`origin/main`) and after, 1440×900 and 390×844, light and dark, every forced state, into `$VESCONTE_ARTIFACTS/<wave>/<unit>/`, `chmod go-w`. No IP addresses, cities or real accounts in any capture.
- Word count of the first viewport for each screen.
- Notes beside the captures: mode, job, reader questions, inventory, reuse ladder, states.
- Checks: `npm run verify` with the copy lint at zero for touched files; the relevant Playwright specs, none skipped without a reason; overflow 0 at 320 px; no console errors.
- Record progress on the key: branch, head SHA, capture paths, next action "independent critique, then founder review". Do not self-certify.

## Cost and process rules

- Effort: `high` default, `medium` for mechanical work, `xhigh` only with a reason, `max` only if the founder asked. Chosen: ___ . Reason if not `high`/`medium`:
- Model: Opus 5.5 for design builders and critics; Sonnet 5.5 at `medium` for mechanical work and multi-source reading. Chosen: ___ .
- One agent for this unit. It starts no subagents unless this brief says so.
- No polling: no Monitor, heartbeat or "wait until N/M" loop; one blocking wait or end the turn; no background command left pending.
- Images: one contact sheet, viewed once; long logs go to files and are grepped.
- Parallelism: at most two heavy UI units at once; one Next server per unit.
- Report: end with approximate token use (calls and context) and the first contact sheet within about 1 h.
- Stop threshold: about 40M tokens or 2 h without a contact sheet; stop, report and ask the founder before continuing.

## Acceptance

- Functional criteria:
- Visual criteria:
- Accessibility and performance criteria:
- Tests and commands:

## Non-goals

- Out of scope:
- Deferred decisions, and who owns each:
