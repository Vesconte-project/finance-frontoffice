# Model Lab

Status: runs on the platform API (`docs/api/model-lab.md`), and on synthetic fixtures for Preview and browser QA (`MODEL_LAB_FIXTURES=true`). Against a backend without the routes, `/lab` shows "The Model Lab is not open yet".

One Model Lab for a self-directed investor, replacing the three older labs. Depth is Guided, Advanced or Full in the same product; admins use the same product (role `admin`, permission `research.internal.run`) and also see the Full depth and the Review page. Platform control lives in the backoffice. Founder direction is in the Decisões database in Notion.

## Pages

Routes and names come from `lib/model-lab/ia.ts` (base `/lab`, noun "run"; final since 2026-12-02). Every `/models/*` address redirects permanently (308), query string kept. There is no Lab bar (FV-29): the tab row shows only with a choice (admins: Theses · Review); New thesis and the allowance sit in the home's title row; the detail switch (Guided, Advanced, Full) sits in the header of each block it changes: Latest run, a single run's Outcome, the composer's title row. Objects are single pages with a path, never a second tab row (IA shell, 2026-12-02).

| Route | What |
|---|---|
| `/lab` | Your theses; first-use example |
| `/lab/new/money` | Composer: from a run (`?thesis=…&again=<run>`, or the thesis's newest strategy run with `?thesis=…` alone) it opens on every setting of that run, read from its stored draft by `lib/model-lab/composer-start.ts`; with no run, or a draft that cannot be read, it opens on the default settings and says so (`lab.composer.defaults.*`). A signal test, or the thesis it started, has no strategy: no form opens, and the page says so (`lab.composer.signal-test`). The form has the thesis as a sentence, stock picker (ticker index loaded once, filtered locally), rigor, settings by depth (Detail switch in the title row) with a value line for every number, "compare several values"; beside it "Your run": what it makes, price by step, the checks, and the allowance right above Start run (FV-29); states on PromptPanel (`lab.composer.*`) |
| `/lab/theses/[id]` | One page: Latest run (evidence per finance-backend #129), Runs, Versions |
| `/lab/runs/[id]` | One run: progress while it runs (job id), results once it has them (test id): a set opens on its set view, a single run on its outcome and cost |
| `/lab/review` | Admins: shared theses, then candidates. Approval is in the backoffice |
| `/alerts` | The site inbox (account menu). `?source=thesis:{id}` or `?show=unread` opens it filtered; no page links to either today. The server's unread count and the last 30 days, a pulse per day, a timeline by day with tone in the contract's words (OK, Warning, Problem), source, rule and a one-line reason; one card per thesis or panel; filters, a removable source chip, mark as read |

## Where it lives

- `lib/model-lab/`: `contract.ts` (types), `source.ts` (interface), `backend-source.ts` and `fixtures/` (two implementations), `bff.ts` + `validate.ts` (route logic), `params.ts` (settings by layer and depth), `thesis-sentence.ts`, `value-track.ts`, `mode.ts`.
- `components/model-lab/`: composer (`Composer`, `SentenceBuilder`, `ParamEditor`, `ValueTrack`, `StockPicker`), run and results, thesis blocks (`thesis/`), alerts, admin sharing and candidates.
- `app/(app)/lab/**` and `app/(app)/alerts` pages and `app/api/model-lab/[...parts]/route.ts`.

## Behaviour to preserve

- The platform shows numbers against thresholds, never a verdict or a forecast.
- Settings change what is retrained (model), reused (rules) or only re-simulated (trading assumptions); the quote prices them differently.
- A run trains on the families chosen on Features and no other. The platform always adds the family of the sentence's `who`, so `who` follows the chosen families (`whoOfFamilies`), and Run waits while none is chosen.
- A track never loses its last value; at most eight values; settings that do not apply to the chosen verb do not multiply the run count.
- Every action has a keyboard route; touch targets are at least 44px.
- Fixture "States" control (cookie `model_lab_preview`) exists only in fixtures mode. The cookie also takes `access=closed`, `access=signed-out` or `access=unreadable`, which the control does not offer: the pages as an account without the Lab gets them, as a reader with no session gets them once the Lab is released, and as they are when access cannot be read. `plan=free` is an account with no right to the open Lab, in its access answer too.

## Checks

- Unit: `tests/model-lab-*.test.ts` (in `npm test`), `tests/platform-client.test.ts`.
- Browser: `e2e/model-lab-composer.spec.ts`, `e2e/model-lab-flow.spec.ts`.
