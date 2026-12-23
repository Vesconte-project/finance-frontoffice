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
        'Figures come from public bodies and other providers. Scores and rankings are our own calculations.',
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
                ['Prices, trading volume, market value and P/E (price divided by earnings)', 'Yahoo Finance'],
                ['Descriptions of companies and funds, sector and industry', 'Yahoo Finance'],
                ['Financial statements', 'Company filings with the U.S. Securities and Exchange Commission (SEC), from its public database, EDGAR. Yahoo Finance for any line of the accounts that we do not have from filings'],
                ['Company filings and their dates', 'SEC, EDGAR'],
                ['Dates of results and dividends, and results compared with estimates', 'Yahoo Finance'],
                ['Dividend amounts, share ownership, analyst estimates, ratings and price targets', 'Yahoo Finance'],
                ['Share splits, and some older dividends', 'Yahoo Finance and Financial Modeling Prep'],
                ['Inflation, shown beside revenue growth', 'U.S. Bureau of Labor Statistics for companies that report in US dollars. Eurostat for companies that report in euros'],
                ['Exchange rates', 'Federal Reserve rates, through the FRED service of the Federal Reserve Bank of St. Louis. Yahoo Finance for other currencies'],
                ['Dates of economic releases in the United States', 'FRED'],
                ['Groups of companies held by the same themed funds, on the Correlation page', 'Lists of holdings published by the fund managers, such as iShares, Global X and VanEck. Yahoo Finance where we could not read a list'],
              ],
            },
            { kind: 'text', text: 'Some sections name their source and date beside the figures. If this table and a section differ, follow the section.' },
          ],
        },
        {
          id: 'what-we-calculate',
          title: 'What we calculate',
          blocks: [
            { kind: 'text', text: 'Vesconte calculates the scores, rankings, technical readings, some financial ratios, links between share prices, growth after inflation, converted amounts and test results from these figures. None of the sources has reviewed or approved them. How the rankings work, and their limits, is in [Research disclosures](/legal/disclosures).' },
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
                'Some companies have too little data to be scored, so a ranking leaves them out.',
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
                'This product uses the FRED® API but is not endorsed or certified by the Federal Reserve Bank of St. Louis.',
                'Source: U.S. Bureau of Labor Statistics, checked on weekdays. BLS.gov cannot vouch for the data or analyses derived from these data after the data have been retrieved from BLS.gov.',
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
          'Os números vêm de organismos públicos e de outros fornecedores. As pontuações e as classificações são cálculos nossos.',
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
                  ['Preços, volume de negociação, valor em bolsa e P/E (preço a dividir pelo lucro)', 'Yahoo Finance'],
                  ['Descrições de empresas e fundos, setor e ramo de atividade', 'Yahoo Finance'],
                  ['Demonstrações financeiras (as contas das empresas)', 'Documentos que as empresas entregam à autoridade do mercado de capitais dos Estados Unidos, a Securities and Exchange Commission (SEC). Vêm da base de dados pública da SEC, a EDGAR. Yahoo Finance para as linhas das contas que não temos a partir desses documentos'],
                  ['Documentos entregues pelas empresas e respetivas datas', 'SEC, EDGAR'],
                  ['Datas de resultados e de dividendos, e resultados comparados com as estimativas', 'Yahoo Finance'],
                  ['Valor dos dividendos; quem detém as ações; estimativas, recomendações e preços-alvo dos analistas', 'Yahoo Finance'],
                  ['Desdobramentos de ações (splits) e alguns dividendos mais antigos', 'Yahoo Finance e Financial Modeling Prep'],
                  ['Inflação, mostrada ao lado do crescimento das receitas', 'U.S. Bureau of Labor Statistics, o serviço de estatísticas do trabalho dos Estados Unidos, para as empresas que apresentam contas em dólares americanos. Eurostat para as que apresentam contas em euros'],
                  ['Taxas de câmbio', 'Taxas da Reserva Federal dos Estados Unidos, através do serviço FRED do Federal Reserve Bank of St. Louis. Yahoo Finance para as outras moedas'],
                  ['Datas de publicação de dados económicos nos Estados Unidos', 'FRED'],
                  ['Grupos de empresas detidas pelos mesmos fundos temáticos, na página Correlation (correlação entre empresas)', 'Listas do que cada fundo detém, publicadas pelas gestoras, como a iShares, a Global X e a VanEck. Yahoo Finance quando não conseguimos ler uma lista'],
                ],
              },
              { kind: 'text', text: 'Algumas secções indicam a fonte e a data ao lado dos números. Se esta tabela e uma secção não coincidirem, vale o que está na secção.' },
            ],
          },
          {
            id: 'what-we-calculate',
            title: 'O que calculamos',
            blocks: [
              { kind: 'text', text: 'A partir destes números, a Vesconte calcula as pontuações, as classificações, as leituras técnicas, alguns rácios financeiros e as ligações entre preços de ações. Calcula também o crescimento depois da inflação, os valores convertidos para outra moeda e os resultados dos testes. Nenhuma das fontes reviu ou aprovou estes cálculos. A [Informação sobre a análise](/pt/legal/disclosures) explica como funcionam as classificações e que limites têm.' },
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
                  'Algumas empresas não têm dados suficientes para receberem uma pontuação, por isso ficam fora da classificação.',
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
                  'Este produto usa a API FRED®, mas não é apoiado nem certificado pelo Federal Reserve Bank of St. Louis. No original: «This product uses the FRED® API but is not endorsed or certified by the Federal Reserve Bank of St. Louis.»',
                  'Fonte: U.S. Bureau of Labor Statistics, consultado de segunda a sexta-feira. O BLS.gov não pode responder pelos dados, nem pelas análises feitas com eles, depois de os dados terem sido retirados do BLS.gov. No original: «BLS.gov cannot vouch for the data or analyses derived from these data after the data have been retrieved from BLS.gov.»',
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
