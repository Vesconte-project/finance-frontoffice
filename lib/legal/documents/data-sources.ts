import type { LegalDocument } from '../types'

export const dataSources: LegalDocument = {
  slug: 'data-sources',
  title: 'Data sources',
  description: 'Where the figures on Vesconte come from, what we calculate and what can go wrong.',
  pt: {
    title: 'Fontes de dados',
    description: 'De onde vêm os números da Vesconte, o que calculamos e o que pode falhar.',
  },
  versions: [
    {
      version: '1.0',
      status: 'draft',
      effectiveDate: null,
      summary: [
        'Figures come from public bodies and other providers. From them, we calculate others.',
        'Some pages have no figures yet, and some charts on the home page use made-up numbers.',
        'Data can be late, incomplete or wrong. Check the original source before you act on it.',
        'The data comes from others. This site gives you no right to republish or sell it.',
      ],
      sections: [
        {
          id: 'where-data-comes-from',
          title: 'Where data comes from',
          blocks: [
            {
              kind: 'table',
              caption: 'Sources by type of figure',
              head: ['What you see', 'Source'],
              rows: [
                ['Prices, trading volume (how many shares changed hands), market value and P/E (price divided by profit per share)', 'Yahoo Finance'],
                ['Descriptions of companies and funds, sector and industry', 'Yahoo Finance'],
                ['Financial statements', 'Company filings with the U.S. Securities and Exchange Commission (SEC), from its public database, EDGAR. Yahoo Finance for any line of the accounts that we do not have from filings'],
                ['Company filings and their dates', 'SEC, EDGAR'],
                ['The figures on the Companies page, in the Figures block of a company’s page and in the watchlist', 'Company filings with the SEC and Yahoo Finance. The company’s page names the source of each figure'],
                ['Dates of results and dividends, and results compared with estimates', 'Yahoo Finance'],
                ['Dividend amounts, what a fund has paid its investors, share ownership, and analysts’ estimates of results', 'Yahoo Finance'],
                ['Share splits (each share becomes several), and some older dividends', 'Yahoo Finance and Financial Modeling Prep'],
                ['What a fund holds, and in which countries', 'The lists of holdings that funds file with the SEC (form N-PORT)'],
                ['The size of a fund', 'The lists of holdings that funds file with the SEC (form N-PORT), or Yahoo Finance. The site names the source of each figure'],
                ['What a fund costs a year', 'The prospectuses that funds file with the SEC. A prospectus is the document that presents a fund to investors'],
                ['Inflation, on its own pages and beside revenue growth', 'U.S. Bureau of Labor Statistics for the United States and for companies that report in US dollars. Eurostat for the euro area and for companies that report in euros'],
                ['Exchange rates', 'Federal Reserve rates, through the FRED service of the Federal Reserve Bank of St. Louis. Yahoo Finance for other currencies'],
                ['Dates of economic releases in the United States, on the Calendar page', 'FRED'],
                ['Groups of companies held by the same themed funds (funds that invest in a single theme), on the Correlation page', 'Lists of holdings published by the fund managers: AdvisorShares, ARK, First Trust, Global X, iShares, Roundhill, State Street and VanEck'],
              ],
            },
            { kind: 'text', text: 'On the site’s pages, some figures have their source and date beside them. If these differ from this table, go by what is beside the figures.' },
          ],
        },
        {
          id: 'no-figures-yet',
          title: 'Pages without figures yet',
          blocks: [
            { kind: 'text', text: 'Some pages have no figures yet. They have the mark “Being built” at the top and only say what they will show. Today, these are the pages about:' },
            {
              kind: 'list',
              items: [
                'countries, currencies and central banks;',
                'commodities, such as oil and gold, and cryptocurrencies;',
                'stock market indices, which measure many shares together;',
                'government bonds and company bonds (loans to governments and to companies).',
              ],
            },
            { kind: 'text', text: 'On the pages of companies, the same mark is on the parts that are still missing.' },
            { kind: 'text', text: 'The home page has charts with made-up numbers, to show what the site does. Do not use them to decide anything.' },
          ],
        },
        {
          id: 'what-we-calculate',
          title: 'What we calculate',
          blocks: [
            { kind: 'text', text: 'From the data of these sources, Vesconte calculates:' },
            {
              kind: 'list',
              items: [
                'some figures of companies, such as growth in sales and the part of sales that is profit;',
                'the place of a company in each figure, and the order that your own choices make;',
                'the technical readings and their usual range;',
                'the links between share prices, and the regions of the Correlation map;',
                'for funds: the return (how much was gained or lost), the weight of each sector and country, what two funds have in common and how closely they moved together;',
                'inflation rates (from the published price indexes), growth after inflation, and amounts converted to another currency.',
              ],
            },
            { kind: 'text', text: 'None of the sources has reviewed or approved these calculations. How the order and the technical readings are worked out, and their limits, is in [About the figures](/legal/disclosures).' },
          ],
        },
        {
          id: 'limits',
          title: 'Limits of the data',
          blocks: [
            {
              kind: 'list',
              items: [
                'Prices are not live. We collect them at set times on weekdays, so they can be hours or days old. Some pages do not show the date of the price.',
                'A source can publish a wrong figure, correct it later or stop publishing it.',
                'Companies use different accounting rules and year ends, so comparisons are never exact.',
                'A company can lack one of the figures on the Companies page, for example because it made a loss or its accounts are too old. The page says so and, when it can, gives the reason. In the order you build, that company has no place and comes after the others.',
                'When a page compares a company with the others, it means the companies we follow that have the same figure, not the whole market.',
                'Not every fund files its list of holdings with the SEC. The lists come out once a quarter, up to about two months after it ends, so the fund may already hold something else. The page shows the date of the list.',
              ],
            },
          ],
        },
        {
          id: 'your-use',
          title: 'Your use of the data',
          blocks: [
            { kind: 'text', text: 'You may read the data here for your own research, and use any file you export for the same purpose. Unless the law or the [Terms](/legal/terms) allow it, you may not republish the data, sell it, build a database from it or collect it with automated tools.' },
          ],
        },
        {
          id: 'notices',
          title: 'Notices from sources',
          blocks: [
            {
              kind: 'list',
              items: [
                'Source: U.S. Securities and Exchange Commission, EDGAR.',
                'This product uses the FRED® API but is not endorsed or certified by the Federal Reserve Bank of St. Louis. That API, the connection that sends us the data, has its own [terms of use](https://fred.stlouisfed.org/docs/api/terms_of_use.html).',
                'Source: U.S. Bureau of Labor Statistics, checked on weekdays. Rates calculated by Vesconte. BLS.gov cannot vouch for the data or analyses derived from these data after the data have been retrieved from BLS.gov.',
                'Source: Eurostat, prc_hicp_minr, doi:10.2908/PRC_HICP_MINR, checked on weekdays. Calculations by Vesconte. Eurostat is not responsible for them.',
              ],
            },
            { kind: 'text', text: 'Company, index, fund and exchange names can be trademarks of their owners. We use them only to identify what is shown. Vesconte is not affiliated with, sponsored by or endorsed by them or by our data sources.' },
          ],
        },
        {
          id: 'errors-and-rights',
          title: 'Errors and rights',
          blocks: [
            { kind: 'text', text: 'If a figure looks wrong, write to [{email}](mailto:{email}) with the address of the page and, if you have it, the correct source.' },
            { kind: 'text', text: 'If you hold rights in something shown here, write to the same address and say what it is and why it is yours. We will look into it and may remove the content.' },
          ],
        },
      ],
      pt: {
        summary: [
          'Os números vêm de organismos públicos e de outros fornecedores. A partir deles, calculamos outros.',
          'Algumas páginas ainda não têm números, e alguns gráficos da página inicial usam números inventados.',
          'Os dados podem chegar tarde, estar incompletos ou estar errados. Confirma na fonte original antes de agires com base neles.',
          'Os dados vêm de outras entidades. Este site não te dá o direito de os republicar nem de os vender.',
        ],
        sections: [
          {
            id: 'where-data-comes-from',
            title: 'De onde vêm os dados',
            blocks: [
              {
                kind: 'table',
                caption: 'Fontes por tipo de dados',
                head: ['O que vês', 'Fonte'],
                rows: [
                  ['Preços, volume de negociação (quantas ações mudaram de mãos), valor em bolsa e P/E (preço a dividir pelo lucro por ação)', 'Yahoo Finance'],
                  ['Descrições de empresas e fundos, setor e ramo de atividade', 'Yahoo Finance'],
                  ['Demonstrações financeiras (as contas das empresas)', 'Documentos que as empresas entregam à autoridade do mercado de capitais dos Estados Unidos, a Securities and Exchange Commission (SEC). Vêm da base de dados pública da SEC, a EDGAR. Yahoo Finance para as linhas das contas que não temos a partir desses documentos'],
                  ['Documentos entregues pelas empresas e respetivas datas', 'SEC, EDGAR'],
                  ['Os números da página Companies (empresas), do bloco Figures (números) na página de uma empresa e da Watchlist (a lista de empresas que segues)', 'Documentos que as empresas entregam à SEC e Yahoo Finance. A página da empresa indica a fonte de cada número'],
                  ['Datas de resultados e de dividendos, e resultados comparados com as estimativas', 'Yahoo Finance'],
                  ['Valor dos dividendos; o que um fundo pagou aos investidores; quem detém as ações; estimativas de resultados feitas por analistas', 'Yahoo Finance'],
                  ['Desdobramentos de ações (cada ação passa a ser várias; em inglês, «splits») e alguns dividendos mais antigos', 'Yahoo Finance e Financial Modeling Prep'],
                  ['O que um fundo detém, e em que países', 'Listas do que cada fundo detém, que os fundos entregam à SEC (formulário N-PORT)'],
                  ['O tamanho de um fundo', 'Listas do que cada fundo detém, que os fundos entregam à SEC (formulário N-PORT), ou Yahoo Finance. O site indica a fonte de cada número'],
                  ['Quanto custa um fundo por ano', 'Prospetos que os fundos entregam à SEC. Um prospeto é o documento que apresenta um fundo aos investidores'],
                  ['Inflação, em páginas próprias e ao lado do crescimento das receitas', 'U.S. Bureau of Labor Statistics, o serviço de estatísticas do trabalho dos Estados Unidos, para os Estados Unidos e para as empresas que apresentam contas em dólares americanos. Eurostat para a zona euro e para as empresas que apresentam contas em euros'],
                  ['Taxas de câmbio', 'Taxas da Reserva Federal dos Estados Unidos, através do serviço FRED do Federal Reserve Bank of St. Louis. Yahoo Finance para as outras moedas'],
                  ['Datas de publicação de dados económicos nos Estados Unidos, na página Calendar (calendário)', 'FRED'],
                  ['Grupos de empresas detidas pelos mesmos fundos temáticos (fundos que investem num só tema), na página Correlation (correlação entre empresas)', 'Listas do que cada fundo detém, publicadas pelas gestoras: AdvisorShares, ARK, First Trust, Global X, iShares, Roundhill, State Street e VanEck'],
                ],
              },
              { kind: 'text', text: 'Nas páginas do site, alguns números têm a fonte e a data ao lado. Se não coincidirem com esta tabela, vale o que está ao lado dos números.' },
            ],
          },
          {
            id: 'no-figures-yet',
            title: 'Páginas ainda sem números',
            blocks: [
              { kind: 'text', text: 'Algumas páginas ainda não têm números. Têm a marca «Being built» (em construção) no topo e dizem só o que vão mostrar. Hoje, são as páginas sobre:' },
              {
                kind: 'list',
                items: [
                  'países, moedas e bancos centrais;',
                  'matérias-primas, como o petróleo e o ouro, e criptomoedas;',
                  'índices de bolsa, que medem muitas ações em conjunto;',
                  'dívida pública e obrigações de empresas (empréstimos a Estados e a empresas).',
                ],
              },
              { kind: 'text', text: 'Nas páginas de empresas, a mesma marca aparece nas partes que ainda faltam.' },
              { kind: 'text', text: 'A página inicial tem gráficos com números inventados, para mostrar o que o site faz. Não os uses para decidir nada.' },
            ],
          },
          {
            id: 'what-we-calculate',
            title: 'O que calculamos',
            blocks: [
              { kind: 'text', text: 'A partir dos dados destas fontes, a Vesconte calcula:' },
              {
                kind: 'list',
                items: [
                  'alguns números das empresas, como o crescimento das vendas e a parte das vendas que é lucro;',
                  'o lugar de uma empresa em cada número, e a ordem que resulta das tuas escolhas;',
                  'as leituras técnicas e o seu intervalo habitual;',
                  'as ligações entre preços de ações e as regiões do mapa da página Correlation;',
                  'nos fundos: a rentabilidade (quanto se ganhou ou perdeu), o peso de cada setor e país, o que dois fundos têm em comum e até que ponto se moveram em conjunto;',
                  'as taxas de inflação (a partir dos índices de preços publicados), o crescimento depois da inflação e os valores convertidos para outra moeda.',
                ],
              },
              { kind: 'text', text: 'Nenhuma das fontes reviu ou aprovou estes cálculos. A página [Sobre os números](/pt/legal/disclosures) explica como são calculadas a ordem e as leituras técnicas, e que limites têm.' },
            ],
          },
          {
            id: 'limits',
            title: 'Limites dos dados',
            blocks: [
              {
                kind: 'list',
                items: [
                  'Os preços não são em tempo real. Recolhemo-los a horas fixas, de segunda a sexta-feira, por isso podem ter horas ou dias de atraso. Algumas páginas não mostram a data do preço.',
                  'Uma fonte pode publicar um número errado, corrigi-lo mais tarde ou deixar de o publicar.',
                  'As empresas usam regras contabilísticas diferentes e fecham o ano em datas diferentes, por isso as comparações nunca são exatas.',
                  'Pode faltar a uma empresa um dos números da página Companies, por exemplo porque teve prejuízo ou porque as contas são demasiado antigas. A página avisa e, quando pode, diz o motivo. Na ordem que crias, essa empresa não tem lugar e aparece depois das outras.',
                  'Quando uma página compara uma empresa com as outras, fala das empresas que acompanhamos e que têm esse mesmo número, e não do mercado inteiro.',
                  'Nem todos os fundos entregam à SEC a lista do que detêm. As listas saem uma vez por trimestre, até cerca de dois meses depois do fim do trimestre, por isso o fundo já pode deter outras coisas. A página mostra a data da lista.',
                ],
              },
            ],
          },
          {
            id: 'your-use',
            title: 'O que podes fazer com os dados',
            blocks: [
              { kind: 'text', text: 'Podes ler aqui os dados para a tua própria análise e usar para o mesmo fim qualquer ficheiro que exportes. A não ser que a lei ou os [Termos](/pt/legal/terms) o permitam, não podes republicar os dados, vendê-los, criar uma base de dados a partir deles nem recolhê-los com ferramentas automáticas.' },
            ],
          },
          {
            id: 'notices',
            title: 'Avisos das fontes',
            blocks: [
              {
                kind: 'list',
                items: [
                  'Fonte: U.S. Securities and Exchange Commission, EDGAR.',
                  'Este produto usa a API FRED®, mas não é apoiado nem certificado pelo Federal Reserve Bank of St. Louis. No original: «This product uses the FRED® API but is not endorsed or certified by the Federal Reserve Bank of St. Louis.» Essa API, a ligação que nos envia os dados, tem [termos de utilização](https://fred.stlouisfed.org/docs/api/terms_of_use.html) próprios.',
                  'Fonte: U.S. Bureau of Labor Statistics, consultado de segunda a sexta-feira. Taxas calculadas pela Vesconte. O BLS.gov não pode responder pelos dados, nem pelas análises feitas com eles, depois de os dados terem sido obtidos no BLS.gov. No original: «BLS.gov cannot vouch for the data or analyses derived from these data after the data have been retrieved from BLS.gov.»',
                  'Fonte: Eurostat, prc_hicp_minr, doi:10.2908/PRC_HICP_MINR, consultado de segunda a sexta-feira. Cálculos da Vesconte. O Eurostat não é responsável por eles.',
                ],
              },
              { kind: 'text', text: 'Os nomes de empresas, índices, fundos e bolsas podem ser marcas dos seus titulares. Usamo-los apenas para identificar o que mostramos. A Vesconte não está associada a esses titulares nem às nossas fontes de dados, e não tem o patrocínio nem o apoio de nenhum deles.' },
            ],
          },
          {
            id: 'errors-and-rights',
            title: 'Erros e direitos',
            blocks: [
              { kind: 'text', text: 'Se um número te parecer errado, escreve para [{email}](mailto:{email}) com o endereço da página e, se a tiveres, a fonte correta.' },
              { kind: 'text', text: 'Se tiveres direitos sobre algo que mostramos aqui, escreve para o mesmo endereço e diz o que é e porque é teu. Vamos analisar o caso e podemos retirar o conteúdo.' },
            ],
          },
        ],
      },
    },
  ],
}
