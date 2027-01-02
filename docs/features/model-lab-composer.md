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

## Prepared tests

Open to the reader when the backend's catalogue says so of `model_lab.prepared_tests` (`openFeatures`, `lib/surface-access.ts`), whatever the plan: preparing and opening ask only that, and who may run is the quota's to say. While it is closed the composer is the same for every way of opening it, and the platform answers 404 to a link.

- The composer is mounted with a starting draft, where it came from (`ComposerOrigin`: blank, thesis, link) and the context of the thesis it lands in. Words about an earlier run belong to the `thesis` origin alone, when it starts from one (`testId`). `startOf()` (`lib/model-lab/composer-steps.ts`) is the one answer to "where does a new test start": the served `start` of the capabilities when there is one, the local defaults otherwise.
- `/lab/new?from=link` opens a test prepared outside the page, on Review, under "Prepared test"; the page's title takes the focus, as on a new page. An address that also names a job, a thesis, a run or a draft opens as it always has.
- A link is `/lab/new#…`, with the test after `#`. `PreparedLink` (`components/model-lab/PreparedLink.tsx`, in the layout of `/lab/new`) moves it to this tab's storage and leaves `/lab/new?from=link` in the address: an inline script as the page is read (`takeLink`, `lib/model-lab/draft-link.ts`), and the same function once the page runs, for a page reached from inside the site and a link opened over it. With no session the server sends the reader to `/sign-in?redirect_url=…`, and the browser carries what follows `#` along: once prepared tests are released the sign-in page has `PreparedLink` too, which keeps the test and leaves `/sign-in?redirect_url=%2Flab%2Fnew%3Ffrom%3Dlink`. The platform reads the link (`POST /v1/model-lab/drafts/open`), in the body; the site reads none of its fields. Anything after `#` that carries a pair leaves the address, and is taken as a test when it names one of the fields every test has (`outcome`, `stocks`, `days`, `measures`), as an application may rewrite a link it passes on; with none of them the page asked for opens. A browser that keeps nothing for the site has no test after either way: "No prepared test here", with a clean address. The usage statistics never carry the test.
- `LinkArrival` mounts the composer only with the platform's whole answer. A refused link says why (damaged, out of date, unknown tickers, too many tests); one that could not be read is kept and tried again. A second link over a test in the tab waits for the reader: Open new test or Keep current test. A waiting link is of the first signed-in reader who sees it, and goes with them; one opened with no session is of whoever signs in. A refused link never takes the place of the test in the tab.
- The tab keeps the test for its reader for 12 hours: a sign-in comes back to it, and a reload or a visit elsewhere on the site finds the reader's changes ("Your changes were kept", with Start over), an unfinished choice and the name of the list the stocks came from included. Changes that cannot be read back are said to be gone, and the test opens as it was prepared. Running it ends that. Another tab, or a sign-in that ends in another tab, has no test: "No prepared test here".
- Fixture mode opens `/lab/new#` with `PREPARED_LINK` (`lib/model-lab/fixtures/prepared.ts`).
- Review, for every origin: "What this test uses" (`ReviewSummary`, rows from `lib/model-lab/review-summary.ts`) replaces "Your choices". Choices that make past results look better come first, then every stock, then the question, then each setting that differs from where a new test of the same question starts, or that such a test does not have. It reads the draft on screen. Beside the horizon stands what does not sell a stock (the days, and the gain and the loss of a question that has them). On phones only what the sentence says in full opens with Show all: a picked ticker, or the benchmark of a job whose sentence names none, stays in view.
- Features names every family the test trains on (`trainedFamilies()`), as in any other test. A prepared test left with none comes back with none.
- Review reads in the order of the decision: what the test uses, the thesis, the check depth, then Costs and Price and report, each behind one line (`FoldLine`) at every width. Edit on a cost opens its line.
- A price refused with a wait (429) keeps the draft and counts down on Try again; nothing is priced until the wait ends.
- A prepared test asks which thesis it joins, New thesis or Add to, with nothing chosen; without theses it is a new one. An answer of "not found" reads the list again: a thesis no longer in it leaves the choice, which stays open, with Run off, until another is chosen, and one still in it stays picked. "Choose a thesis" in the dialog leads to the choice from any step. Run is on Review alone and opens a confirmation (`ConfirmRun`: variants, price, part of the balance) that starts on Cancel. Changing the draft or the step closes the question. The platform's warnings are read in Review above Run (`ReviewWarnings`), their reasons behind Details on phones; This run keeps what blocks. Where a plan is all that is missing it opens and is edited, with the usual "Start runs with Pro".
- "Start runs with Pro" shows only when `quota.reason` is `research_plan_required` (`runsOpenWithPro`). With any other reason the composer asks for the price as for anyone, and the quote's finding says what stops the run ("Your plan cannot be confirmed").

## Behaviour to preserve

- The platform shows numbers against thresholds, never a verdict or a forecast.
- Settings change what is retrained (model), reused (rules) or only re-simulated (trading assumptions); the quote prices them differently.
- A run trains on the families chosen on Features and no other. The platform always adds the family of the sentence's `who`, so `who` follows the chosen families (`whoOfFamilies`), and Run waits while none is chosen. A chosen family can always be taken off, one that cannot be picked today included.
- Try again after a lost answer sends the run under the same `Idempotency-Key`, whatever is answered next, until the draft changes or the run starts (`submissionAfter`, `lib/model-lab/composer-view.ts`). When that run is then not found and its thesis is not what is missing, the dialog says that it may have started and leads to the runs; Run after that starts a new one. A refusal with no answer lost before it gets a new key.
- A track never loses its last value; at most eight values; settings that do not apply to the chosen verb do not multiply the run count.
- Every action has a keyboard route; touch targets are at least 44px.
- Fixture "States" control (cookie `model_lab_preview`) exists only in fixtures mode. The cookie also takes `access=closed`, `access=signed-out` or `access=unreadable`, which the control does not offer: the pages as an account without the Lab gets them, as a reader with no session gets them once the Lab is released, and as they are when access cannot be read. `plan=free` is an account with no right to the open Lab, in its access answer too. `qa=open` opens the assistant, its chat, the AI connections and prepared tests, which are closed without it; `qa=released` also puts them on the list of released features, as does `qa=open` with `access=signed-out`. Prepared tests stay closed with `access=closed`.

## Checks

- Unit: `tests/model-lab-*.test.ts` (in `npm test`), `tests/platform-client.test.ts`.
- Browser: `e2e/model-lab-composer.spec.ts`, `e2e/model-lab-flow.spec.ts`; `e2e/model-lab-link.spec.ts` and `e2e/model-lab-prepared.spec.ts` for prepared tests, closed and open by the `qa` choice of the preview cookie.
