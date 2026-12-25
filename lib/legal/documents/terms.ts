import type { LegalDocument } from '../types'

export const terms: LegalDocument = {
  slug: 'terms',
  title: 'Terms of service',
  description: 'The agreement between you and the operator of Vesconte when you open an account.',
  pt: {
    title: 'Termos de serviço',
    description: 'O contrato entre ti e quem gere a Vesconte quando abres uma conta.',
  },
  versions: [
    {
      version: '1.0',
      status: 'draft',
      effectiveDate: null,
      pt: {
        summary: [
          'Hoje, a Vesconte é gratuita. Dá-te números e ferramentas para estudares empresas e fundos, e não aconselhamento personalizado.',
          'A ordem em que pões as empresas é tua. O que compras, vendes ou manténs também é decisão tua.',
          'Podes apagar a tua conta a qualquer momento. Se o fizeres no site, tens 30 dias para mudares de ideias.',
          'Manténs todos os direitos que a lei te dá.',
        ],
        sections: [
          {
            id: 'who-we-are',
            title: 'Quem somos',
            blocks: [
              { kind: 'text', text: 'A Vesconte é gerida por {operator}, a quem estes termos chamam «nós». A [Informação legal](/pt/legal/notice) tem a nossa identificação completa. Podes escrever-nos para [{email}](mailto:{email}).' },
              { kind: 'text', text: 'Algumas das regras abaixo são para consumidores. És consumidor se usares a Vesconte para fins que não façam parte da tua atividade comercial, empresarial ou profissional.' },
            ],
          },
          {
            id: 'the-agreement',
            title: 'Como começa o contrato',
            blocks: [
              { kind: 'text', text: 'Podes ler as páginas públicas sem conta e sem aceitar nada. Para abrires uma conta:' },
              {
                kind: 'list',
                items: [
                  'indicas o teu endereço de email e escolhes uma palavra-passe (o nome é opcional);',
                  'marcas a caixa «I agree to the Terms of Service», que quer dizer «Aceito os termos de serviço»;',
                  'escreves o código que enviamos para o teu endereço de email.',
                ],
              },
              { kind: 'text', text: 'O contrato começa quando o código é confirmado. Até lá, podes voltar atrás e corrigir o que escreveste.' },
              { kind: 'text', text: 'Se abriste a tua conta antes de estes termos serem publicados, só se aplicam a ti depois de os aceitares.' },
              { kind: 'text', text: 'Podes imprimir ou guardar esta página. Conservamos todas as versões que estiveram em vigor e enviamos-te qualquer uma delas, se a pedires.' },
              { kind: 'text', text: 'Tens de ter 18 anos ou mais para abrir uma conta.' },
            ],
          },
          {
            id: 'the-service',
            title: 'O que é a Vesconte',
            blocks: [
              { kind: 'text', text: 'A Vesconte é um site para estudar empresas cotadas em bolsa. Também tem páginas sobre fundos, que são cabazes de muitos investimentos, como ações ou obrigações (empréstimos a empresas ou a Estados). Aqui encontras:' },
              {
                kind: 'list',
                items: [
                  'Páginas de empresas: preços, demonstrações financeiras (as contas da empresa), dividendos (a parte do lucro paga aos acionistas), leituras técnicas (cálculos feitos com os preços passados e com a quantidade de ações que mudaram de mãos) e ligações com outras empresas.',
                  'Páginas de fundos: o que o fundo detém e quanto custa por ano, se o fundo entregar essa informação à SEC, a autoridade do mercado de capitais dos Estados Unidos.',
                  'A página Companies (empresas): as empresas que acompanhamos, com os seus números. A ordem é feita por ti: escolhes os números e quanto conta cada um.',
                  'A página Correlation (correlação entre empresas): um mapa que mostra as empresas cujos preços se movem em conjunto.',
                  'Um calendário com datas de resultados, de dividendos e de dados económicos.',
                  'Com uma conta gratuita: uma Watchlist (a lista de empresas que segues), mais anos de demonstrações financeiras e mais pormenor na página Correlation.',
                ],
              },
              { kind: 'text', text: 'Tem em conta o seguinte:' },
              {
                kind: 'list',
                items: [
                  'A lista de empresas e de fundos é limitada. Não abrange o mercado inteiro.',
                  'As páginas com a marca «Being built» (em construção) no topo ainda não têm números. As [Fontes de dados](/pt/legal/data-sources#no-figures-yet) dizem quais são.',
                  'Os preços não são em tempo real, e algumas páginas não mostram a data dos dados.',
                  'Os dados vêm dos fornecedores indicados em [Fontes de dados](/pt/legal/data-sources). Podem chegar atrasados, estar incompletos ou estar errados.',
                  'Aqui não podes comprar nem vender ações ou fundos, e nunca temos dinheiro teu à nossa guarda.',
                  'O site limita automaticamente a quantidade de páginas e de dados que podes abrir num minuto, numa hora ou num dia. Com uma conta, a maioria destes limites é mais alta.',
                  'Precisas de uma ligação à internet e de um navegador atualizado.',
                ],
              },
              { kind: 'text', text: 'Hoje, o serviço é gratuito e não há nenhum plano pago à venda. As funcionalidades marcadas com «Pro», como a exportação para uma folha de cálculo e as ferramentas extra da página Correlation, não fazem parte do serviço gratuito. O mesmo vale para tudo o que, segundo o site, ainda está a ser acrescentado ou ainda não abriu.' },
              { kind: 'text', text: 'Os planos pagos terão termos próprios, que verás antes de pagar. A tua conta gratuita nunca passará a paga, a não ser que subscrevas um plano pago.' },
            ],
          },
          {
            id: 'research-not-advice',
            title: 'Informação, não aconselhamento personalizado',
            blocks: [
              { kind: 'text', text: 'Na página Companies, a ordem das empresas é tua. Dos números que oferecemos, escolhes quais usar, se vêm primeiro os valores mais altos ou os mais baixos, e quanto conta cada um. Não preenchemos nada por ti: até fazeres as tuas escolhas, as empresas estão por ordem alfabética. A Vesconte não dá nota a nenhuma empresa nem diz quais são boas ou más.' },
              { kind: 'text', text: 'Uma empresa fica no topo da tua lista por causa das tuas escolhas, e não porque a recomendamos. Um número, um lugar numa lista ou uma leitura técnica não é uma instrução para comprar ou vender.' },
              { kind: 'text', text: 'Os números e as leituras técnicas são iguais para todos os leitores. Não conhecemos os teus rendimentos, as tuas poupanças, os teus objetivos nem a tua experiência. Por isso, nada aqui te diz o que é certo para ti.' },
              { kind: 'text', text: 'No separador Valuation (avaliação) de uma empresa, mostramos o que pensam analistas de outras entidades. Essas opiniões são deles, não nossas.' },
              { kind: 'text', text: 'Não prometemos que um investimento corra bem. A página [Sobre os números](/pt/legal/disclosures) explica como são calculadas a ordem e as leituras técnicas, os seus limites e os nossos interesses.' },
            ],
          },
          {
            id: 'your-account',
            title: 'A tua conta',
            blocks: [
              {
                kind: 'list',
                items: [
                  'Indica um endereço de email que seja teu e mantém-no atualizado, porque é por ele que te contactamos.',
                  'Guarda a palavra-passe só para ti. Cada conta é para uma só pessoa.',
                  'Se achares que outra pessoa usou a tua conta, muda a palavra-passe e termina a sessão nos outros dispositivos, na tua [página da conta](/account). Depois avisa-nos logo.',
                ],
              },
            ],
          },
          {
            id: 'what-is-not-allowed',
            title: 'O que não é permitido',
            blocks: [
              { kind: 'text', text: 'Não podes:' },
              {
                kind: 'list',
                items: [
                  'recolher dados do site com ferramentas automáticas, a não ser que a lei o permita ou que tenhas um serviço de pesquisa admitido no nosso ficheiro `robots.txt`;',
                  'copiar uma parte substancial do conteúdo ou dos dados deste site, de uma vez ou aos poucos;',
                  'vender ou voltar a publicar o conteúdo ou os dados deste site, nem oferecê-los como um serviço teu;',
                  'tentar entrar em sistemas ou contas que não são teus, contornar os limites do site ou sobrecarregá-lo;',
                  'usar o site para fraude, para enganar outras pessoas sobre uma ação ou um fundo, ou para qualquer outra coisa que a lei proíba;',
                  'dizer que o nosso trabalho é teu, ou que a Vesconte fez ou aprova uma ordem de empresas ou uma análise que é tua.',
                ],
              },
              { kind: 'text', text: 'O ficheiro `robots.txt` diz às ferramentas automáticas que páginas podem abrir. Podes citar partes curtas, com o nosso nome e uma ligação. Se quiseres testar a nossa segurança, escreve-nos primeiro.' },
            ],
          },
          {
            id: 'your-content',
            title: 'O que guardas ou escreves',
            blocks: [
              { kind: 'text', text: 'O que guardas ou escreves continua a ser teu, tal como a ordem que crias na página Companies. Autorizas-nos a conservar, copiar e mostrar o que guardas na conta só na medida necessária para te prestarmos o serviço, e só até tu ou nós o apagarmos. O que está em cópias de segurança desaparece mais tarde, como explica a [Política de privacidade](/pt/legal/privacy#deleting-your-account).' },
              { kind: 'text', text: 'Podes pedir uma cópia do que guardaste na conta a qualquer momento. É gratuita e vem num formato de ficheiro comum.' },
              { kind: 'text', text: 'A tua ordem na página Companies fica no teu navegador, por isso não temos cópia dela. O mesmo vale para os grupos, as vistas e as notas que se guardam com as ferramentas «Pro» da página Correlation. Se apagares os dados do navegador, perdes tudo isto.' },
              { kind: 'text', text: 'Se nos enviares uma ideia para melhorar o site, podemos usá-la sem pagar por ela.' },
            ],
          },
          {
            id: 'our-content',
            title: 'O nosso conteúdo',
            blocks: [
              { kind: 'text', text: 'Os textos, o design e o software são nossos ou de quem nos deixa usá-los. Os preços, as demonstrações financeiras e os outros dados que vêm de fora pertencem aos seus donos ou são públicos. As [Fontes de dados](/pt/legal/data-sources) dizem de onde vêm. Podes usar tudo isto aqui, para a tua própria análise.' },
              { kind: 'text', text: 'Não permitimos a prospeção de textos e dados, ou seja, copiar as nossas páginas para que um programa as analise, incluindo para treinar inteligência artificial. Reservamos este direito ao abrigo do artigo 4.º da Diretiva (UE) 2019/790 e do artigo 75.º, n.º 2, alínea w), do Código do Direito de Autor e dos Direitos Conexos. Os serviços de pesquisa podem indexar as páginas que o nosso ficheiro `robots.txt` lhes abre.' },
              { kind: 'text', text: 'Isto não limita os usos que a lei permite sempre, como a citação, a investigação científica e o uso de pequenas partes de uma base de dados.' },
            ],
          },
          {
            id: 'if-something-is-wrong',
            title: 'Se alguma coisa não funcionar',
            blocks: [
              { kind: 'text', text: 'Se o serviço não fizer o que estes termos descrevem, escreve-nos e conta o que aconteceu. Corrigimos o problema num prazo razoável e sem custos para ti. Se não conseguirmos, podes terminar o contrato de imediato.' },
              { kind: 'text', text: 'Se fores consumidor, damos-te a garantia prevista na lei portuguesa sobre conteúdos e serviços digitais, o Decreto-Lei n.º 84/2021, mesmo sendo a conta gratuita. Dura enquanto tiveres a tua conta. Essa lei pode dar-te outros direitos, e estes termos não os reduzem.' },
              { kind: 'text', text: 'Podemos ter de parar o site para manutenção ou para corrigir uma falha. Fazemos com que dure o menos possível.' },
            ],
          },
          {
            id: 'responsibility',
            title: 'A nossa responsabilidade',
            blocks: [
              { kind: 'text', text: 'Somos responsáveis por prestar o serviço da Vesconte com o devido cuidado e tal como estes termos o descrevem.' },
              { kind: 'text', text: 'O que compras, vendes ou manténs é decisão tua. Uma mudança nos preços de mercado não é, por si só, uma falha do nosso serviço.' },
              { kind: 'text', text: 'Nada nestes termos limita:' },
              {
                kind: 'list',
                items: [
                  'a nossa responsabilidade por danos causados com dolo (de propósito) ou culpa grave (descuido grosseiro), por nós ou pelas pessoas e empresas a que recorremos;',
                  'a nossa responsabilidade por danos à vida, à integridade física ou moral ou à saúde;',
                  'a nossa responsabilidade por danos que causemos fora deste contrato, a ti ou a outras pessoas;',
                  'os teus direitos legais quando o serviço não funciona como devia;',
                  'qualquer outro direito que a lei te dá e não nos deixa alterar.',
                ],
              },
            ],
          },
          {
            id: 'suppliers',
            title: 'Empresas que nos ajudam',
            blocks: [
              { kind: 'text', text: 'Outras empresas ajudam-nos a manter o site: Clerk (contas e início de sessão), Vercel (alojamento), Cloudflare (tráfego e cópias de segurança) e Google (a nossa caixa de correio). A [Política de privacidade](/pt/legal/privacy#who-receives-data) diz o que cada uma recebe. Respondemos perante ti pelo trabalho que fazem para nós.' },
              { kind: 'text', text: 'Se outra pessoa ou empresa for ocupar o nosso lugar neste contrato, dizemos-te quem é. Isso só acontece se concordares.' },
            ],
          },
          {
            id: 'changes',
            title: 'Alterações',
            blocks: [
              { kind: 'text', text: 'Podemos alterar o serviço ou estes termos quando:' },
              {
                kind: 'list',
                items: [
                  'a lei, ou uma decisão de um tribunal ou de uma autoridade, o exigir;',
                  'acrescentarmos ou melhorarmos uma funcionalidade;',
                  'retirarmos uma funcionalidade que pouca gente usa ou que já não conseguimos manter;',
                  'precisarmos de resolver um problema de segurança ou de abuso;',
                  'um fornecedor, uma fonte de dados ou um custo de que dependemos mudar;',
                  'começarmos a mostrar publicidade, sempre identificada, para ajudar a pagar o serviço;',
                  'for preciso corrigir um texto ou torná-lo mais claro.',
                ],
              },
              { kind: 'text', text: 'As melhorias que não te tiram nada e as correções que não afetam os teus direitos podem aplicar-se logo.' },
              { kind: 'text', text: 'Para qualquer outra alteração, enviamos-te um email com pelo menos 30 dias de antecedência. A mensagem diz o que muda, porquê e quando, e também que podes fechar a conta. Se a lei, um problema de segurança ou um fornecedor que pare sem aviso nos der menos tempo, avisamos-te assim que pudermos.' },
              { kind: 'text', text: 'Se não concordares, podes fechar a conta sem custos, antes ou depois da alteração. As alterações nunca se aplicam ao passado.' },
            ],
          },
          {
            id: 'changing-your-mind',
            title: 'Se mudares de ideias nos primeiros 14 dias',
            blocks: [
              { kind: 'text', text: 'Se fores consumidor, podes desistir deste contrato no prazo de 14 dias a contar do dia em que ele começa. A lei chama a isto direito de livre resolução. Não precisas de dar um motivo e não pagas nada.' },
              { kind: 'text', text: 'Antes do fim dos 14 dias, envia-nos qualquer declaração clara, por exemplo por email para [{email}](mailto:{email}) ou por carta para a morada que está na [Informação legal](/pt/legal/notice). Podes escrever: «Desisto do meu contrato para uma conta na Vesconte.» Também podes usar este formulário, adaptado do modelo do Decreto-Lei n.º 24/2014, mas não tens de o fazer:' },
              {
                kind: 'list',
                items: [
                  'Para: {operator}, {email} (a morada está na [Informação legal](/pt/legal/notice))',
                  'Pela presente comunico que resolvo o meu contrato para a prestação do seguinte serviço: conta na Vesconte',
                  'Data em que o contrato começou',
                  'O teu nome e a tua morada',
                  'A data de hoje e, só em papel, a tua assinatura',
                ],
              },
              { kind: 'text', text: 'Confirmamos por email que recebemos a tua declaração. O contrato termina e apagamos a conta no prazo de um mês. Também podes fechar a conta em qualquer altura, nestes 14 dias ou depois, como explicamos em [Fim do contrato](#ending).' },
              { kind: 'text', text: 'A lei pode dar-te mais tempo, por exemplo se não te tivermos dado informação que devias ter recebido.' },
            ],
          },
          {
            id: 'ending',
            title: 'Fim do contrato',
            blocks: [
              { kind: 'text', text: 'O contrato não tem data de fim. Podes terminá-lo a qualquer momento, sem motivo e sem custos, de duas formas:' },
              {
                kind: 'list',
                items: [
                  'Na tua [página da conta](/account), em «Your data» (os teus dados), carrega em «Delete» (apagar) e confirma em «Delete account» (apagar a conta). O site pode pedir-te uma prova de que és tu.',
                  'Escreve para [{email}](mailto:{email}). O contrato termina quando recebermos a tua mensagem, e apagamos a conta no prazo de um mês.',
                ],
              },
              { kind: 'text', text: 'Se a apagares na página da conta, a conta fecha logo e o contrato termina. Tens depois 30 dias para mudares de ideias:' },
              {
                kind: 'list',
                items: [
                  'Se quiseres ficar com a conta, inicia sessão e carrega em «Keep my account» (ficar com a minha conta). O que guardaste continua lá, e o contrato segue como antes.',
                  'Enquanto a conta estiver fechada, não podes usar a Watchlist nem nada que precise de conta. Podes continuar a ler as páginas públicas, como qualquer visitante.',
                  'Se não fizeres nada, apagamos a conta depois dos 30 dias. Quando começamos a apagá-la, já não é possível voltar atrás.',
                ],
              },
              { kind: 'text', text: 'Às vezes, a página não consegue apagar a conta, por exemplo se a tivermos bloqueado. Nesse caso, pede-te que nos escrevas.' },
              { kind: 'text', text: 'Nós podemos terminar o contrato, ou encerrar o serviço gratuito, com um aviso prévio de 30 dias por email. Podemos suspender ou fechar de imediato uma conta que:' },
              {
                kind: 'list',
                items: [
                  'seja usada para fraude;',
                  'ponha em risco a segurança do site ou de outras pessoas;',
                  'copie dados em massa ou os revenda;',
                  'pertença a alguém com menos de 18 anos;',
                  'viole a lei de outra forma grave.',
                ],
              },
              { kind: 'text', text: 'Dizemos-te o motivo por escrito. Podes responder, e uma pessoa volta a analisar a decisão. Também podes usar as vias indicadas em [Reclamações e litígios](#complaints).' },
              { kind: 'text', text: 'Até a tua conta ser apagada, podes pedir-nos por email uma cópia do que guardaste, mesmo que já esteja fechada. O que acontece depois aos teus dados está na [Política de privacidade](/pt/legal/privacy#deleting-your-account).' },
            ],
          },
          {
            id: 'complaints',
            title: 'Reclamações e litígios',
            blocks: [
              { kind: 'text', text: 'Podes escrever-nos primeiro, mas não tens de o fazer. Respondemos no prazo de 15 dias úteis. Também podes usar o livro de reclamações eletrónico oficial, o [Livro de Reclamações](https://www.livroreclamacoes.pt/inicio), a qualquer momento. A [Informação legal](/pt/legal/notice#supervisory-bodies) indica as autoridades a que podes recorrer.' },
              { kind: 'text', text: 'Um consumidor pode levar um litígio a um centro de arbitragem de conflitos de consumo, em vez de ir a tribunal. Nos litígios até 5000 €, somos obrigados a participar se for essa a tua escolha.' },
              { kind: 'text', text: 'Centro de arbitragem da nossa área: {disputeCentre}.' },
            ],
          },
          {
            id: 'law-and-courts',
            title: 'Lei e tribunais',
            blocks: [
              { kind: 'text', text: 'Estes termos regem-se pela lei portuguesa. Se fores consumidor e viveres noutro país, manténs também a proteção que a lei desse país te dá e que nenhum contrato pode retirar.' },
              { kind: 'text', text: 'Se fores consumidor e viveres na União Europeia, podes processar-nos em Portugal ou no lugar onde vives. Nós só te podemos processar no país onde vives. Em todos os outros casos, a lei decide que tribunais são competentes.' },
            ],
          },
          {
            id: 'languages',
            title: 'Idiomas',
            blocks: [
              { kind: 'text', text: 'Estes termos existem em português e em inglês. Se vives em Portugal, o contrato é a versão portuguesa. Se vives noutro país, é a versão inglesa. Se as duas forem diferentes e fores consumidor, aplica-se a leitura mais favorável para ti.' },
            ],
          },
        ],
      },
      summary: [
        'Vesconte is free today. It gives you figures and tools to study companies and funds, not personal advice.',
        'The order you put companies in is yours. What you buy, sell or hold is your decision too.',
        'You can delete your account at any time. If you do it on the site, you have 30 days to change your mind.',
        'You keep every right that the law gives you.',
      ],
      sections: [
        {
          id: 'who-we-are',
          title: 'Who we are',
          blocks: [
            { kind: 'text', text: 'Vesconte is run by {operator}, called “we” in these terms. The [Legal notice](/legal/notice) has our full details. You can write to us at [{email}](mailto:{email}).' },
            { kind: 'text', text: 'Some rules below are for consumers. You are a consumer if you use Vesconte for purposes outside your trade, business or profession.' },
          ],
        },
        {
          id: 'the-agreement',
          title: 'How the agreement starts',
          blocks: [
            { kind: 'text', text: 'You can read the public pages without an account and without agreeing to anything. To open an account, you:' },
            {
              kind: 'list',
              items: [
                'enter your email address and choose a password (your name is optional);',
                'tick the box “I agree to the Terms of Service”;',
                'type the code that we send to your email address.',
              ],
            },
            { kind: 'text', text: 'The agreement starts when the code is confirmed. Until then, you can go back and correct what you entered.' },
            { kind: 'text', text: 'If you opened your account before these terms were published, they apply to you only once you accept them.' },
            { kind: 'text', text: 'You can print or save this page. We keep every version that has been in force, and we send you any of them if you ask.' },
            { kind: 'text', text: 'You must be 18 or over to open an account.' },
          ],
        },
        {
          id: 'the-service',
          title: 'What Vesconte is',
          blocks: [
            { kind: 'text', text: 'Vesconte is a website for studying companies listed on stock markets. It also has pages about funds, which are baskets of many investments, such as shares or bonds (loans to companies or governments). Here you will find:' },
            {
              kind: 'list',
              items: [
                'Company pages: prices, financial statements (the company’s accounts), dividends (the part of the profit paid to shareholders), technical readings (calculations from past prices and from how many shares changed hands) and links with other companies.',
                'Fund pages: what a fund holds and what it costs a year, if the fund files this with the SEC, the markets authority of the United States.',
                'The Companies page: the companies we follow, with their figures. You make the order: you choose the figures and how much each one counts.',
                'The Correlation page: a map that shows which companies have prices that move together.',
                'A calendar with dates of results, dividends and economic data.',
                'With a free account: a watchlist (the list of companies you follow), more years of financial statements and more detail on the Correlation page.',
              ],
            },
            { kind: 'text', text: 'Keep this in mind:' },
            {
              kind: 'list',
              items: [
                'The list of companies and funds is limited. It does not cover the whole market.',
                'Pages marked “Being built” at the top have no figures yet. [Data sources](/legal/data-sources#no-figures-yet) says which ones they are.',
                'Prices are not live, and some pages do not show the date of their data.',
                'Data comes from the providers named in [Data sources](/legal/data-sources). It can arrive late, be incomplete or be wrong.',
                'You cannot buy or sell shares or funds here, and we never hold your money.',
                'The site automatically limits how much you can open in a minute, an hour or a day. With an account, most of these limits are higher.',
                'You need an internet connection and an up-to-date browser.',
              ],
            },
            { kind: 'text', text: 'Today the service is free and no paid plan is on sale. Features marked “Pro”, such as export to a spreadsheet and the extra tools on the Correlation page, are not part of the free service. The same goes for anything that the site says is still being added or is not open yet.' },
            { kind: 'text', text: 'Paid plans will have their own terms, shown before you pay. Your free account will never turn into a paid one unless you order a paid plan.' },
          ],
        },
        {
          id: 'research-not-advice',
          title: 'Information, not personal advice',
          blocks: [
            { kind: 'text', text: 'On the Companies page, the order of the companies is yours. From the figures we offer, you choose which to use, whether the highest or the lowest values come first, and how much each one counts. We fill in nothing for you: until you make your choices, the companies are in alphabetical order. Vesconte gives no company a score, and does not say which ones are good or bad.' },
            { kind: 'text', text: 'A company is at the top of your list because of your choices, not because we recommend it. A figure, a place in a list or a technical reading is not an instruction to buy or sell.' },
            { kind: 'text', text: 'The figures and the technical readings are the same for every reader. We do not know your income, savings, goals or experience, so nothing here says what is right for you.' },
            { kind: 'text', text: 'On the Valuation tab of a company, we show what analysts at other firms think. Those opinions are theirs, not ours.' },
            { kind: 'text', text: 'We do not promise that an investment will do well. How the order and the technical readings are worked out, their limits and our interests are in [About the figures](/legal/disclosures).' },
          ],
        },
        {
          id: 'your-account',
          title: 'Your account',
          blocks: [
            {
              kind: 'list',
              items: [
                'Give an email address that is yours and keep it up to date, because we use it to reach you.',
                'Keep your password to yourself. An account is for one person.',
                'If you think someone else has used your account, change your password and sign out your other devices on your [account page](/account). Then tell us at once.',
              ],
            },
          ],
        },
        {
          id: 'what-is-not-allowed',
          title: 'What is not allowed',
          blocks: [
            { kind: 'text', text: 'You may not:' },
            {
              kind: 'list',
              items: [
                'collect data from the site with automated tools, unless the law allows it or you run a search service that our `robots.txt` file admits;',
                'copy a substantial part of the content or data on this site, at once or little by little;',
                'sell or republish the content or data on this site, or offer it as a service of your own;',
                'try to enter systems or accounts that are not yours, get around the site’s limits, or overload it;',
                'use the site for fraud, to mislead others about a share or a fund, or for anything else the law forbids;',
                'say that our work is yours, or that Vesconte made or approves an order of companies or an analysis that is yours.',
              ],
            },
            { kind: 'text', text: 'The `robots.txt` file tells automated tools which pages they may open. You may quote short parts with our name and a link. If you want to test our security, write to us first.' },
          ],
        },
        {
          id: 'your-content',
          title: 'What you save or write',
          blocks: [
            { kind: 'text', text: 'What you save or write stays yours, and so does the order you build on the Companies page. You let us store, copy and show what you save in your account only as far as needed to provide the service to you, and only until you or we delete it. Copies in backups go later, as the [Privacy policy](/legal/privacy#deleting-your-account) explains.' },
            { kind: 'text', text: 'You can ask for a copy of what you saved in your account at any time. It is free and comes in a common file format.' },
            { kind: 'text', text: 'Your order on the Companies page stays in your browser, so we have no copy of it. The same goes for the groups, views and notes saved with the “Pro” tools on the Correlation page. If you clear your browser’s data, all of this is lost.' },
            { kind: 'text', text: 'If you send us an idea to improve the site, we may use the idea without paying for it.' },
          ],
        },
        {
          id: 'our-content',
          title: 'Our content',
          blocks: [
            { kind: 'text', text: 'Our texts, design and software belong to us or to those who let us use them. Prices, financial statements and other data from outside belong to their owners or are public. [Data sources](/legal/data-sources) says where they come from. You may use all of it here for your own research.' },
            { kind: 'text', text: 'We do not allow text and data mining: copying our pages so that software can analyse them, including to train artificial intelligence. We reserve this right under article 4 of Directive (EU) 2019/790 and article 75(2)(w) of the Portuguese Copyright Code. Search services may index the pages that our `robots.txt` file opens to them.' },
            { kind: 'text', text: 'This does not limit uses that the law always allows, such as quotation, scientific research and the use of small parts of a database.' },
          ],
        },
        {
          id: 'if-something-is-wrong',
          title: 'If something does not work',
          blocks: [
            { kind: 'text', text: 'If the service does not do what these terms describe, write to us and say what happened. We will put it right within a reasonable time and at no cost to you. If we cannot, you can end the agreement at once.' },
            { kind: 'text', text: 'If you are a consumer, we give you the guarantee set out in the Portuguese law on digital content and services, Decree-Law 84/2021, even though the account is free. It lasts for as long as you have your account. That law may give you further rights, and these terms do not reduce them.' },
            { kind: 'text', text: 'We may need to stop the site for maintenance or to fix a fault. We keep this as short as we can.' },
          ],
        },
        {
          id: 'responsibility',
          title: 'What we are responsible for',
          blocks: [
            { kind: 'text', text: 'We are responsible for providing Vesconte with proper care and as described in these terms.' },
            { kind: 'text', text: 'What you buy, sell or hold is your decision. A change in market prices is not, by itself, a fault in our service.' },
            { kind: 'text', text: 'Nothing in these terms limits:' },
            {
              kind: 'list',
              items: [
                'our responsibility for harm done on purpose or through gross negligence (serious carelessness), by us or by the people and companies we use;',
                'our responsibility for harm to life, body, health or moral integrity;',
                'our responsibility for damage that we cause outside this agreement, to you or to others;',
                'your legal rights when the service does not work as it should;',
                'any other right that the law gives you and does not let us change.',
              ],
            },
          ],
        },
        {
          id: 'suppliers',
          title: 'Companies that help us',
          blocks: [
            { kind: 'text', text: 'Other companies help us run the site: Clerk (accounts and sign-in), Vercel (hosting), Cloudflare (traffic and backups) and Google (our mailbox). The [Privacy policy](/legal/privacy#who-receives-data) says what each one receives. We answer to you for the work they do for us.' },
            { kind: 'text', text: 'If another person or company is to take our place in this agreement, we will tell you who it is. It will happen only if you agree.' },
          ],
        },
        {
          id: 'changes',
          title: 'Changes',
          blocks: [
            { kind: 'text', text: 'We may change the service or these terms when:' },
            {
              kind: 'list',
              items: [
                'the law, or a decision of a court or authority, requires it;',
                'we add or improve a feature;',
                'we withdraw a feature that few people use or that we can no longer support;',
                'we need to fix a security or abuse problem;',
                'a supplier, a data source or a cost that we depend on changes;',
                'we start to show adverts, always labelled, to help pay for the service;',
                'a text needs to be corrected or made clearer.',
              ],
            },
            { kind: 'text', text: 'Improvements that take nothing away from you, and corrections that do not affect your rights, can apply at once.' },
            { kind: 'text', text: 'For any other change, we will email you at least 30 days before. The message will say what changes, why and when, and that you can close your account. If the law, a security problem or a supplier that stops without warning leaves less time, we will tell you as soon as we can.' },
            { kind: 'text', text: 'If you do not agree, you can close your account at no cost, before or after the change. Changes never apply to the past.' },
          ],
        },
        {
          id: 'changing-your-mind',
          title: 'If you change your mind in the first 14 days',
          blocks: [
            { kind: 'text', text: 'If you are a consumer, you can withdraw from this agreement within 14 days of the day it starts. The law calls this the right of withdrawal. You do not need a reason and it costs nothing.' },
            { kind: 'text', text: 'Before the 14 days end, send us any clear statement, for example by email to [{email}](mailto:{email}) or by letter to the address in the [Legal notice](/legal/notice). You can write: “I withdraw from my agreement for a Vesconte account.” You can also use this form, adapted from the model in Decree-Law 24/2014, but you do not have to:' },
            {
              kind: 'list',
              items: [
                'To: {operator}, {email} (the postal address is in the [Legal notice](/legal/notice))',
                'I hereby give notice that I withdraw from my agreement for the following service: a Vesconte account',
                'Date on which the agreement started',
                'Your name and address',
                'Today’s date and, only on paper, your signature',
              ],
            },
            { kind: 'text', text: 'We will confirm by email that we received your statement. The agreement ends, and we delete the account within one month. You can also close your account at any time, in these 14 days or later, as explained in [Ending the agreement](#ending).' },
            { kind: 'text', text: 'The law may give you more time, for example if we left out information that you should have had.' },
          ],
        },
        {
          id: 'ending',
          title: 'Ending the agreement',
          blocks: [
            { kind: 'text', text: 'The agreement has no end date. You can end it at any time, without a reason and at no cost, in two ways:' },
            {
              kind: 'list',
              items: [
                'On your [account page](/account), under “Your data”, press “Delete” and confirm with “Delete account”. The site may ask you to prove that it is you.',
                'Write to [{email}](mailto:{email}). The agreement ends when we receive your message, and we delete the account within one month.',
              ],
            },
            { kind: 'text', text: 'If you delete it on the account page, the account closes at once and the agreement ends. You then have 30 days to change your mind:' },
            {
              kind: 'list',
              items: [
                'If you want to keep the account, sign in and press “Keep my account”. What you saved is still there, and the agreement goes on as before.',
                'While the account is closed, you cannot use the watchlist or anything else that needs an account. You can still read the public pages, like any visitor.',
                'If you do nothing, we delete the account after the 30 days. Once we start deleting it, there is no way back.',
              ],
            },
            { kind: 'text', text: 'Sometimes the page cannot delete the account, for example if we have locked it. It then asks you to write to us.' },
            { kind: 'text', text: 'We can end the agreement, or close the free service, with 30 days’ notice by email. We can suspend or close an account at once if it:' },
            {
              kind: 'list',
              items: [
                'is used for fraud;',
                'puts the security of the site or of other people at risk;',
                'copies data in bulk or resells it;',
                'belongs to someone under 18;',
                'breaks the law in another serious way.',
              ],
            },
            { kind: 'text', text: 'We will tell you the reason in writing. You can reply, and a person will look at the decision again. You can also use the routes in [Complaints and disputes](#complaints).' },
            { kind: 'text', text: 'Until your account is deleted, you can ask us by email for a copy of what you saved, even if it is already closed. What happens to your data afterwards is in the [Privacy policy](/legal/privacy#deleting-your-account).' },
          ],
        },
        {
          id: 'complaints',
          title: 'Complaints and disputes',
          blocks: [
            { kind: 'text', text: 'You can write to us first, but you do not have to. We answer within 15 working days. You can also use the official Portuguese complaints book, [Livro de Reclamações](https://www.livroreclamacoes.pt/inicio), at any time. The [Legal notice](/legal/notice#supervisory-bodies) names the authorities you can turn to.' },
            { kind: 'text', text: 'A consumer can take a dispute to a consumer arbitration centre instead of a court. In disputes of up to €5,000, we must take part if you choose it.' },
            { kind: 'text', text: 'The arbitration centre for our area is {disputeCentre}.' },
          ],
        },
        {
          id: 'law-and-courts',
          title: 'Law and courts',
          blocks: [
            { kind: 'text', text: 'These terms are governed by Portuguese law. If you are a consumer who lives in another country, you also keep the protection that the law of that country gives you and that no agreement can take away.' },
            { kind: 'text', text: 'If you are a consumer who lives in the European Union, you can bring a case against us in Portugal or where you live. We can bring a case against you only in the country where you live. In all other cases, the law decides which courts can hear the case.' },
          ],
        },
        {
          id: 'languages',
          title: 'Languages',
          blocks: [
            { kind: 'text', text: 'These terms exist in Portuguese and in English. If you live in Portugal, the Portuguese version is the agreement. If you live elsewhere, it is the English one. If the two differ and you are a consumer, the reading that is better for you applies.' },
          ],
        },
      ],
    },
  ],
}
