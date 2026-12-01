# Model Lab

Status: built against a target contract the backend does not serve yet (`docs/api/model-lab.md`). It runs on synthetic fixtures for Preview and browser QA (`MODEL_LAB_FIXTURES=true`), and otherwise on the platform API; until the backend serves it, `/models` shows "The Model Lab is not open yet".

One Model Lab for a self-directed investor, replacing the three older labs. Depth is Guided, Advanced or Lab in the same product; admins use the same product (role `admin`, permission `research.internal.run`) and also see the Lab depth and the Admin page. Platform control lives in the backoffice. Founder direction is in `docs/product/decision-register.md`.

## Pages

| Route | What |
|---|---|
| `/models` | Your theses, "since you last looked" alerts, first-use explanation |
| `/models/new` | Composer: the thesis as a sentence, stock picker (ticker index loaded once, filtered locally), rigor, settings by depth with a value line for every number, "compare several values", live quote and preflight, submit |
| `/models/runs/[id]` | Progress, stages, cancel, failure with refund |
| `/models/theses/[id]` | Evidence, Tests, Watching, Notes and versions, How it was calculated (Lab) |
| `/models/tests/[id]` | Set of variants: grid by measure, slices, one-cell warning, pinned lines |
| `/models/compare` | Two to four theses side by side |
| `/models/panels`, `/new`, `/[id]` | Combine tested models: Today, Models and rule, Evidence, Alerts, How it was calculated (Lab) |
| `/models/alerts` | Inbox: the server's unread count and the alerts shown from the last 30 days, with a pulse of alerts per day (hidden when there are none); a timeline by day where each alert shows its tone in the contract's words (OK, Warning, Problem), its source, its rule as the server writes it, a one-line reason and, when it has counts, dots for before and after; one card per thesis or panel with its 30-day rhythm, current checks or agreement needed, alerts in the last 7 days and weekly limit as plain counts; filters, a source filter shown as a removable chip, mark as read |
| `/models/admin` | Models shared between admins, and candidates for production (admins only). Approval is in the backoffice |

## Where it lives

- `lib/model-lab/`: `contract.ts` (types), `source.ts` (interface), `backend-source.ts` and `fixtures/` (two implementations), `bff.ts` + `validate.ts` (route logic), `params.ts` (settings by layer and depth), `thesis-sentence.ts`, `value-track.ts`, `mode.ts`.
- `components/model-lab/`: composer (`Composer`, `SentenceBuilder`, `ParamEditor`, `ValueTrack`, `StockPicker`), run and results, thesis tabs, panel tabs, alerts, admin sharing and candidates.
- `app/(app)/models/**` pages and `app/api/model-lab/[...parts]/route.ts`.

## Behaviour to preserve

- The platform shows numbers against thresholds, never a verdict or a forecast.
- Settings change what is retrained (model), reused (rules) or only re-simulated (trading assumptions); the quote prices them differently.
- A track never loses its last value; at most eight values; settings that do not apply to the chosen verb do not multiply the test count.
- Every action has a keyboard route; touch targets are at least 44px.
- Fixture "States" control (cookie `model_lab_preview`) exists only in fixtures mode.

## Checks

- Unit: `tests/model-lab-*.test.ts` (in `npm test`), `tests/platform-client.test.ts`.
- Browser: `e2e/model-lab-composer.spec.ts`, `e2e/model-lab-flow.spec.ts`.

## Not done

- Backend routes (`finance-backend`), feature-store "falling market" flag, strategy-lab panel loading from stored runs, the panel's own-conditions builder and the Linear `[Gap]` records.
