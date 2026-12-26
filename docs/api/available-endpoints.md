# Contratos consumidos pelo frontoffice

Fonte executável: `finance-backend/docs/api-contract.json` e `docs/openapi.json`.
Inventário método/caminho, ficheiro, autenticação e origem:
`finance-infra/docs/eng196/consumidores.csv`.

| Família | Backend | Origem / autenticação |
|---|---|---|
| Preços e empresa | `/v1/tickers/{ticker}/*` | SSR/BFF, sessão opcional + Access no servidor |
| Lista da pesquisa: uma linha por instrumento de qualquer tipo | `/v1/instruments/index` | BFF `/api/tickers/index`, sitemap e nomes do calendário; sessão opcional + Access no servidor |
| Fundos: posições, histórico, sobreposição, fundos próximos, estudo do preço, o que os faz mexer e o que pagaram | `/v1/instruments/{id}/members` (`/history`), `/overlap`, `/related`, `/study`, `/exposure`, `/income` | SSR, um só leitor (`lib/instruments/fund-reader.ts`); um 404 de `/exposure` ou `/income` quer dizer que o backend ainda não os tem, e a aba não aparece; as posições seguintes pelo BFF `/api/instruments/{id}/members`; sessão opcional + Access no servidor |
| Indicadores (`macro:<slug>`): a taxa ao longo do tempo e as publicações, também como se sabiam num dia passado, e o país de que são | `/v1/instruments/{id}/study`, `/releases` (`known_on`), `/links`; os países lado a lado, `/v1/instruments/values?instrument=…&every=month` | SSR, um só leitor (`lib/instruments/indicator-reader.ts`); um 404 de `/study`, ou um estudo sem valores, é um indicador sem página; `next` nulo só quer dizer «sem data marcada» a partir de `calendarFrom` |
| Moedas, aba Overview: o que as ações fizeram nos meses em que a moeda subiu e nos em que desceu | `/v1/instruments/{id}/exposure` (`shares`, ou `noShares` com a razão) | SSR, um só leitor (`readCurrencyShares`, em `lib/instruments/currency-reader.ts`), um pedido por página; um 404, ou uma resposta sem `shares` nem `noShares`, é um backend que ainda não os tem, e o bloco diz «Being built» |
| Moedas, aba Rates: a taxa diretora, a yield a 10 anos e a taxa menos a inflação, ao lado das da moeda do leitor | `/v1/instruments/{id}/links` de cada moeda, que tem o banco central e as obrigações do seu lugar, `/study` dos dois bancos e, quando as yields não contam o ano da mesma maneira, o da curva | SSR, só nessa aba (`lib/instruments/two-places-source.ts`); com várias páginas de obrigações vale a do lugar do banco, ou nenhuma; sem banco de um dos lados, «Being built» |
| Obrigações de um governo, bloco «10-year, by country»: o que cada governo paga por dez anos, no mesmo mês | `/v1/instruments/values?kind=country&figures=ten_year_yield&every=month&from=…`, e `/v1/instruments/{id}/links` da página, que diz de que país são as obrigações | SSR, um só leitor (`readYieldsByCountry`, em `lib/instruments/country-reader.ts`); o mês é o que mais países têm, e um país sem esse mês fica depois dos outros com o seu; um 422, ou um só país, deixa o lugar em «Being built»; `ten_year_yield` é também uma figura das páginas de países, e contra um backend que não a conhece as outras pedem-se sem ela |
| Obrigações de um governo, blocos «Gap between countries» e «Related government bonds»: a yield a 10 anos do país menos a de outro, por mês, e os países cujas yields se mexeram mais como a sua | `/v1/instruments/{id}/study?line=ten_year_yield&against=country:…` e `/v1/instruments/{id}/related?line=ten_year_yield`, com o país da página, que `/links` diz | SSR, um só leitor (`lib/instruments/yield-gap-reader.ts`); só se pede a diferença escolhida, e as outras vêm pelo BFF `/api/instruments/{id}/yield-gap?against=country:…`, que gasta o limite do leitor; uma resposta sem `against` ou sem `line` é um backend sem estas perguntas: nenhum país se oferece e os lugares ficam «Being built», como na zona euro |
| O retorno de um fundo nas duas moedas, e as ações ao lado das obrigações do seu país | `/v1/instruments/SPY/exposure?currency=` | SSR (`fund-in-moneys-source.ts` na página da moeda, `shares-and-bonds.ts` na aba Stocks de uma curva), com o leitor dos fundos |
| Previsões de um indicador ou da taxa de um banco central, edição a edição, e o que se seguiu | `/v1/instruments/{id}/forecasts` (`known_on`) | SSR, um só leitor (`lib/instruments/forecasts-reader.ts`), um pedido por página; `main` diz de que trata a página; `knownFrom` de uma edição não é o dia em que saiu; um 404 sem `known_on` é um backend sem esta resposta: a aba do indicador não aparece e os blocos do banco ficam «Being built» |
| Acontecimentos de um instrumento: publicações dos indicadores, mudanças das taxas dos bancos centrais e as suas reuniões com os votos, por dia | `/v1/instruments/{id}/events` (`kind`, `from`, `to`, `known_on`) | SSR, um só leitor (`lib/instruments/events-reader.ts`), um pedido por página, e mais com `to` quando a resposta diz `more`; o separador e a próxima reunião de um banco pedem `kind=meeting&from=<hoje>`, e um 422 é um backend sem reuniões; um 404 sem `known_on` é um backend sem esta resposta e o bloco fica «Being built»; o dia de uma taxa é o da entrada em vigor, não o da decisão, que é o da reunião |
| Empresas de fora de um país, empresas que vendem uma matéria-prima ou devem numa moeda, e aquilo de que uma empresa depende, segundo os relatórios anuais entregues nos EUA | `/v1/instruments/{id}/companies` (`home`, `known_on`), `/v1/instruments/{id}/dependencies` | SSR, um só leitor (`lib/instruments/dependence-reader.ts`), um pedido por página; cada valor fica na sua unidade, `amounts` nunca se soma e só `share` ordena; `note` é sempre escrita na linha; `home` só se envia para um país; com menos de cinco empresas, ou com um 404 sem `known_on`, o bloco do país e da matéria-prima fica «Being built» e o da moeda não existe; o link do documento é do leitor, o servidor não o pede |
| Moeda de apresentação e cotações que acompanhamos | `/v1/currencies`, `?currency=` nas leituras de ticker, `listings` no summary | SSR/BFF (`/api/currencies`, `/api/stocks/{ticker}/quote`, `/api/stocks/{ticker}/history?currency=`); ver `display-currency.md` |
| Calendário | `/v1/calendar` | SSR, público, mesmos tetos nos três níveis |
| Rankings reduzidos | `/v1/screener/rankings` | SSR, top 10: posição/ticker/score |
| Ranking semanal gratuito | `/v1/screener/rankings/weekly` | SSR, público e sem parâmetros: a data escolhe leitura e setor, e a resposta diz quais (`weekStart`, `reading`, `sector`, `asOf`) |
| Valores das empresas para o ranking do leitor | `/v1/screener/figures` | BFF `/api/companies/figures`, sessão opcional; segue `companies.figures` e não aceita parâmetros. Um 200 é `private, max-age=600`: só o browser do leitor o guarda, dez minutos; recusas e falhas são `private, no-store`. Dentro de uma visita, `/companies` e as páginas de empresa partilham a mesma leitura (`lib/companies/shared-read.ts`). As escolhas do leitor nunca saem do browser |
| Ranking completo | `/v1/rankings` | BFF, sessão + `rankings.read` |
| Atlas semanal | `/v1/atlas`, `/v1/atlas/zones/{id}`, `/v1/atlas/companies/{ticker}` (`/weeks` e `/movement` só Pro) | SSR e BFF `/api/atlas*`, sessão opcional: sem sessão a projeção da regra 7 do backend; com sessão o mapa real da semana mais recente |
| Conta/research/artefactos/billing | `/v1/me`, `/v1/accounts/*`, `/v1/research/*`, `/v1/artifacts/*`, `/v1/billing/*` | `/api/platform/*` ou SSR, sessão obrigatória |
| Apagar a conta, ou uma tese, uma run ou um conjunto guardado do Model Lab | `/v1/removals`, `/v1/removals/{id}/undo` | SSR (lista, estado e `kinds`, o que se pode apagar agora) e `/api/platform/removals*`, com sessão; só o pedido da conta exige a conta pessoal e início de sessão recente (Clerk). Ao browser chegam tal e qual os sucessos, o pedido de novo início de sessão do Clerk, `account_closing`, as duas frases de conta bloqueada, as razões dos 409 conhecidas e o 403 `read_only_role`; qualquer outra recusa mantém o código e leva uma frase geral. O que aconteceu a um pedido sem resposta lê-se em `/v1/me`. 503 antes da tabela existir: a página da conta pede por email e o Model Lab não mostra a ação de apagar |
| Funcionalidades lançadas | `/v1/features` | SSR e BFF `/api/navigation`, sem sessão, um minuto em memória no servidor; ver `model-lab.md` |
| Watchlist | `/v1/watchlist` | BFF, GET/POST/DELETE, owner da sessão. O GET responde da última empresa adicionada para a primeira |
| AI e feedback | `/v1/ai-research/*` | BFF, sessão; geração também `research.ai` |
| Model Lab (alvo, ainda não servido) | `/v1/model-lab/*` | BFF `/api/model-lab/*`, sessão; equipa com `research.internal.run`. Ver `docs/api/model-lab.md` |

As rotas antigas dão 404, incluindo cron/CSV/direcionais/synthetic legado.
As páginas de sinais apresentam indisponibilidade sem fallback; watchlist continua.
Nenhuma chamada de browser recebe Access, chave IP ou credencial de serviço.

A pesquisa carrega `/api/tickers/index` e filtra o catálogo completo no browser;
as sugestões visíveis não são uma página a completar por novas chamadas enquanto
se escreve. O BFF devolve `private, no-store`, inclusive em `304` e erros, para
não saltar admissão/quotas através de cache pública. Memória e sessionStorage
continuam a reutilizar o catálogo na sessão. O BFF preserva recusas de aplicação
`401`, `403`, `429`, `503` e `Retry-After`; recusas do transporte Cloudflare Access
continuam a ser indisponibilidade da origem, sem lhes conferir identidade de
utilizador. O prazo total do BFF é 5 s; o carregamento no browser tem prazo de 6 s,
incluindo corpo e esperas de retry. A preparação/atualização do catálogo pertence
ao backend e não é desencadeada por um pedido de pesquisa.
