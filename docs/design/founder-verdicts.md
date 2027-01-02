# Founder verdicts

How a founder verdict on visual work becomes a rule, and the calibration set critics compare new screens against. The verdicts themselves, in the founder's words, are in the Decisões database in Notion, numbered FV-NN; code and docs cite those numbers. The rules they produced live in [`design-system.md`](design-system.md) and [`playbook.md`](playbook.md). Process: [`playbook.md`](playbook.md).

## How to add a verdict

Required for every agent that receives one. Do it the same day.

1. Record the verdict in the Decisões database in Notion: the founder's words **verbatim, in the original language** (Portuguese), typos included, a one-line English gist, the screen, what changed, and the evidence (PR, commit). Take the next FV number there; never rewrite an old entry, and when a later verdict reverses one, say so in the new entry.
2. Here, add only the rule or the test: turn the rule into `design-system.md`, `playbook.md`, the copy lint or a test wherever code can check it, in the same PR when you can. Cite the FV number beside the rule. No dated history in this repository.
3. Add the screen as a calibration example to the `vesconte-ui-critic` skill (`references/calibration.md` in `finance-adaptive-agents`) through the Team Skills workflow, and to the table below when it is a reference screen.
4. Calls the orchestrator took on the founder's delegation are recorded in Notion as the orchestrator's, not as verdicts. They are reversible until he confirms them.

## Calibration set

For critics: compare a new screen with these before judging it. The captures are local station evidence under `artifacts/` and may be gone; the PRs and the verdicts in the Decisões database in Notion (by FV number) are the durable record.

| Kind | Screen | Founder's reason | Local evidence |
| --- | --- | --- | --- |
| Accepted | Company Financials and Fundamentals tabs, homepage | The target style, "em cores e organizacao" (FV-08) | The live site |
| Accepted | The integrated wave: watchlist A, locked ranking overlay, Today menu with backdrop, alerts | "está bastante bom", "honestamente está muito fixe" (FV-17, FV-18; the account page of that wave was replaced, FV-117) | `artifacts/finance-frontoffice-redesign-integration-r1b-99a63af5/redesign-final/` |
| Accepted | Ranking pages, seventh round: switch, dots, company card, weights in the pop-up | "para ecrãs de pc está otimo", "o resto parece me bem" (FV-96, FV-99) | `/qa/rankings` |
| Accepted | The assistant opening beside the page, on the phone as a sheet | "sim estava otimo" (FV-122) | `e2e/assistant-panel.spec.ts` |
| Accepted | Instrument overview: chart with key readings, one kind of thing on the wheel | "gosto imenso da ideia de ter este key readings", "o resto parece estar bem" (FV-108, FV-110) | `/qa/instruments/country/portugal`, `/qa/instruments/commodity/crude-oil` |
| Accepted | Account page, House, second round: one page over the living sky, panels of unequal size, the plan drawn as lines | "dos que mostraste prefiro o modelo de House", "parece me muito boa" (FV-117, FV-125) | `/qa/account` |
| Accepted | The page of a question in the Model Lab: Ask, an answer with its five numbers, try again, the final test | "Constrói a página assim" (FV-153) | The Lab's browser tests draw each one on the examples of the contract |
| Accepted | The screens of that page that were not drawn first: a run that waits, runs, ended in part, failed or stopped; what cannot be calculated; the list of runs; compare | "Podem ficar assim" (FV-154) | The same browser tests; the rules are below |
| Accepted | The life of a model in the Lab, from drawings: the front page, one model, forecasts and what came, bring in a model | «sim publica tudo se os reviewers aprovarem», and he adjusts later with every page on made-up data (D-2027-01-02-PUBLICAR-E-AJUSTAR-DEPOIS) | The Lab's browser tests draw each one on a made-up world |
| Rejected | A row of facts over the page, and a mixed list of links beside the chart | "ninguem lê e ocupam muito espaço", "está muito feio assim" (FV-102) | Not preserved |
| Rejected | A country's market map with a ball for each company | "aqui eu não quero bolas... eu quero subdivisoes nas divisões" (FV-110) | Not preserved |
| Rejected | Rankings with a large title and a "How it's read" text | "tem muito texto inutil", "temos um mega titulo porque?" (FV-89) | Not preserved |
| Rejected | Wave 1: `/screener`, `/markets`, `/signals`, the personal area | Long text, "slop website", invented states (FV-10) | `artifacts/finance-frontoffice-redesign-states-c43deac0/`, `…-redesign-nav-bdbfd997/`, `…-redesign-personal-ba7278f4/` |
| Rejected | Watchlist round 2 | "está tao boring": sort and chart lost (FV-14) | `artifacts/finance-frontoffice-redesign-personal-r2-polish-233a3562/` |
| Rejected | Locked ranking as a plain card | Not the official pattern; "cria mais variantes" (FV-14) | `artifacts/finance-frontoffice-redesign-states-r2-fix2-bbe2ac0b/` |
| Adjusted | Fundamentals with background washes | Washes read as haze (FV-07) | Not preserved |

### Rules of FV-154

| Rule | Held by |
| --- | --- |
| A run that waits says how many runs are before it | `e2e/model-lab-answer.spec.ts`, "FV-154: a run says how many are before it…" |
| A run on its way says where it is, and has Stop | The same test, and "a run is stopped with one press…" |
| A stop or a failure says why, and that the coins came back | The same two tests |
| A run that ended in part says what ran and what was charged | "FV-154: a run says how many are before it…" |
| Compare gives each side a different title, by what makes it different | `e2e/model-lab-questions.spec.ts`, "two answers stand side by side with what differs…" |

### Rules of D-2027-01-02-LAB-VIDA-DE-UM-MODELO

| Rule | Held by |
| --- | --- |
| A forecast that waits says until when, and an estimated day says that it is estimated | `tests/model-lab-life.test.ts`, "on the first day nothing is known…"; `e2e/model-lab-life.spec.ts`, "the first day…" |
| Nearer or further is said only of what came and counts | `tests/model-lab-life.test.ts`, "nearer or further is said only…" |
| The ones that went wrong, the ones that do not count and how many were taken away stand on the same page | `e2e/model-lab-life.spec.ts`, "every forecast stands in one list…" |
| Anybody can work a lock out again | `tests/model-lab-life.test.ts`, "the lock of a night…" |
| A mark says what came by its shape, and not by its colour alone | `components/model-lab/life/Marks.tsx` |
