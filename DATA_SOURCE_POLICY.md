# Data Source Policy

## Removed Legacy Search (do not reintroduce)

The site previously shipped a Yahoo-backed autocomplete at `/api/search`
(`query2.finance.yahoo.com/v1/finance/search`) with a follow-up enrichment
route at `/api/tickers/enrich` that decorated suggestions with price, quote
type, and regime data. Both were deleted (commits `2cc0333` and `dc5e563`)
and no longer exist in this repo or in production. If you see search rows
carrying price/regime/asset-type data, you are looking at a stale build or
cached bundle — not at current code. Do not recreate these routes or any
third-party symbol lookup for autocomplete.

## Canonical Runtime Sources

The frontend reads ticker data from our backend-facing routes only. Do not add browser or route-handler calls to third-party symbol lookup services.

Ticker autocomplete is intentionally narrow:

- Ask `POST /api/tickers/search`. The site's server ranks the one search list (`lib/search/rank.ts`); the browser never downloads it, and there is no second way.
- Each question asks the backend whether the list changed (`lib/search/list.ts`) before anything else: the backend applies the reader's limits there. A refusal is shown, never worked around with the copy held.
- What is typed and what was last opened go in the body of the question. Answering never stores, logs or caches them, and they never stand in an address. No event carries what is typed. The browser keeps the last six opened, as before.
- It is one list of everything the site can open; a row's `kind` is the backend registry's, never a guess. An `id` without a colon is a listing; `unclassified` is a listing the registry does not describe yet, and its row shows its venue alone.
- Read it through `listings` or `bySymbol` (`lib/search/rows.ts`) wherever only symbols make sense (Model Lab, calendar, watchlist, sitemap).
- Render names, codes, the quiet line, and coverage state directly from the index.
- Do not call scorecard, per-symbol, or enrichment endpoints while typing, opening, or rendering suggestions.

The search list must include every field the autocomplete needs. Do not add a background enrichment path to the autocomplete.

## Stock Page Data

Stock pages should use backend summary/profile/scorecard/history routes exposed through the local API and server helpers. If a field is missing, render a graceful empty state instead of adding a client-side provider lookup.

## Investor pages

`lib/investor-pages.json` is the one list of outside addresses kept by hand for company pages: the front page of each company's own investor section, by symbol, with the day the list was last confirmed. Every address is confirmed one by one and never filled from a provider: the page was opened or, where the site refuses robots, the company's own link or filing names it. To add one, follow the company's own link to its investor section and write the plain https address, without parameters, under the symbol as the search index writes it, in order; `tests/investor-pages.test.mjs` holds the rules. To check them, run `npm run check:investor-pages`, which opens each address once, lists what it found and changes nothing; after going through the whole list, set `confirmed` to that day. The list is read on the server only (`lib/investor-pages.ts`).

## Backend Contract Discovery and Gap Ownership

Before changing backend-dependent behavior, check accessible `finance-backend/docs/api-contract.json`, then `finance-backend/docs/openapi.json`, then the owning repository's semantic evidence. Only after that inspect this repository's local routes, helpers, types, tests, and `docs/api/` consumption notes. Owned gaps are recorded as Linear `[Gap] REQ-0NN` issues, indexed in the Notion page "Frontoffice — limites semânticos e referências de contratos" (https://app.notion.com/p/3e48c18836c881659b88d3a18c3be269), not in this repository. Frontend documentation is not primary backend contract truth.

Classify missing support before proposing an endpoint:

- source missing → `finance-data-ops`
- canonical/derived semantic → `finance-feature-store`
- ML evidence → `ml-lab`
- signal intent → `finance-strategy-lab`
- realized simulated validation → `finance-backtest`
- experiment lineage → `finance-research-orchestrator`
- eligibility/activation → `finance-backend`, module `app/registry_domain`
- HTTP exposure → `finance-backend`
- deployment/runtime composition → `finance-infra`
- frontend consumption/state → `finance-frontoffice`

The HTTP owner is not automatically the semantic owner. Record the owned gap and upstream evidence. Without an explicit approved decision, do not fill it through frontend derivation, third-party lookup, endpoint fan-out, approximate substitution, or a graceful state presented as complete data.

## Agent Checklist

- `/api/tickers/search` is the one public endpoint that takes free text, and it answers from the search list alone. Do not create another.
- Do not add autocomplete sources outside that list.
- The index lists a row for each page being built that the backend does not list yet (`lib/instruments/without-figures.ts`). Such a row, and every row of a kind whose page asks for no figure, carries `beingBuilt: true`. `listingsOnly` leaves out every row that is no listing, and the backend's own row for an instrument always wins over ours. Never add a row that opens nothing.
- Do not add direct-open/manual ticker suggestions that bypass the index.
- Do not add autocomplete enrichment, scorecard, or per-symbol fetches.
- Add or update tests when changing ticker autocomplete or data-source behavior.
- Verify backend contracts and classify the ownership layer before recording a gap or proposing HTTP exposure.


## Onboarding de tickers reservado à administração

Os proxies públicos POST /api/tickers/request e GET /api/tickers/status e o helper
associado foram apagados. Não existe pedido automático de onboarding no site nem
fallback para o segredo partilhado. A mutação fica apenas no backend administrativo,
com sessão JWT e RBAC explícito. Um pedido autenticado do utilizador depende de um
contrato de produto futuro; este corte não cria direitos comerciais ou quotas.
A pesquisa continua a usar só a lista da pesquisa. Produção: estes dois caminhos ficam
404, independentemente da ativação de /v1. Nenhuma credencial ou configuração de
produção é alterada.
