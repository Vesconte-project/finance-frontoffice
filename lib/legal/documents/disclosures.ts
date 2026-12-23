import type { LegalDocument } from '../types'

export const disclosures: LegalDocument = {
  slug: 'disclosures',
  title: 'Research disclosures',
  description: 'Who makes the rankings and scores, how they work, what they cannot tell you and which interests we have.',
  pt: {
    title: 'Informação sobre a análise',
    description: 'Quem faz as classificações e as pontuações, como funcionam, o que não te podem dizer e que interesses temos.',
  },
  versions: [
    {
      version: '1.0',
      status: 'draft',
      effectiveDate: null,
      summary: [
        'Rankings, scores and technical readings are general and the same for every reader. They are not personal advice.',
        'Fixed formulas produce them from published figures. Nobody picks or reorders the companies in a ranking by hand.',
        'Shares can lose value, including all of it. A high position says nothing certain about future returns.',
      ],
      sections: [
        {
          id: 'who-makes-this',
          title: 'Who makes this research',
          blocks: [
            { kind: 'text', text: '{operator} is responsible for the rankings, scores and technical readings, and for the formulas behind them. Contact details are in the [Legal notice](/legal/notice).' },
            { kind: 'text', text: 'Person responsible for this research: {author}.' },
            { kind: 'text', text: 'Vesconte is not a bank, a broker or an investment adviser, and is not authorised to give personal investment advice. It does not take orders, hold money or manage investments.' },
          ],
        },
        {
          id: 'what-this-is',
          title: 'What this research is',
          blocks: [
            { kind: 'text', text: 'These parts of the site show scores and an order that we made:' },
            {
              kind: 'list',
              items: [
                'the Long term, Income, Short term and This week rankings;',
                'a company’s positions, on the Rankings tab of its page;',
                'the research score, on the Overview tab;',
                'the scores beside each company in a watchlist;',
                'the score changes on the homepage.',
              ],
            },
            { kind: 'text', text: 'They are the same for every reader. They do not take into account your income, savings, goals, experience or the shares you hold. Before you decide, think about your own situation or speak to a professional who is authorised to advise you.' },
          ],
        },
        {
          id: 'rankings',
          title: 'Rankings',
          blocks: [
            {
              kind: 'table',
              caption: 'What each ranking looks at',
              head: ['Ranking', 'What raises a position', 'What it leaves out', 'Time frame'],
              rows: [
                ['Long term', 'Low debt and good profitability, a low price for its results compared with its sector, and growth in sales and profit', 'Recent price movement', 'Years'],
                ['Income', 'A higher dividend for the share price, up to a point; enough profit and cash to pay it; and a long record without cuts', 'Growth and price movement. Companies that pay no dividend are not listed', 'Years'],
                ['Short term', 'A price above its long average, a strong recent return for its ups and downs, and more trading than usual', 'The value and financial health of the company', 'Weeks'],
                ['This week', 'The criteria of one of the other three, inside one sector. The calendar chooses both', 'Other sectors, and companies after the first ten', 'That of the ranking it uses'],
              ],
            },
            { kind: 'text', text: 'We choose which companies to follow. It is a limited list, not the whole market. First place means the highest score among those that could be ranked on the date shown. When scores are equal, the company with the larger market value comes first.' },
            { kind: 'text', text: 'Scores run from 0 to 100 and compare companies with each other. A score or a position is not a price target, a forecast or an instruction to buy. A low position is not a call to sell. A high one says nothing certain about future returns.' },
            { kind: 'text', text: 'In the Income ranking, a very high dividend lowers the score, because it often comes from a falling share price.' },
            { kind: 'text', text: 'Nobody picks or reorders the companies in a ranking by hand. Funds are not ranked. We leave out companies with too little data and, from Income, those whose dividend figures are in doubt. We also leave out companies that we have paused or no longer follow, for example because our source stopped giving their prices.' },
            { kind: 'text', text: 'Each list shows at most 25 companies. Everyone can open This week and see a company’s own positions. The names in the other three lists are for Pro accounts, and Pro is not on sale today.' },
          ],
        },
        {
          id: 'research-score',
          title: 'Research score',
          blocks: [
            { kind: 'text', text: 'This score combines up to five parts: price compared with the sector, growth, financial health, dividend and recent price movement. The site calls them Value, Potential, Health, Income and Momentum. It is not one of the rankings. It shares three parts with Long term, but the two can differ.' },
            { kind: 'text', text: 'Its words go from Strong, the highest, through Solid, Mixed and Weak to Fragile. A letter from A to F gives the same score in another form. Both describe the figures we have today, not what the share will do. The parts look at different periods, so the score has no single time frame.' },
            { kind: 'text', text: 'Funds have no research score. A company that pays no dividend can get a low Income part, which lowers its score.' },
          ],
        },
        {
          id: 'technical-readings',
          title: 'Technical readings',
          blocks: [
            { kind: 'text', text: 'The Technicals section, on the Overview tab, shows figures about the price of a company or a fund. You choose daily, weekly or monthly prices. The figures use only past prices and trading volume, and know nothing about the company itself.' },
            {
              kind: 'table',
              caption: 'What the figures show',
              head: ['Figure', 'What it shows'],
              rows: [
                ['Averages', 'The average price over a number of days, weeks or months, and how far the last closing price is from it'],
                ['Volume-weighted and Hull', 'Averages that count some prices more than others: the first, those of the days, weeks or months with more trading; the second, the latest ones'],
                ['Middle of the range', 'Halfway between the highest and the lowest price of the last 26 days, weeks or months'],
                ['RSI, Stochastic, Stochastic RSI and ADX', 'How the price has moved lately, on a scale of 0 to 100'],
                ['Price change, MACD and CCI', 'Differences between prices, or between averages. They have no fixed scale'],
                ['History', 'The same figure on each day of the past year, each week of the past 5 years or each month of the past 10 years, or since the first price we have. Some daily figures need several weeks of earlier prices, so their history starts later in the year'],
                ['Usual range', 'Where a figure stood 8 times in 10 over that history. The tenth with the lowest values and the tenth with the highest are left out. Where the range is almost the whole scale, the section leaves it out'],
              ],
            },
            { kind: 'text', text: 'Each figure has its name and its period beside it. The section shows the date of the last price it uses. Months older than a year are built from weekly prices, so a monthly figure can differ slightly from one built from daily prices.' },
            { kind: 'text', text: 'This section gives no score and no verdict. None of its figures is an instruction to buy or sell. A high or a low figure says nothing certain about the next price. The usual range describes the past: it is not a limit, and a figure outside it is not a sign of what comes next.' },
          ],
        },
        {
          id: 'analyst-opinions',
          title: 'Opinions of other analysts',
          blocks: [
            { kind: 'text', text: 'The Valuation tab of a company can show a summary of ratings and price targets from analysts at other firms. It comes from the provider named in [Data sources](/legal/data-sources), and the page shows the day we collected it, not the day of each opinion.' },
            { kind: 'text', text: 'These are not our opinions, and we have not checked them. The summary does not name the firms, so we cannot point you to their own disclosures. The analysts may have interests that we cannot see. We calculate only the distance between the middle target and the share price.' },
          ],
        },
        {
          id: 'your-own-tests',
          title: 'Tests you run yourself',
          blocks: [
            { kind: 'text', text: 'The Model Lab is not open to every account yet. It applies rules you choose to past data. The results are hypothetical: no money was traded, and any trading costs are estimates. If you try many ideas, some will look good by luck. Past results do not tell you what will happen.' },
            { kind: 'text', text: 'The Valuation tab of a company can also work out a value per share. It uses the growth, future P/E (price divided by earnings), return and number of years that you enter. The result comes from your own numbers. It is not our estimate or a forecast.' },
          ],
        },
        {
          id: 'use-of-ai',
          title: 'Use of artificial intelligence',
          blocks: [
            { kind: 'text', text: 'The rankings, scores and technical readings come from fixed formulas, not from an AI system. We publish no research about a company written by AI. The site does not answer questions with AI today.' },
          ],
        },
        {
          id: 'fact-and-judgement',
          title: 'Fact and judgement',
          blocks: [
            { kind: 'text', text: 'Prices, dividends and reported accounts are facts taken from the [sources](/legal/data-sources), as far as those sources are right. Scores, positions and the words beside them are our judgement. We chose the criteria, how much each one counts and where each word begins. The technical readings are calculations from past prices and trading volume. We chose which ones to show, their periods and how the usual range is measured.' },
            { kind: 'text', text: 'We assume that reported accounts are correct, that companies in the same sector can be compared, and that our criteria matter for the time frame shown. If one of these is wrong for a company, its result can be wrong too.' },
            { kind: 'text', text: 'When part of a company’s data is missing, the parts we have decide the score. Two companies can therefore be scored on different evidence. When a sector has too few companies to compare, we judge the price on a fixed scale.' },
            { kind: 'text', text: 'We have not shown that the scores or the technical readings predict returns. This page explains what moves a result. It does not give the exact formulas.' },
          ],
        },
        {
          id: 'dates-and-updates',
          title: 'Dates and updates',
          blocks: [
            {
              kind: 'list',
              items: [
                'The ranking pages, the Rankings tab of a company and the watchlist show the date of the newest data behind the scores. The company accounts used can be months older.',
                'The research score and the homepage changes show no date of their own.',
                'The site does not show the time at which a result was completed or first published. It does not show earlier lists either.',
                'Rankings and scores are normally recalculated on weekday nights.',
                'The list for This week changes every Monday. A company can leave it during the week, for example if we pause it because of a problem with its data.',
                'The technical readings are calculated again each time you open the page, from the prices we have then. They show the date of the last one.',
              ],
            },
          ],
        },
        {
          id: 'interests',
          title: 'Our interests',
          blocks: [
            { kind: 'text', text: 'Vesconte receives no payment from the companies ranked, so none of them pays for its position.' },
            { kind: 'text', text: 'We own shares in at least one of the companies ranked. The rankings and scores come from formulas, and nobody moves a company up or down by hand.' },
          ],
        },
        {
          id: 'risk',
          title: 'Risk',
          blocks: [
            { kind: 'text', text: 'Investing can lose you money, including everything you put in. Prices change with news, interest rates, exchange rates and many things that no formula here measures. Never invest money that you cannot afford to lose.' },
          ],
        },
        {
          id: 'corrections',
          title: 'Corrections',
          blocks: [
            { kind: 'text', text: 'If you find an error, write to [{email}](mailto:{email}) with the address of the page. We check it and correct what is wrong.' },
          ],
        },
      ],
      pt: {
        summary: [
          'As classificações, as pontuações e as leituras técnicas são gerais e iguais para todos os leitores. Não são aconselhamento personalizado.',
          'Resultam de fórmulas fixas, aplicadas a números publicados. Ninguém escolhe nem reordena à mão as empresas de uma classificação.',
          'As ações podem perder valor, ou mesmo todo o valor. Um lugar alto não diz nada de certo sobre a rentabilidade futura.',
        ],
        sections: [
          {
            id: 'who-makes-this',
            title: 'Quem faz esta análise',
            blocks: [
              { kind: 'text', text: '{operator} é responsável pelas classificações, pelas pontuações, pelas leituras técnicas e pelas fórmulas em que assentam. Os contactos estão na [Informação legal](/pt/legal/notice).' },
              { kind: 'text', text: 'Pessoa responsável por esta análise: {author}.' },
              { kind: 'text', text: 'A Vesconte não é um banco, uma corretora nem um consultor para investimento, e não está autorizada a dar aconselhamento personalizado sobre investimentos. Não recebe ordens de compra ou venda, não guarda dinheiro e não gere investimentos.' },
            ],
          },
          {
            id: 'what-this-is',
            title: 'O que é esta análise',
            blocks: [
              { kind: 'text', text: 'Estas partes do site mostram pontuações e uma ordem feitas por nós:' },
              {
                kind: 'list',
                items: [
                  'as classificações Long term (longo prazo), Income (rendimento), Short term (curto prazo) e This week (esta semana);',
                  'os lugares que uma empresa ocupa, no separador Rankings (classificações) da sua página;',
                  'a pontuação da empresa (Research score), no separador Overview (resumo);',
                  'as pontuações ao lado de cada empresa numa Watchlist (a lista de empresas que segues);',
                  'as mudanças de pontuação na página inicial.',
                ],
              },
              { kind: 'text', text: 'São iguais para todos os leitores. Não têm em conta os teus rendimentos, poupanças, objetivos ou experiência, nem as ações que tens. Antes de decidires, pensa na tua situação ou fala com um profissional autorizado a aconselhar-te.' },
            ],
          },
          {
            id: 'rankings',
            title: 'Classificações',
            blocks: [
              {
                kind: 'table',
                caption: 'O que cada classificação avalia',
                head: ['Classificação', 'O que faz subir de lugar', 'O que deixa de fora', 'Prazo'],
                rows: [
                  ['Long term', 'Pouca dívida e boa rentabilidade, um preço baixo face aos resultados, em comparação com o setor, e crescimento das vendas e do lucro', 'O movimento recente do preço', 'Anos'],
                  ['Income', 'Um dividendo mais alto face ao preço da ação, até certo ponto; lucro e dinheiro que cheguem para o pagar; e um historial longo sem cortes', 'O crescimento e o movimento do preço. As empresas que não pagam dividendo não aparecem', 'Anos'],
                  ['Short term', 'Um preço acima da sua média longa, um ganho recente forte face às oscilações do preço e mais negociação do que o habitual', 'O valor e a saúde financeira da empresa', 'Semanas'],
                  ['This week', 'Os critérios de uma das outras três, dentro de um só setor. É o calendário que escolhe a classificação e o setor', 'Os outros setores e as empresas a seguir às dez primeiras', 'O da classificação que usa'],
                ],
              },
              { kind: 'text', text: 'Somos nós que escolhemos as empresas que acompanhamos. É uma lista limitada, não o mercado inteiro. O primeiro lugar é da empresa com a pontuação mais alta entre as que foi possível classificar na data indicada. Em caso de empate, fica à frente a que tiver maior valor em bolsa.' },
              { kind: 'text', text: 'As pontuações vão de 0 a 100 e comparam as empresas entre si. Uma pontuação ou um lugar não é um preço-alvo, uma previsão nem uma instrução para comprar. Um lugar baixo não quer dizer que devas vender. Um lugar alto não diz nada de certo sobre a rentabilidade futura.' },
              { kind: 'text', text: 'Na classificação Income, um dividendo muito alto faz descer a pontuação, porque muitas vezes resulta de uma queda do preço da ação.' },
              { kind: 'text', text: 'Ninguém escolhe nem reordena à mão as empresas de uma classificação. Os fundos não são classificados. Deixamos de fora as empresas com dados insuficientes e, na Income, aquelas cujos dados sobre dividendos levantam dúvidas. Ficam também de fora as empresas que pusemos em pausa ou deixámos de acompanhar, por exemplo porque a nossa fonte deixou de dar os preços.' },
              { kind: 'text', text: 'Cada lista mostra, no máximo, 25 empresas. Todos podem abrir a This week e ver os lugares de cada empresa. Os nomes nas outras três listas são para contas Pro, e o Pro não está à venda hoje.' },
            ],
          },
          {
            id: 'research-score',
            title: 'Pontuação da empresa (Research score)',
            blocks: [
              { kind: 'text', text: 'Esta pontuação junta até cinco partes: preço comparado com o setor, crescimento, saúde financeira, dividendo e movimento recente do preço. No site chamam-se, por esta ordem, Value, Potential, Health, Income e Momentum. Não é uma das classificações. Partilha três partes com a Long term, mas as duas podem não coincidir.' },
              { kind: 'text', text: 'As palavras que a acompanham são, da mais alta para a mais baixa, Strong (forte), Solid (sólida), Mixed (mista), Weak (fraca) e Fragile (frágil). Uma letra de A a F indica a mesma pontuação de outra forma. Ambas descrevem os números que temos hoje, não o que a ação vai fazer. As partes olham para períodos diferentes, por isso a pontuação não tem um prazo único.' },
              { kind: 'text', text: 'Os fundos não têm esta pontuação. Uma empresa que não paga dividendo pode ter uma parte Income baixa, o que faz descer a pontuação.' },
            ],
          },
          {
            id: 'technical-readings',
            title: 'Leituras técnicas',
            blocks: [
              { kind: 'text', text: 'A secção Technicals (leituras técnicas), no separador Overview (resumo), mostra números sobre o preço de uma empresa ou de um fundo. És tu que escolhes entre preços diários, semanais ou mensais. Os números usam apenas preços passados e volume de negociação, e nada sabem sobre a própria empresa.' },
              {
                kind: 'table',
                caption: 'O que mostram os números',
                head: ['Número', 'O que mostra'],
                rows: [
                  ['Médias', 'O preço médio de um certo número de dias, semanas ou meses, e a distância entre essa média e o último preço de fecho'],
                  ['Volume-weighted (média ponderada pelo volume) e Hull', 'Médias em que uns preços contam mais do que outros: na primeira, os dos dias, semanas ou meses com mais negociação; na segunda, os mais recentes'],
                  ['Meio do intervalo (Middle of the range)', 'O ponto a meio entre o preço mais alto e o mais baixo dos últimos 26 dias, semanas ou meses'],
                  ['RSI, Stochastic, Stochastic RSI e ADX', 'Como o preço se tem movido nos últimos tempos, numa escala de 0 a 100'],
                  ['Variação do preço (Price change), MACD e CCI', 'Diferenças entre preços, ou entre médias. Não têm uma escala fixa'],
                  ['Histórico', 'O mesmo número em cada dia do último ano, em cada semana dos últimos 5 anos ou em cada mês dos últimos 10 anos, ou desde o primeiro preço que temos. Alguns números diários precisam de várias semanas de preços anteriores, por isso o seu histórico começa mais tarde no ano'],
                  ['Intervalo habitual (Usual range)', 'Onde um número esteve 8 vezes em cada 10 ao longo desse histórico. Ficam de fora o décimo com os valores mais baixos e o décimo com os mais altos. Quando o intervalo ocupa quase toda a escala, a secção não o mostra'],
                ],
              },
              { kind: 'text', text: 'Cada número tem ao lado o seu nome e o seu período. A secção mostra a data do último preço que usa. Os meses com mais de um ano são feitos a partir de preços semanais, por isso um número mensal pode diferir ligeiramente de um feito a partir de preços diários.' },
              { kind: 'text', text: 'Esta secção não dá uma pontuação nem um veredicto. Nenhum dos seus números é uma instrução para comprar ou vender. Um número alto ou baixo não diz nada de certo sobre o preço seguinte. O intervalo habitual descreve o passado: não é um limite, e um número fora dele não é sinal do que vem a seguir.' },
            ],
          },
          {
            id: 'analyst-opinions',
            title: 'Opiniões de outros analistas',
            blocks: [
              { kind: 'text', text: 'O separador Valuation (avaliação) de uma empresa pode mostrar um resumo das recomendações e dos preços-alvo de analistas de outras entidades. O resumo vem do fornecedor indicado em [Fontes de dados](/pt/legal/data-sources), e a página mostra o dia em que o recolhemos, não o dia de cada opinião.' },
              { kind: 'text', text: 'Não são opiniões nossas e não as verificámos. O resumo não diz que entidades são, por isso não te podemos indicar onde declaram os seus próprios interesses. Os analistas podem ter interesses que não conseguimos ver. Só calculamos a distância entre o preço-alvo do meio (a mediana) e o preço da ação.' },
            ],
          },
          {
            id: 'your-own-tests',
            title: 'Testes feitos por ti',
            blocks: [
              { kind: 'text', text: 'O Model Lab, a área de testes do site, ainda não está aberto a todas as contas. Aplica a dados passados as regras que escolheres. Os resultados são hipotéticos: não houve dinheiro investido, e os custos de negociação, quando aparecem, são estimativas. Se experimentares muitas ideias, algumas vão parecer boas por sorte. Os resultados passados não te dizem o que vai acontecer.' },
              { kind: 'text', text: 'O separador Valuation (avaliação) de uma empresa também pode calcular um valor por ação. Usa o crescimento, o P/E futuro (preço a dividir pelo lucro), a rentabilidade e o número de anos que indicares. O resultado vem dos teus próprios números. Não é uma estimativa nossa nem uma previsão.' },
            ],
          },
          {
            id: 'use-of-ai',
            title: 'Uso de inteligência artificial',
            blocks: [
              { kind: 'text', text: 'As classificações, as pontuações e as leituras técnicas vêm de fórmulas fixas, não de um sistema de inteligência artificial (IA). Não publicamos análises de empresas escritas por IA. Hoje, o site não responde a perguntas com IA.' },
            ],
          },
          {
            id: 'fact-and-judgement',
            title: 'Factos e opinião',
            blocks: [
              { kind: 'text', text: 'Os preços, os dividendos e as contas publicadas são factos retirados das [fontes](/pt/legal/data-sources), na medida em que essas fontes estejam certas. As pontuações, os lugares e as palavras que os acompanham são opinião nossa. Fomos nós que escolhemos os critérios, o peso de cada um e o ponto em que cada palavra começa. As leituras técnicas são cálculos feitos com preços e volumes de negociação passados. Fomos nós que escolhemos quais mostrar, os seus períodos e a forma de medir o intervalo habitual.' },
              { kind: 'text', text: 'Partimos de três pressupostos: as contas publicadas estão corretas, as empresas do mesmo setor podem ser comparadas e os nossos critérios contam para o prazo indicado. Se um deles falhar numa empresa, o resultado dessa empresa também pode estar errado.' },
              { kind: 'text', text: 'Quando faltam alguns dados de uma empresa, a pontuação resulta das partes que temos. Por isso, duas empresas podem ser pontuadas com base em dados diferentes. Quando um setor tem demasiado poucas empresas para comparar, avaliamos o preço numa escala fixa.' },
              { kind: 'text', text: 'Não demonstrámos que as pontuações ou as leituras técnicas consigam prever a rentabilidade. Esta página explica o que faz mudar um resultado. Não apresenta as fórmulas exatas.' },
            ],
          },
          {
            id: 'dates-and-updates',
            title: 'Datas e atualizações',
            blocks: [
              {
                kind: 'list',
                items: [
                  'As páginas das classificações, o separador Rankings de uma empresa e a Watchlist mostram a data dos dados mais recentes em que as pontuações se baseiam. As contas das empresas usadas podem ser meses mais antigas.',
                  'A pontuação da empresa e as mudanças de pontuação na página inicial não mostram uma data própria.',
                  'O site não mostra a hora em que um resultado ficou pronto nem a hora em que foi publicado pela primeira vez. Também não mostra listas anteriores.',
                  'Em regra, as classificações e as pontuações são recalculadas nas noites de segunda a sexta-feira.',
                  'A lista This week muda todas as segundas-feiras. Uma empresa pode sair dela durante a semana, por exemplo se a pusermos em pausa por um problema nos seus dados.',
                  'As leituras técnicas são calculadas de novo sempre que abres a página, com os preços que temos nesse momento. Mostram a data do último preço.',
                ],
              },
            ],
          },
          {
            id: 'interests',
            title: 'Os nossos interesses',
            blocks: [
              { kind: 'text', text: 'A Vesconte não recebe pagamentos das empresas classificadas, por isso nenhuma paga pelo lugar que ocupa.' },
              { kind: 'text', text: 'Temos ações de pelo menos uma das empresas classificadas. As classificações e as pontuações resultam de fórmulas, e ninguém faz subir ou descer uma empresa à mão.' },
            ],
          },
          {
            id: 'risk',
            title: 'Risco',
            blocks: [
              { kind: 'text', text: 'Ao investir, podes perder dinheiro, incluindo tudo o que investiste. Os preços mudam com as notícias, as taxas de juro, as taxas de câmbio e muitas coisas que nenhuma fórmula deste site mede. Nunca invistas dinheiro que não possas perder.' },
            ],
          },
          {
            id: 'corrections',
            title: 'Correções',
            blocks: [
              { kind: 'text', text: 'Se encontrares um erro, escreve para [{email}](mailto:{email}) e indica o endereço da página. Verificamos e corrigimos o que estiver errado.' },
            ],
          },
        ],
      },
    },
  ],
}
