# Agent Development Setup

## Prerequisites

- Git and a configured Git identity.
- Node.js matching `.nvmrc` for reproducible local work; `package.json` records the supported minimum.
- npm and project dependencies installed with `npm ci`.

Run:

```bash
npm ci
npx playwright install chromium
./scripts/check-agent-environment.sh
npm run verify
npm run qa:browser
```

Copy variable names from `.env.example` into `.env.local` and obtain values through the team's approved secret channel. Never commit `.env.local`, tokens, cookies, browser storage, or credentials.

## Stored in Git

`AGENTS.md`, documentation that describes the code, API contracts and request templates, scripts, test configuration, and non-secret fixtures belong in Git. Work status, decisions, briefs and handoffs do not (see "Where things live" in `AGENTS.md`).

## Local only

Codex authentication, CLI preferences, bubblewrap/sandbox policy, actual environment values, Node installation, Playwright browser binaries, MCP configuration and indexes, tokens, Clerk/Stripe/backend credentials, GitHub permissions, and optional tool caches remain local.

Browser binaries are intentionally not installed by `npm ci`. Install only the required project with `npx playwright install chromium`; CI may need OS dependencies via `npx playwright install --with-deps chromium`.

Playwright owns the QA server lifecycle. Do not start `npm run dev` separately for browser QA; use `PLAYWRIGHT_BASE_URL` only when an existing external server is an intentional test target.

When work continues on another computer, confirm Git state, the environment check, and the last validation recorded in the PR before editing.

## Agent runtimes

No agent runtime is configured from this repository. Model choice, reasoning effort,
subagent creation, and sandbox policy belong to whichever CLI or client a contributor
runs, and are configured there.

`docs/agents/roles.md` still describes *when* a specialist is worth creating and who may
edit what. That is product and review judgement, and it applies whatever runtime executes
it — it is not a runtime configuration.
