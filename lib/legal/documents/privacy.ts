import type { LegalDocument } from '../types'

export const privacy: LegalDocument = {
  slug: 'privacy',
  title: 'Privacy policy',
  description: 'What personal data Vesconte uses, why, who receives it and what you can ask us to do.',
  pt: {
    title: 'Política de privacidade',
    description: 'Que dados pessoais a Vesconte usa, porquê, quem os recebe e o que nos podes pedir.',
  },
  versions: [
    {
      version: '1.0',
      status: 'draft',
      effectiveDate: null,
      pt: {
        summary: [
          'Podes ler as páginas públicas sem conta. Mesmo assim, recebemos dados técnicos, como o teu endereço IP.',
          'Se tiveres conta, usamos o teu endereço de email, os registos de início de sessão e o que guardas.',
          'Não vendemos dados pessoais, não mostramos anúncios nem te seguimos noutros sites.',
          'Em qualquer altura, podes pedir-nos uma cópia dos teus dados, ou que os corrijamos ou apaguemos.',
        ],
        sections: [
          {
            id: 'who-is-responsible',
            title: 'Quem é o responsável',
            blocks: [
              { kind: 'text', text: '{operator} gere a Vesconte e decide como os teus dados pessoais são usados. Na lei, este papel chama-se «responsável pelo tratamento». Os contactos completos estão na [Informação legal](/pt/legal/notice).' },
              { kind: 'text', text: 'Para qualquer assunto sobre os teus dados, escreve para [{email}](mailto:{email}). Não temos encarregado de proteção de dados, a pessoa que algumas organizações nomeiam para acompanhar estas matérias.' },
            ],
          },
          {
            id: 'what-we-use',
            title: 'Que dados usamos e porquê',
            blocks: [
              {
                kind: 'table',
                caption: 'Dados pessoais, por finalidade',
                head: ['Dados', 'Para que os usamos', 'Fundamento jurídico', 'Quanto tempo os guardamos'],
                rows: [
                  ['O teu endereço de email, a palavra-passe e o número que identifica a tua conta; se os acrescentares, também o teu nome e fotografia', 'Para abrir a tua conta e para poderes iniciar sessão. A palavra-passe vai diretamente para a Clerk e nós não a conseguimos ver.', 'O nosso contrato contigo', 'Enquanto tiveres conta'],
                  ['Registos de início de sessão: hora, endereço IP, o local aproximado que ele indica, navegador e dispositivo', 'Para manter a tua conta segura e te mostrar onde está aberta', 'O nosso contrato contigo e o nosso interesse legítimo em manter as contas seguras', 'Enquanto tiveres conta'],
                  ['O que guardas, como a tua Watchlist (a lista de empresas que segues)', 'Para te mostrar o que guardaste quando voltares', 'O nosso contrato contigo', 'Até o retirares ou até a tua conta ser apagada'],
                  ['Dados técnicos de cada visita, com ou sem conta: endereço IP, navegador, página e hora', 'Para te enviar a página, encontrar falhas e travar ataques', 'O nosso interesse legítimo em ter um site que funciona e é seguro', 'Nos nossos próprios registos, até entradas mais recentes os substituírem. A Clerk, a Vercel e a Cloudflare definem os prazos dos registos delas'],
                  ['Um código criado a partir do teu endereço IP ou do número da tua conta, com as empresas consultadas', 'Para limitar a cópia automática do site', 'O nosso interesse legítimo em proteger o site', '7 dias depois da tua última visita'],
                  ['Os emails que nos envias, com o teu endereço', 'Para te responder e guardar um registo da resposta', 'O nosso interesse legítimo em responder ou, quando exerces um direito, uma obrigação legal', 'Até 24 meses depois da última mensagem; 3 anos para os pedidos sobre os teus direitos'],
                ],
              },
              { kind: 'text', text: 'Quando o fundamento é o nosso interesse legítimo, podes opor-te em qualquer altura, como explicamos em [Os teus direitos](#your-rights). O que está em cópias de segurança dura mais do que estes prazos, como explicamos em [Apagar a tua conta](#deleting-your-account).' },
              { kind: 'text', text: 'As versões anteriores do site também registavam como era usado: as páginas abertas, os botões premidos e as pesquisas. Isso acabou. Os registos feitos enquanto tinhas a sessão iniciada podem ainda estar na nossa base de dados. Estão ligados à tua conta e podem incluir o teu endereço de email. Já não os usamos. Apagamo-los com a tua conta, ou antes, se nos pedires.' },
            ],
          },
          {
            id: 'do-you-have-to',
            title: 'Tens de nos dar dados?',
            blocks: [
              { kind: 'text', text: 'Nenhuma lei te obriga. Os dados técnicos são necessários para te mostrar qualquer página. Uma conta precisa de um endereço de email e de uma palavra-passe. Sem eles não a podemos abrir, mas podes continuar a ler as páginas públicas.' },
            ],
          },
          {
            id: 'who-receives-data',
            title: 'Quem recebe dados',
            blocks: [
              { kind: 'text', text: 'Recorremos a estas empresas para o site funcionar.' },
              {
                kind: 'table',
                caption: 'Empresas que recebem dados pessoais',
                head: ['Empresa', 'O que faz por nós', 'O que recebe', 'País'],
                rows: [
                  ['Clerk, Inc.', 'Contas, início de sessão e os códigos enviados para o teu email', 'Os dados da conta, a tua palavra-passe, os registos de início de sessão e dados técnicos de cada visita, mesmo sem conta', 'Estados Unidos'],
                  ['Vercel Inc.', 'Aloja o site e filtra ataques', 'O endereço IP e outros dados técnicos de cada visita, e as páginas e o conteúdo guardado que passam entre ti e nós', 'Estados Unidos, com servidores em muitos países'],
                  ['Cloudflare, Inc.', 'Leva o tráfego até ao nosso servidor e à Clerk, verifica as aberturas de conta, reencaminha o email e guarda as nossas cópias de segurança', 'Dados técnicos, conteúdo guardado e email em trânsito, e cópias da nossa base de dados', 'Estados Unidos, com servidores em muitos países'],
                  ['Google Ireland Limited', 'A nossa caixa de correio', 'Os emails que nos envias', 'Irlanda, Estados Unidos e outros países onde a Google tem servidores'],
                ],
              },
              { kind: 'text', text: 'A Clerk, a Vercel, a Cloudflare e a Google também usam alguns dados para fins próprios, como melhorar os seus serviços. As políticas delas explicam como: [Clerk](https://clerk.com/legal/privacy), [Vercel](https://vercel.com/legal/privacy-notice), [Cloudflare, para a verificação na abertura de conta](https://www.cloudflare.com/turnstile-privacy-policy/) e [Google](https://policies.google.com/privacy).' },
              { kind: 'text', text: 'Também podemos entregar dados a um tribunal ou a uma autoridade pública quando a lei o exige. Se o negócio passar para outra pessoa ou empresa, os teus dados podem passar com ele, para os mesmos fins. Avisamos-te antes de isso acontecer.' },
              { kind: 'text', text: 'Não vendemos dados pessoais nem os partilhamos para publicidade.' },
            ],
          },
          {
            id: 'outside-the-eu',
            title: 'Dados fora da União Europeia',
            blocks: [
              { kind: 'text', text: 'A Clerk, a Vercel, a Cloudflare e a Google tratam dados nos Estados Unidos. Participam no Quadro de Privacidade de Dados UE-EUA («Data Privacy Framework»). Na [Decisão 2023/1795](https://eur-lex.europa.eu/eli/dec_impl/2023/1795/oj), a Comissão Europeia reconheceu que ele dá uma proteção adequada. Podes procurar cada empresa na [lista oficial](https://www.dataprivacyframework.gov/list).' },
              { kind: 'text', text: 'As quatro também podem tratar dados noutros países. Para os países que a Comissão não reconheceu como adequados, dizem usar as cláusulas contratuais-tipo, um contrato-modelo aprovado por ela, ou outra garantia que a lei permite.' },
              { kind: 'text', text: 'Escreve-nos se quiseres saber mais sobre estas garantias ou receber uma cópia delas.' },
            ],
          },
          {
            id: 'where-your-content-is',
            title: 'Onde está o teu conteúdo',
            blocks: [
              { kind: 'text', text: 'O que guardas está numa base de dados, num servidor gerido por nós, com o número da tua conta. O teu endereço de email, a palavra-passe, o nome e a fotografia ficam guardados na Clerk.' },
              { kind: 'text', text: 'Não lemos por rotina o que guardas. Podemos abri-lo para corrigir uma falha, manter o serviço seguro, responder a um pedido teu ou cumprir a lei.' },
              { kind: 'text', text: 'Os grupos, as vistas e as notas que guardas na página Correlation (correlação entre empresas) ficam só no teu navegador. Quando abres, comparas ou testas um deles, o site envia-nos as empresas que lá estão, mas não o nome nem as tuas notas. A página [Cookies e armazenamento](/pt/legal/cookies#features) enumera o que fica no teu dispositivo.' },
            ],
          },
          {
            id: 'your-rights',
            title: 'Os teus direitos',
            blocks: [
              { kind: 'text', text: 'Podes pedir-nos que:' },
              {
                kind: 'list',
                items: [
                  'te digamos que dados temos sobre ti e te demos uma cópia;',
                  'corrijamos dados errados ou incompletos;',
                  'apaguemos os teus dados;',
                  'limitemos o uso dos teus dados enquanto se resolve uma questão sobre eles;',
                  'te entreguemos os dados que nos deste num formato que um computador consiga ler, ou os enviemos para outro serviço.',
                ],
              },
              { kind: 'text', text: 'Também tens direito de oposição. Quando usamos dados com base no nosso interesse legítimo, podes dizer-nos para parar, por razões ligadas à tua situação. Paramos, a não ser que tenhamos razões imperiosas que a lei aceite.' },
              { kind: 'text', text: 'Escreve para [{email}](mailto:{email}). Se tiveres conta, usa o endereço dela, se puderes, para sabermos que o pedido é teu. Não pagas nada. Respondemos no prazo de um mês. Se o pedido for complexo, a lei permite mais dois meses, e nesse caso dizemos-te porquê durante o primeiro.' },
              { kind: 'text', text: 'A lei portuguesa também protege alguns dados de pessoas que já morreram, como os dados sobre a sua vida privada ou as suas mensagens. A pessoa que elas indicaram pode pedir para os ver, corrigir ou apagar. Se não indicaram ninguém, podem fazê-lo os herdeiros.' },
            ],
          },
          {
            id: 'deleting-your-account',
            title: 'Apagar a tua conta',
            blocks: [
              { kind: 'text', text: 'Faz o pedido na [página da tua conta](/account) ou por email. No prazo de um mês, apagamos a tua conta na Clerk e, na nossa base de dados, o que guardaste e os outros registos da tua conta. Ficamos só com o que a lei nos manda guardar ou com o que precisamos para nos defendermos num processo judicial. Os emails que nos enviaste ficam durante os prazos indicados em [Que dados usamos e porquê](#what-we-use).' },
              { kind: 'text', text: 'O que está em cópias de segurança dura mais tempo. A maioria dessas cópias é substituída no prazo de cerca de 12 meses, mas algumas cópias de recuperação podem ficar mais tempo. Só usamos as cópias de segurança para recuperar dados e para testar se a recuperação funciona. Se repusermos uma no site, voltamos a apagar dela os teus dados.' },
            ],
          },
          {
            id: 'complaints',
            title: 'Reclamações',
            blocks: [
              { kind: 'text', text: 'Gostávamos de ter primeiro a oportunidade de resolver o problema, mas não tens de falar connosco antes. Podes reclamar junto da autoridade portuguesa de proteção de dados, a Comissão Nacional de Proteção de Dados (CNPD), na Av. D. Carlos I, 134, 1.º, 1200-651 Lisboa, em [geral@cnpd.pt](mailto:geral@cnpd.pt) ou em [cnpd.pt](https://www.cnpd.pt). Também podes recorrer à autoridade do país da União Europeia onde vives ou trabalhas.' },
            ],
          },
          {
            id: 'automated-decisions',
            title: 'Decisões automatizadas',
            blocks: [
              { kind: 'text', text: 'Não tomamos decisões automatizadas sobre ti que tenham efeitos jurídicos ou outros de gravidade semelhante. As nossas classificações e pontuações são sobre empresas, não sobre pessoas, e são iguais para todos os leitores.' },
              { kind: 'text', text: 'Há verificações automáticas que podem atrasar ou bloquear visitas que pareçam de um robô ou de um ataque. Se isso te acontecer por engano, escreve-nos.' },
            ],
          },
          {
            id: 'children',
            title: 'Menores',
            blocks: [
              { kind: 'text', text: 'As contas são para pessoas com 18 anos ou mais. Se achas que alguém mais novo abriu uma, diz-nos e nós apagamo-la.' },
            ],
          },
          {
            id: 'security',
            title: 'Segurança',
            blocks: [
              { kind: 'text', text: 'As ligações ao site são encriptadas. A cópia de segurança diária da nossa base de dados é encriptada antes de sair do nosso servidor. Nenhum sistema é totalmente seguro. Se houver uma violação de dados com risco elevado para ti, avisamos-te. Para comunicar uma falha de segurança, escreve para [{email}](mailto:{email}).' },
            ],
          },
          {
            id: 'changes',
            title: 'Alterações a esta política',
            blocks: [
              { kind: 'text', text: 'A versão e a data estão no topo da página. Se quisermos usar os teus dados para algo novo, dizemo-lo aqui e enviamos um email a quem tem conta antes de começarmos.' },
            ],
          },
        ],
      },
      summary: [
        'You can read the public pages without an account. We still receive technical data, such as your IP address.',
        'With an account, we use your email address, your sign-in records and what you save.',
        'We do not sell personal data, show adverts or follow you on other sites.',
        'You can ask for a copy of your data, a correction or its deletion at any time.',
      ],
      sections: [
        {
          id: 'who-is-responsible',
          title: 'Who is responsible',
          blocks: [
            { kind: 'text', text: '{operator} runs Vesconte and decides how your personal data is used. In legal terms, this is the “controller”. Full contact details are in the [Legal notice](/legal/notice).' },
            { kind: 'text', text: 'For anything about your data, write to [{email}](mailto:{email}). We have no data protection officer, the person that some organisations appoint to oversee these matters.' },
          ],
        },
        {
          id: 'what-we-use',
          title: 'What we use and why',
          blocks: [
            {
              kind: 'table',
              caption: 'Personal data, by purpose',
              head: ['Data', 'Why we use it', 'Legal basis', 'How long we keep it'],
              rows: [
                ['Your email address, account number and password and, if you add them, your name and photo', 'To open your account and let you sign in. The password goes straight to Clerk, and we cannot see it.', 'Our agreement with you', 'While you have an account'],
                ['Sign-in records: time, IP address, the approximate place it points to, browser and device', 'To keep your account safe and show you where it is open', 'Our agreement with you, and our legitimate interest in keeping accounts safe', 'While you have an account'],
                ['What you save, such as your watchlist', 'To show it to you when you come back', 'Our agreement with you', 'Until you remove it or your account is deleted'],
                ['Technical data of each visit, with or without an account: IP address, browser, page and time', 'To send you the page, find faults and stop attacks', 'Our legitimate interest in a site that works and is safe', 'In our own logs, until newer entries replace it. Clerk, Vercel and Cloudflare set the periods for theirs'],
                ['A code made from your IP address or account number, with the companies viewed', 'To limit automated copying of the site', 'Our legitimate interest in protecting the site', '7 days after your last visit'],
                ['The emails you send us, with your address', 'To answer you and keep a record of the answer', 'Our legitimate interest in answering, or a legal duty when you use a right', 'Up to 24 months after the last message; 3 years for requests about your rights'],
              ],
            },
            { kind: 'text', text: 'Where the basis is our legitimate interest, you can object at any time, as explained in [Your rights](#your-rights). Copies in backups last longer than the periods above, as explained in [Deleting your account](#deleting-your-account).' },
            { kind: 'text', text: 'Earlier versions of the site also recorded how it was used: pages opened, buttons pressed and searches. That has stopped. Records made while you were signed in may still be in our database. They are tied to your account and can include your email address. We no longer use them. We delete them with your account, or sooner if you ask.' },
          ],
        },
        {
          id: 'do-you-have-to',
          title: 'Do you have to give data?',
          blocks: [
            { kind: 'text', text: 'No law requires it. Technical data is needed to show you any page. An account needs an email address and a password. Without them we cannot open one, but you can still read the public pages.' },
          ],
        },
        {
          id: 'who-receives-data',
          title: 'Who receives data',
          blocks: [
            { kind: 'text', text: 'We use these companies to run the site.' },
            {
              kind: 'table',
              caption: 'Companies that receive personal data',
              head: ['Company', 'What it does for us', 'What it receives', 'Country'],
              rows: [
                ['Clerk, Inc.', 'Accounts, sign-in and the codes sent to your email', 'Account details, your password, sign-in records, and technical data of every visit, even without an account', 'United States'],
                ['Vercel Inc.', 'Hosts the website and filters attacks', 'The IP address and other technical data of every visit, and pages and saved content on their way to and from you', 'United States, with servers in many countries'],
                ['Cloudflare, Inc.', 'Carries traffic to our server and to Clerk, checks sign-ups, forwards email and stores our backups', 'Technical data, saved content and email on their way, and copies of our database', 'United States, with servers in many countries'],
                ['Google Ireland Limited', 'Our mailbox', 'The emails you send us', 'Ireland, the United States and other countries where Google has servers'],
              ],
            },
            { kind: 'text', text: 'Clerk, Vercel, Cloudflare and Google also use some data for purposes of their own, such as improving their services. Their policies explain how: [Clerk](https://clerk.com/legal/privacy), [Vercel](https://vercel.com/legal/privacy-notice), [Cloudflare for the sign-up check](https://www.cloudflare.com/turnstile-privacy-policy/) and [Google](https://policies.google.com/privacy).' },
            { kind: 'text', text: 'We may also give data to a court or public authority when the law requires it. If the business passes to someone else, your data may pass with it, for the same purposes. We would tell you before that happens.' },
            { kind: 'text', text: 'We do not sell personal data, and we do not share it for advertising.' },
          ],
        },
        {
          id: 'outside-the-eu',
          title: 'Data outside the EU',
          blocks: [
            { kind: 'text', text: 'Clerk, Vercel, Cloudflare and Google handle data in the United States. They take part in the EU-US Data Privacy Framework. The European Commission has accepted it as adequate protection in [Decision 2023/1795](https://eur-lex.europa.eu/eli/dec_impl/2023/1795/oj). You can check each company on the [official list](https://www.dataprivacyframework.gov/list).' },
            { kind: 'text', text: 'All four may also handle data in other countries. For countries that the Commission has not accepted as adequate, they say they use its standard contractual clauses, a model contract it has approved, or another safeguard that the law allows.' },
            { kind: 'text', text: 'Write to us if you want to know more about these safeguards or get a copy of them.' },
          ],
        },
        {
          id: 'where-your-content-is',
          title: 'Where your content is',
          blocks: [
            { kind: 'text', text: 'What you save is in a database on a server that we run ourselves, under your account number. Your email address, password, name and photo are kept by Clerk.' },
            { kind: 'text', text: 'We do not read what you save as a matter of routine. We may open it to fix a fault, keep the service safe, answer your request or obey the law.' },
            { kind: 'text', text: 'The groups, views and notes you save on the Correlation page are kept only in your browser. When you open, compare or test one, the site sends us the companies in it, but not its name or your notes. The [Cookies page](/legal/cookies#features) lists what is kept on your device.' },
          ],
        },
        {
          id: 'your-rights',
          title: 'Your rights',
          blocks: [
            { kind: 'text', text: 'You can ask us to:' },
            {
              kind: 'list',
              items: [
                'tell you what data we have about you and give you a copy;',
                'correct data that is wrong or incomplete;',
                'delete your data;',
                'limit how we use your data while a question about it is settled;',
                'give you the data you provided in a format that a computer can read, or send it to another service.',
              ],
            },
            { kind: 'text', text: 'You can also object. When we use data because of our legitimate interest, you may tell us to stop for reasons that relate to your situation. We will stop unless we have compelling reasons that the law accepts.' },
            { kind: 'text', text: 'Write to [{email}](mailto:{email}). If you have an account, use its address if you can, so that we know the request is yours. It is free. We answer within one month. If a request is complex, the law allows two more months, and we would tell you why within the first one.' },
            { kind: 'text', text: 'Portuguese law also protects some data of people who have died, such as data about their private life or their messages. The person they named can ask to see, correct or delete it. If they named nobody, their heirs can.' },
          ],
        },
        {
          id: 'deleting-your-account',
          title: 'Deleting your account',
          blocks: [
            { kind: 'text', text: 'Ask for it on your [account page](/account) or by email. Within one month we delete your account at Clerk, and what you saved and the other records of your account in our database. We keep only what the law tells us to keep or what we need to defend ourselves in court. Emails you sent us stay for the periods in [What we use and why](#what-we-use).' },
            { kind: 'text', text: 'Copies in backups last longer. Most are replaced within about 12 months, but some recovery copies can stay for more time. We use backups only to recover data and to test that recovery works. If we restore one to the site, we delete your data from it again.' },
          ],
        },
        {
          id: 'complaints',
          title: 'Complaints',
          blocks: [
            { kind: 'text', text: 'We would like the chance to put things right first, but you do not have to ask us. You can complain to the Portuguese data protection authority, Comissão Nacional de Proteção de Dados (CNPD), at Av. D. Carlos I, 134, 1.º, 1200-651 Lisboa, [geral@cnpd.pt](mailto:geral@cnpd.pt) or [cnpd.pt](https://www.cnpd.pt). You can also go to the authority of the EU country where you live or work.' },
          ],
        },
        {
          id: 'automated-decisions',
          title: 'Automated decisions',
          blocks: [
            { kind: 'text', text: 'We make no automated decisions about you that have legal or similarly serious effects. Our rankings and scores are about companies, not people, and are the same for every reader.' },
            { kind: 'text', text: 'Automatic checks can slow down or block visits that look like a robot or an attack. If that happens to you by mistake, write to us.' },
          ],
        },
        {
          id: 'children',
          title: 'Children',
          blocks: [
            { kind: 'text', text: 'Accounts are for people aged 18 or over. If you believe that someone younger has opened one, tell us and we will delete it.' },
          ],
        },
        {
          id: 'security',
          title: 'Security',
          blocks: [
            { kind: 'text', text: 'Connections to the site are encrypted. The daily backup of our database is encrypted before it leaves our server. No system is perfectly safe. If a breach puts you at high risk, we will tell you. To report a weakness, write to [{email}](mailto:{email}).' },
          ],
        },
        {
          id: 'changes',
          title: 'Changes to this policy',
          blocks: [
            { kind: 'text', text: 'The version and date are at the top. If we want to use your data for something new, we will say so here and email account holders before we start.' },
          ],
        },
      ],
    },
  ],
}
