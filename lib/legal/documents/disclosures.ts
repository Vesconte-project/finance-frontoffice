import type { LegalDocument } from '../types'

export const disclosures: LegalDocument = {
  slug: 'disclosures',
  title: 'About the figures',
  description: 'What the figures on this site are, who decides the order of the companies, what is our judgement and which interests we have.',
  pt: {
    title: 'Sobre os números',
    description: 'O que são os números deste site, quem decide a ordem das empresas, o que depende de escolhas nossas e que interesses temos.',
  },
  versions: [
    {
      version: '1.0',
      status: 'draft',
      effectiveDate: null,
      summary: [
        'We show figures about companies. We give no score, no ranking and no recommendation of our own.',
        'On the Companies page, you choose what counts and how much. The order is yours.',
        'We own shares in at least one of the companies shown on this site.',
        'Shares can lose value, including all of it.',
      ],
      sections: [
        {
          id: 'who-is-responsible',
          title: 'Who is responsible',
          blocks: [
            { kind: 'text', text: '{operator} is responsible for Vesconte and for the choices described on this page. Contact details are in the [Legal notice](/legal/notice).' },
            { kind: 'text', text: 'Vesconte is not a bank, a broker or an investment adviser, and is not authorised to give personal investment advice. It does not take orders, hold money or manage investments.' },
          ],
        },
        {
          id: 'what-the-figures-are',
          title: 'What the figures are',
          blocks: [
            { kind: 'text', text: 'The site shows figures about companies, such as prices, sales, profit and dividends (money paid to shareholders). It also shows figures about funds, which are baskets of many investments. Most figures describe the past: what was reported or how a price moved. None of them is an instruction to buy, sell or hold.' },
            { kind: 'text', text: 'We prepare the figures in the same way for every reader. They do not take into account your income, savings, goals, experience or the shares you hold. Before you decide, think about your own situation or speak to a professional who is authorised to advise you.' },
            { kind: 'text', text: 'Some pages, such as those of countries, commodities and currencies, are marked “Being built” at the top. They have no figures yet and only say what they will show. Some charts on the home page are examples, with made-up numbers.' },
          ],
        },
        {
          id: 'your-order',
          title: 'The order of the companies is yours',
          blocks: [
            { kind: 'text', text: 'The Companies page, titled “Build your ranking”, lists the companies we follow. It is a limited list, not the whole market, and it has no funds. It starts A to Z, with nothing chosen.' },
            { kind: 'text', text: 'You choose up to five figures. For each one, you say whether high or low values come first. With two or more, you also say how much each one counts. We suggest no figure and no weight, and the page never says whether high or low is better.' },
            { kind: 'text', text: 'Your choices make the order like this:' },
            {
              kind: 'list',
              items: [
                'For each figure, a company gets a number from 0 to 100. It is the share of the other companies that are behind it, in the direction you chose. Only companies for which we have that figure count. A company ahead of 480 of the 600 others gets 80. If others have exactly the same figure, half of them count as behind.',
                'These numbers are averaged, each with the weight you gave it. The highest average comes first. Equal averages share a position.',
                'A company that lacks one of your figures gets no position. It is listed after the others. When it can, the page gives the reason, for example a loss or accounts that are too old. We do not estimate what is missing.',
              ],
            },
            { kind: 'text', text: 'First place means only that a company comes first on the figures you chose. It is not a forecast or a reason to buy, and a low position is not a reason to sell. Another choice gives another order.' },
            { kind: 'text', text: 'The watchlist can show the same figures for the companies you save. It also starts A to Z, and you can put it in the order you made, which the site calls “Your ranking”. Your companies then come in the same sequence as on the Companies page.' },
          ],
        },
        {
          id: 'place-in-each-figure',
          title: 'A company’s place in each figure',
          blocks: [
            { kind: 'text', text: 'On the Overview tab of a company, the “Figures” block shows each figure with its calculation, its period and its source. It also says where the company stands among all those that have the figure, for example “Higher than 480 of 600”. When a figure is missing, the block says so and, when it can, says why.' },
            { kind: 'text', text: 'The block does not add the figures up, and higher does not mean better. It compares companies of every sector, and what is usual in one sector can be rare in another.' },
          ],
        },
        {
          id: 'technical-readings',
          title: 'Technical readings',
          blocks: [
            { kind: 'text', text: 'The Technicals section, on the Overview tab, shows figures about the share price of a company, and about the price of some funds. You choose daily, weekly or monthly prices. The figures use only past prices and trading volume (how many shares changed hands), and know nothing about the company itself.' },
            { kind: 'text', text: 'Some figures are averages of past prices. Others, such as RSI, put the latest price moves on a scale of 0 to 100. Others, such as MACD, are differences between averages or between prices, and have no fixed scale.' },
            { kind: 'text', text: 'The “usual range” is where a figure stood 8 times in 10 over the period shown beside it, for example the past year. It describes the past: it is not a limit, and a figure outside it is not a sign of what comes next.' },
            { kind: 'text', text: 'This section gives no score and no verdict. A high or a low figure says nothing certain about the next price.' },
          ],
        },
        {
          id: 'analyst-opinions',
          title: 'Opinions of other analysts',
          blocks: [
            { kind: 'text', text: 'The Valuation tab of a company can show a summary of what analysts at other firms think. It has one overall rating, which can say to buy, hold or sell, and the lowest, middle and highest of their price targets, the prices they expect the share to reach. It comes from the provider named in [Data sources](/legal/data-sources), and the page shows the day we collected it, not the day of each opinion.' },
            { kind: 'text', text: 'These are not our opinions, and we have not checked them. The summary does not name the firms, so we cannot tell you where they state their own interests. The analysts may have interests that we cannot see. We calculate only the distance between the middle target (the median) and the share price.' },
            { kind: 'text', text: 'The estimates of results on the Events tab are not ours either. They come from the same provider.' },
          ],
        },
        {
          id: 'your-own-value',
          title: 'A value you work out yourself',
          blocks: [
            { kind: 'text', text: 'The Valuation tab can also work out a value per share. It starts from the company’s profit per share over the last 12 months. You enter the growth, the future P/E (price divided by profit per share), the yearly return you want and the number of years. We fill in none of them. A table then repeats the calculation with growth and P/E a little above and a little below the ones you entered. We choose how far above and below.' },
            { kind: 'text', text: 'The formula is ours, and it leaves out dividends. The result depends on the numbers you enter. It is not our estimate or a forecast.' },
          ],
        },
        {
          id: 'fact-and-judgement',
          title: 'Fact and judgement',
          blocks: [
            { kind: 'text', text: 'Prices, dividends and reported accounts are facts taken from the [sources](/legal/data-sources), as far as those sources are right. Most other figures are calculations made from those facts.' },
            { kind: 'text', text: 'These choices are our judgement, and someone else could choose differently:' },
            {
              kind: 'list',
              items: [
                'which companies we follow;',
                'which figures and technical readings we show, how we calculate them and over which period;',
                'the steps that turn your choices into an order;',
                'when a value is too old or too doubtful to show;',
                'on the map of the Correlation page, how we divide companies into regions (companies whose prices tend to move together), the names of the regions, and the words for a link between two prices, from “Very strong” to “Weak”;',
                'on the Ownership & Capital tab, the names “Backed by profits”, for the part of a company’s value that today’s profits support, and “Bet on growth”, for the part that depends on future growth.',
              ],
            },
            { kind: 'text', text: 'On the Correlation page, “strong” describes how closely two prices moved together, not how good a company is. None of these words says whether a company is a good investment.' },
            { kind: 'text', text: 'We assume that reported accounts are correct and that a figure can be compared from one company to another. If one of these is wrong for a company, its place can be wrong too.' },
            { kind: 'text', text: 'We have no proof that a figure, a place in a list or a technical reading predicts what a share will do.' },
          ],
        },
        {
          id: 'use-of-ai',
          title: 'Use of artificial intelligence',
          blocks: [
            { kind: 'text', text: 'The places, the order and the technical readings come from fixed formulas, not from an AI system. We publish no research about a company written by AI. The site does not answer questions with AI today.' },
          ],
        },
        {
          id: 'dates-and-updates',
          title: 'Dates and updates',
          blocks: [
            {
              kind: 'list',
              items: [
                'Each figure in the “Figures” block shows the period it covers or the day of its price. Company accounts can be months old.',
                'The Companies page shows one date for the whole list. Some of its prices can be older.',
                'When the price behind a figure in the “Figures” block is too old, we do not show the figure. We say that it is out of date. We do the same when the accounts are too old, except for the P/E and the “Payout ratio” (the part of the profit paid as dividends). For those two, the profit comes from Yahoo Finance without the date of the accounts. All this also applies to the same figures on the Companies page and in the watchlist.',
                'New prices and accounts normally arrive on weekdays, so the same choice can give another order on another day. The site does not keep the order of an earlier day.',
                'A company that we pause, for example because of a problem with its data, leaves the Companies page. If you saved it, it stays in your watchlist, marked as paused.',
                'The technical readings are calculated again each time you open the page, from the prices we have then. They show the date of the last one.',
              ],
            },
          ],
        },
        {
          id: 'interests',
          title: 'Our interests',
          blocks: [
            { kind: 'text', text: 'We own shares in at least one of the companies shown on this site. The order on the Companies page comes from your choices and a fixed calculation, and nobody moves a company up or down by hand.' },
            { kind: 'text', text: 'Vesconte receives no payment from the companies shown on this site, so none of them pays to be here or for its place.' },
          ],
        },
        {
          id: 'risk',
          title: 'Risk',
          blocks: [
            { kind: 'text', text: 'Investing can lose you money, including everything you put in. Prices change with news, interest rates, exchange rates and many things that no figure here measures. Never invest money that you cannot afford to lose.' },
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
          'Mostramos números sobre empresas. Não damos pontuações, classificações nem recomendações nossas.',
          'Na página Companies (empresas), és tu que escolhes o que conta e quanto conta. A ordem é tua.',
          'Temos ações de pelo menos uma das empresas mostradas neste site.',
          'As ações podem perder valor, ou mesmo todo o valor.',
        ],
        sections: [
          {
            id: 'who-is-responsible',
            title: 'Quem é responsável',
            blocks: [
              { kind: 'text', text: '{operator} é responsável pela Vesconte e pelas escolhas descritas nesta página. Os contactos estão na [Informação legal](/pt/legal/notice).' },
              { kind: 'text', text: 'A Vesconte não é um banco, uma corretora nem um consultor para investimento, e não está autorizada a dar aconselhamento personalizado sobre investimentos. Não recebe ordens de compra ou venda, não guarda dinheiro e não gere investimentos.' },
            ],
          },
          {
            id: 'what-the-figures-are',
            title: 'O que são os números',
            blocks: [
              { kind: 'text', text: 'O site mostra números sobre empresas, como preços, vendas, lucro e dividendos (dinheiro pago aos acionistas). Mostra também números sobre fundos, que são cabazes de muitos investimentos. A maioria dos números descreve o passado: o que foi publicado ou como um preço se moveu. Nenhum é uma instrução para comprar, vender ou manter.' },
              { kind: 'text', text: 'Preparamos os números da mesma forma para todos os leitores. Não têm em conta os teus rendimentos, poupanças, objetivos ou experiência, nem as ações que tens. Antes de decidires, pensa na tua situação ou fala com um profissional autorizado a aconselhar-te.' },
              { kind: 'text', text: 'Algumas páginas, como as de países, matérias-primas e moedas, têm a marca «Being built» (em construção) no topo. Ainda não têm números e dizem só o que vão mostrar. Alguns gráficos da página inicial são exemplos, com números inventados.' },
            ],
          },
          {
            id: 'your-order',
            title: 'A ordem das empresas é tua',
            blocks: [
              { kind: 'text', text: 'A página Companies (empresas), com o título «Build your ranking» (faz a tua classificação), mostra as empresas que acompanhamos. É uma lista limitada, não o mercado inteiro, e não tem fundos. Começa por ordem alfabética, sem nada escolhido.' },
              { kind: 'text', text: 'Escolhes até cinco números. Para cada um, dizes se ficam primeiro os valores altos ou os baixos. Com dois ou mais, dizes também quanto conta cada um. Não sugerimos números nem pesos, e a página nunca diz se é melhor um valor alto ou um valor baixo.' },
              { kind: 'text', text: 'As tuas escolhas fazem a ordem assim:' },
              {
                kind: 'list',
                items: [
                  'Em cada número, a empresa recebe um valor de 0 a 100. É a percentagem das outras empresas que ficam atrás dela, no sentido que escolheste. Só contam as empresas para as quais temos esse número. Uma empresa à frente de 480 das outras 600 recebe 80. Se houver outras com exatamente o mesmo número, metade delas conta como estando atrás.',
                  'Faz-se a média desses valores, cada um com o peso que lhe deste. A média mais alta fica em primeiro lugar. As médias iguais partilham o lugar.',
                  'Uma empresa a que falte um dos números que escolheste fica sem lugar. Aparece depois das outras. Quando pode, a página diz a razão, por exemplo um prejuízo ou contas demasiado antigas. Não estimamos o que falta.',
                ],
              },
              { kind: 'text', text: 'O primeiro lugar só quer dizer que a empresa fica à frente nos números que escolheste. Não é uma previsão nem uma razão para comprar, e um lugar baixo não é uma razão para vender. Outra escolha dá outra ordem.' },
              { kind: 'text', text: 'A Watchlist (a lista de empresas que segues) pode mostrar os mesmos números para as empresas que guardaste. Também começa por ordem alfabética, e podes pô-la na ordem que fizeste, a que o site chama «Your ranking» (a tua classificação). As tuas empresas aparecem então na mesma sequência que têm na página Companies.' },
            ],
          },
          {
            id: 'place-in-each-figure',
            title: 'O lugar de uma empresa em cada número',
            blocks: [
              { kind: 'text', text: 'No separador Overview (resumo) de uma empresa, o bloco «Figures» (números) mostra cada número com o cálculo, o período e a fonte. Diz também onde a empresa fica entre todas as que têm esse número, por exemplo «Higher than 480 of 600» (mais alto do que 480 de 600). Quando falta um número, o bloco avisa e, quando pode, diz porquê.' },
              { kind: 'text', text: 'O bloco não soma os números, e mais alto não quer dizer melhor. Compara empresas de todos os setores, e o que é habitual num setor pode ser raro noutro.' },
            ],
          },
          {
            id: 'technical-readings',
            title: 'Leituras técnicas',
            blocks: [
              { kind: 'text', text: 'A secção Technicals (leituras técnicas), no separador Overview, mostra números sobre o preço das ações de uma empresa e sobre o preço de alguns fundos. És tu que escolhes entre preços diários, semanais ou mensais. Os números usam apenas preços passados e volume de negociação (quantas ações mudaram de mãos), e nada sabem sobre a própria empresa.' },
              { kind: 'text', text: 'Alguns números são médias de preços passados. Outros, como o RSI, põem os últimos movimentos do preço numa escala de 0 a 100. Outros, como o MACD, são diferenças entre médias ou entre preços e não têm uma escala fixa.' },
              { kind: 'text', text: 'O «usual range» (intervalo habitual) é onde um número esteve 8 vezes em cada 10 no período indicado ao lado, por exemplo o último ano. Descreve o passado: não é um limite, e um número fora dele não é sinal do que vem a seguir.' },
              { kind: 'text', text: 'Esta secção não dá uma pontuação nem um veredicto. Um número alto ou baixo não diz nada de certo sobre o preço seguinte.' },
            ],
          },
          {
            id: 'analyst-opinions',
            title: 'Opiniões de outros analistas',
            blocks: [
              { kind: 'text', text: 'O separador Valuation (avaliação) de uma empresa pode mostrar um resumo do que pensam analistas de outras entidades. Tem uma recomendação geral, que pode ser de comprar, manter ou vender, e o mais baixo, o do meio e o mais alto dos seus preços-alvo, os preços a que esperam que a ação chegue. Vem do fornecedor indicado em [Fontes de dados](/pt/legal/data-sources), e a página mostra o dia em que o recolhemos, não o dia de cada opinião.' },
              { kind: 'text', text: 'Não são opiniões nossas e não as verificámos. O resumo não diz que entidades são, por isso não te podemos indicar onde declaram os seus próprios interesses. Os analistas podem ter interesses que não conseguimos ver. Só calculamos a distância entre o preço-alvo do meio (a mediana) e o preço da ação.' },
              { kind: 'text', text: 'As estimativas de resultados no separador Events (acontecimentos) também não são nossas. Vêm do mesmo fornecedor.' },
            ],
          },
          {
            id: 'your-own-value',
            title: 'Um valor calculado por ti',
            blocks: [
              { kind: 'text', text: 'O separador Valuation também pode calcular um valor por ação. Parte do lucro por ação da empresa nos últimos 12 meses. És tu que indicas o crescimento, o P/E futuro (preço a dividir pelo lucro por ação), a rentabilidade anual que queres e o número de anos. Não preenchemos nenhum deles. Depois, uma tabela repete o cálculo com crescimentos e P/E um pouco acima e um pouco abaixo dos que indicaste. Somos nós que escolhemos essas diferenças.' },
              { kind: 'text', text: 'A fórmula é nossa e deixa de fora os dividendos. O resultado depende dos números que indicares. Não é uma estimativa nossa nem uma previsão.' },
            ],
          },
          {
            id: 'fact-and-judgement',
            title: 'Factos e escolhas nossas',
            blocks: [
              { kind: 'text', text: 'Os preços, os dividendos e as contas publicadas são factos retirados das [fontes](/pt/legal/data-sources), na medida em que essas fontes estejam certas. Os outros números são, na maior parte, cálculos feitos a partir desses factos.' },
              { kind: 'text', text: 'Estas escolhas são nossas, e outra pessoa podia escolher de outra forma:' },
              {
                kind: 'list',
                items: [
                  'que empresas acompanhamos;',
                  'que números e leituras técnicas mostramos, como os calculamos e em que período;',
                  'os passos que transformam as tuas escolhas numa ordem;',
                  'quando um valor é demasiado antigo ou duvidoso para ser mostrado;',
                  'no mapa da página Correlation (correlação entre empresas), a forma de dividir as empresas em regiões (empresas cujos preços costumam mover-se em conjunto), os nomes das regiões e as palavras para a ligação entre dois preços, de «Very strong» (muito forte) a «Weak» (fraca);',
                  'no separador Ownership & Capital (quem detém a empresa e o seu capital), os nomes «Backed by profits» (apoiado nos lucros), para a parte do valor da empresa que os lucros de hoje sustentam, e «Bet on growth» (aposta no crescimento), para a parte que depende do crescimento futuro.',
                ],
              },
              { kind: 'text', text: 'Na página Correlation, «forte» descreve até que ponto dois preços se moveram em conjunto, não a qualidade de uma empresa. Nenhuma destas palavras diz se uma empresa é um bom investimento.' },
              { kind: 'text', text: 'Partimos do princípio de que as contas publicadas estão corretas e de que um número pode ser comparado de uma empresa para outra. Se uma destas coisas falhar numa empresa, o lugar dessa empresa também pode estar errado.' },
              { kind: 'text', text: 'Não temos prova de que um número, um lugar numa lista ou uma leitura técnica consiga prever o que uma ação vai fazer.' },
            ],
          },
          {
            id: 'use-of-ai',
            title: 'Uso de inteligência artificial',
            blocks: [
              { kind: 'text', text: 'Os lugares, a ordem e as leituras técnicas vêm de fórmulas fixas, não de um sistema de inteligência artificial (IA). Não publicamos análises de empresas escritas por IA. Hoje, o site não responde a perguntas com IA.' },
            ],
          },
          {
            id: 'dates-and-updates',
            title: 'Datas e atualizações',
            blocks: [
              {
                kind: 'list',
                items: [
                  'Cada número do bloco «Figures» mostra o período a que diz respeito ou o dia do preço que usa. As contas das empresas podem ter meses.',
                  'A página Companies mostra uma só data para toda a lista. Alguns dos preços podem ser mais antigos.',
                  'Quando o preço em que se baseia um número do bloco «Figures» é demasiado antigo, não mostramos o número. Dizemos que está desatualizado. Fazemos o mesmo quando as contas são demasiado antigas, exceto no P/E e no «Payout ratio» (a parte do lucro paga em dividendos). Nesses dois, o lucro vem do Yahoo Finance sem a data das contas. Tudo isto vale também para os mesmos números na página Companies e na Watchlist.',
                  'Em regra, os preços e as contas novas chegam de segunda a sexta-feira, por isso a mesma escolha pode dar outra ordem noutro dia. O site não guarda a ordem de um dia anterior.',
                  'Uma empresa que pusermos em pausa, por exemplo por um problema nos seus dados, sai da página Companies. Se a tiveres guardado, continua na tua Watchlist, com a indicação de que está em pausa.',
                  'As leituras técnicas são calculadas de novo sempre que abres a página, com os preços que temos nesse momento. Mostram a data do último preço.',
                ],
              },
            ],
          },
          {
            id: 'interests',
            title: 'Os nossos interesses',
            blocks: [
              { kind: 'text', text: 'Temos ações de pelo menos uma das empresas mostradas neste site. A ordem da página Companies resulta das tuas escolhas e de um cálculo fixo, e ninguém faz subir ou descer uma empresa à mão.' },
              { kind: 'text', text: 'A Vesconte não recebe pagamentos das empresas mostradas neste site, por isso nenhuma paga para aqui estar nem pelo lugar que ocupa.' },
            ],
          },
          {
            id: 'risk',
            title: 'Risco',
            blocks: [
              { kind: 'text', text: 'Ao investir, podes perder dinheiro, incluindo tudo o que investiste. Os preços mudam com as notícias, as taxas de juro, as taxas de câmbio e muitas coisas que nenhum número deste site mede. Nunca invistas dinheiro que não possas perder.' },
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
