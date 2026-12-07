# Model Lab: local run and rules

## Run it locally

`npm run dev:lab`, then open <http://localhost:3000/lab>. No backend and no Docker: the Lab reads synthetic data from `FixtureSource` (`MODEL_LAB_FIXTURES=true`), and the repository's fixture backend (`scripts/e2e-backend-stub.mjs`) serves the ticker index for the stock picker. The fixture panel on Lab pages (`components/model-lab/PreviewStates.tsx`) switches role, plan and fixture states.

- It needs Clerk **Development** keys (`NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=pk_test_…`, `CLERK_SECRET_KEY=sk_test_…`) in the private `.env.local` or the shell, as browser QA does: the site's Clerk middleware and provider refuse to render without them, even though the Lab on fixtures never calls Clerk. Production keys are refused; keyless provisioning stays off.
- Ports are fixed: the app on `localhost:3000`, the fixture backend on `127.0.0.1:3102`. If one is in use, the command stops; free the port, never pick another. Browser QA owns 3100 and 3101.
- Build output goes to `.next-lab/`. Ctrl+C stops both processes.
- It is for looking at the Lab, not QA: browser checks run with `npm run qa:browser`.
- The real backend instead: `npm run dev:platform` (Docker and Clerk and Stripe test keys; see `finance-infra/platform-local/README.md`).

## Rules every agent must know

1. **Merge is not install.** Read the latest `finance-prod/<component>/…` check on the merged commit. Neutral means observed, not installed.
2. **Run the consumer's contract tests before any contract change.** When the backend changes the compiled job, the worker, which rebuilds the job from its pinned template, can refuse every run. Export `tests/export_model_lab_policy_contract.py` from finance-backend and run the orchestrator's policy tests against it.
3. **The frontoffice parser is strict.** `lib/model-lab/results.ts` validates the backend's results. An unknown value on a field it checks (a guard scale, a version, a reason on a guard that holds) fails the whole results page. New fields are ignored. Only add fields; if a value set must grow, ship the frontoffice change first.
4. **The frontoffice client reads a closed list of routes.** `lib/platform-client.ts` names every backend path the site may call. A new backend route is invisible to the site until it is added there.
5. **Worker changes need a binding.** Orchestrator, backtest, ml-lab and strategy-lab changes reach production only through a finance-infra binding (`deploy/research-datasets/reviewed-runtimes.json`, `docs/ENG259_SHARDS_CUTOVER.md`) that the server agent installs. Backend-only changes deploy through the release gate; a schema migration needs a finance-infra registration and the server agent first.
6. **Check the Vercel deploy after a frontoffice merge.** A merge can create no deployment. Look for a production deployment of the merge sha, and ask for one if it is missing.
7. **No production data leaves the server.**
8. **Locked previews never call the API.** They are fake and generated in the browser.
9. **Respect the compute budget.** Read [ENG-335](https://linear.app/financestocks/issue/ENG-335) on agent compute and long jobs on the laptop before you start one.
