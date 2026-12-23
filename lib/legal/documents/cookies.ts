import type { LegalDocument } from '../types'

const HEAD = ['Name', 'What it does', 'How long it stays'] as const
const HEAD_PT = ['Nome', 'Para que serve', 'Quanto tempo fica'] as const

export const cookies: LegalDocument = {
  slug: 'cookies',
  title: 'Cookies and storage',
  description: 'What the site keeps on your device, what each item does and how long it stays.',
  pt: {
    title: 'Cookies e armazenamento',
    description: 'O que o site guarda no teu dispositivo, para que serve e quanto tempo fica.',
  },
  versions: [
    {
      version: '1.0',
      status: 'draft',
      effectiveDate: null,
      pt: {
        summary: [
          'O que guardamos serve para o início de sessão, para a segurança e para as funcionalidades do site.',
          'Alguns elementos de início de sessão e de segurança são guardados mesmo que não tenhas conta.',
          'Não há cookies de publicidade, e não medimos no teu navegador a forma como usas o site.',
          'Podes apagar tudo nas definições do navegador.',
        ],
        sections: [
          {
            id: 'what-this-covers',
            title: 'O que esta página abrange',
            blocks: [
              { kind: 'text', text: 'Um cookie é um pequeno texto que um site guarda no teu dispositivo. Os navegadores têm mais dois espaços para isto: o armazenamento local («local storage») e o armazenamento de sessão («session storage»). O armazenamento de sessão é esvaziado quando fechas o separador. Esta página enumera o que o nosso site guarda nos três.' },
            ],
          },
          {
            id: 'sign-in',
            title: 'Início de sessão',
            blocks: [
              { kind: 'text', text: 'Quem guarda estes elementos é a Clerk, a empresa que nos fornece o serviço de contas. O código dela é carregado em todas as páginas, para o site saber se tens a sessão iniciada. Mesmo que não tenhas conta, o teu navegador recebe `__client`, `__client_uat` e `__clerk_environment`.' },
              { kind: 'text', text: 'A Clerk lê estes elementos. Os cookies de vesconte.com chegam também ao nosso site, que está alojado na Vercel.' },
              {
                kind: 'table',
                caption: 'Guardados pela Clerk para o início de sessão',
                head: HEAD_PT,
                rows: [
                  ['`__client`', 'Cookie em clerk.vesconte.com. Contém um código que a Clerk dá a este navegador, para poder manter a tua sessão iniciada.', 'Até 10 anos'],
                  ['`__session`, e nomes que começam assim', 'Cookie que prova que tens a sessão iniciada. A prova que contém é renovada cerca de uma vez por minuto.', 'Até terminares a sessão, ou até 1 ano'],
                  ['`__client_uat`, e nomes que começam assim', 'Cookie que regista quando o estado da tua sessão mudou pela última vez. Contém 0 quando não tens a sessão iniciada.', 'Até 10 anos'],
                  ['`clerk_active_context`', 'Cookie que regista qual é a sessão em uso.', 'Até terminares a sessão ou fechares o navegador'],
                  ['`__clerk_handshake`, `__clerk_redirect_count`, `__refresh` e semelhantes', 'Cookies usados enquanto uma sessão é renovada.', 'Alguns segundos, ou enquanto tens a sessão iniciada'],
                  ['`__clerk_environment`', 'Armazenamento local. Uma cópia das definições públicas do formulário de início de sessão.', 'Renovada quando o site carrega. Deixa de ser usada ao fim de 24 horas, mas pode ficar até a apagares'],
                  ['Nomes que começam por `__clerk_password_confirmation_error`', 'Armazenamento local. Regista que uma sessão terminou enquanto confirmavas a palavra-passe.', 'Deixa de ser usado ao fim de 5 minutos, mas pode ficar até voltares a iniciar sessão'],
                ],
              },
              { kind: 'text', text: 'Estes são os prazos mais longos que a Clerk pede. O teu navegador pode encurtá-los. O Chrome, por exemplo, não guarda nenhum cookie durante mais de [400 dias](https://developer.chrome.com/blog/cookie-max-age-expires) sem ser renovado.' },
            ],
          },
          {
            id: 'security',
            title: 'Segurança',
            blocks: [
              {
                kind: 'table',
                caption: 'Usados para proteger o site do tráfego automático',
                head: HEAD_PT,
                rows: [
                  ['`__cf_bm`', 'Cookie da Cloudflare em clerk.vesconte.com, o endereço da Clerk no nosso site. Ajuda a distinguir pessoas de robôs.', '30 minutos'],
                  ['`_cfuvid`', 'Cookie da Cloudflare em clerk.vesconte.com. Distingue visitantes que partilham um endereço de internet.', 'Até fechares o navegador'],
                  ['Verificação na abertura de conta', 'O Turnstile, da Cloudflare, lê dados técnicos do teu navegador para verificar que é uma pessoa a abrir a conta.', 'Durante a abertura da conta'],
                  ['Verificação de visitantes', 'A Vercel, a empresa que aloja o site, mostra a alguns visitantes uma verificação rápida. Depois, o navegador lembra-se de que a passaste.', '1 hora'],
                ],
              },
            ],
          },
          {
            id: 'features',
            title: 'Funcionalidades que usas',
            blocks: [
              { kind: 'text', text: 'Estes elementos ficam só no teu navegador, e nós não temos nenhuma cópia. Em dois casos, o site envia-nos parte de um deles para obter uma resposta do nosso servidor:' },
              {
                kind: 'list',
                items: [
                  'Uma página de classificação de empresas pode pedir os dados da última empresa das tuas pesquisas recentes.',
                  'Quando abres, comparas ou testas um grupo ou uma vista que guardaste, o site envia as empresas e as definições de que precisa. Os nomes e as notas não são enviados.',
                ],
              },
              {
                kind: 'table',
                caption: 'Guardados pela Vesconte',
                head: HEAD_PT,
                rows: [
                  ['`atlas_groups_v1`', 'Armazenamento local. Os grupos que crias na página Correlation (correlação entre empresas).', 'Até os apagares'],
                  ['`atlas_notebook_v1`', 'Armazenamento local. As vistas e as notas que guardas na página Correlation.', 'Até as apagares'],
                  ['`spy_recent_tickers_v1`, `spy_recent_tickers_saved_v1`', 'Armazenamento local. Os últimos seis resultados que abriste na pesquisa e a data do último.', 'Até à tua primeira visita depois de 90 dias sem uma nova escolha'],
                  ['`spy_ticker_index_v1`', 'Armazenamento de sessão. Uma cópia da lista pública de empresas, para a pesquisa responder logo.', 'Até fechares o separador'],
                  ['`vesconte:retry-feedback`', 'Armazenamento de sessão. Regista que carregaste em Retry (tentar de novo), para a página poder dizer se resultou.', 'Até a mensagem aparecer ou fechares o separador'],
                  ['`vesconte:header-backdrop`, `vesconte:header-backdrop-slow`', 'Armazenamento de sessão. Desliga um efeito visual em dispositivos mais lentos.', 'Até fechares o separador'],
                  ['`vesconte.ticker-identity-node-2`', 'Armazenamento de sessão. A posição de um pequeno desenho no topo das páginas das empresas, para uma animação acabar no sítio certo.', 'Até fechares o separador'],
                ],
              },
              { kind: 'text', text: 'O teu navegador pode apagar o armazenamento local mais cedo. O Safari, por exemplo, pode fazê-lo ao fim de [sete dias de uso](https://webkit.org/blog/10218/full-third-party-cookie-blocking-and-more/) em que não cliques, toques nem escrevas no nosso site. Guarda uma cópia das notas que são importantes para ti.' },
            ],
          },
          {
            id: 'what-we-do-not-use',
            title: 'O que não usamos',
            blocks: [
              {
                kind: 'list',
                items: [
                  'Cookies ou píxeis de publicidade.',
                  'Ferramentas de análise que guardam um identificador no teu navegador.',
                  'Gravações do teu ecrã, do rato ou do que escreves.',
                  'Botões de redes sociais que comunicam a tua visita.',
                ],
              },
              { kind: 'text', text: 'As versões anteriores do site guardavam números aleatórios no armazenamento local para registar visitas e cliques. Agora, o site apaga-os quando voltares a abrir uma página. Outros elementos de versões anteriores podem ficar até os apagares no navegador.' },
              { kind: 'text', text: 'Se um dia quisermos medir o uso do site no teu navegador, perguntamos-te primeiro. Recusar será tão fácil como aceitar, e o site funcionará da mesma forma.' },
            ],
          },
          {
            id: 'your-control',
            title: 'O que podes controlar',
            blocks: [
              { kind: 'text', text: 'Podes ver e apagar estes elementos nas definições do navegador, normalmente em privacidade ou dados de sites. Se apagares os cookies de início de sessão, a tua sessão termina. Se apagares os elementos da página Correlation, perdes os teus grupos e notas, porque não temos nenhuma cópia.' },
              { kind: 'text', text: 'Se bloqueares todos os cookies, não consegues iniciar sessão. A maioria das páginas públicas deve abrir na mesma, mas a verificação de visitantes pode travar-te.' },
            ],
          },
          {
            id: 'other-sites',
            title: 'Outros sites',
            blocks: [
              { kind: 'text', text: 'Quando segues uma ligação para outro site, esse site aplica as suas próprias regras. A forma como usamos dados pessoais está na [Política de privacidade](/pt/legal/privacy).' },
            ],
          },
          {
            id: 'changes-and-contact',
            title: 'Alterações e contacto',
            blocks: [
              { kind: 'text', text: 'Quando acrescentamos, retiramos ou alteramos um elemento, atualizamos esta página, a versão e a data. Fazemos o mesmo quando sabemos que um fornecedor alterou um dos seus. Se tiveres perguntas, escreve para [{email}](mailto:{email}).' },
            ],
          },
        ],
      },
      summary: [
        'What we keep serves sign-in, security and the features of the site.',
        'Some items for sign-in and security are set even if you have no account.',
        'There are no advertising cookies, and we do not measure how you use the site in your browser.',
        'You can clear everything in your browser settings.',
      ],
      sections: [
        {
          id: 'what-this-covers',
          title: 'What this covers',
          blocks: [
            { kind: 'text', text: 'A cookie is a small piece of text that a site keeps on your device. Browsers have two more places for this, called local storage and session storage. Session storage is emptied when you close the tab. This page lists what our site keeps in all three.' },
          ],
        },
        {
          id: 'sign-in',
          title: 'Sign-in',
          blocks: [
            { kind: 'text', text: 'Clerk, our account provider, sets these items. Its code loads on every page so that the site knows whether you are signed in. If you have no account, your browser still receives `__client`, `__client_uat` and `__clerk_environment`.' },
            { kind: 'text', text: 'Clerk reads these items. The cookies on vesconte.com also reach our site, which Vercel hosts.' },
            {
              kind: 'table',
              caption: 'Set by Clerk for sign-in',
              head: HEAD,
              rows: [
                ['`__client`', 'Cookie on clerk.vesconte.com. It holds a code that Clerk gives this browser, so that it can keep you signed in.', 'Up to 10 years'],
                ['`__session`, and names that start with it', 'Cookie that proves you are signed in. The proof inside it is renewed about once a minute.', 'Until you sign out, or up to 1 year'],
                ['`__client_uat`, and names that start with it', 'Cookie that records when your sign-in last changed. It holds 0 when you are signed out.', 'Up to 10 years'],
                ['`clerk_active_context`', 'Cookie that records which sign-in is in use.', 'Until you sign out or close the browser'],
                ['`__clerk_handshake`, `__clerk_redirect_count`, `__refresh` and similar', 'Cookies used while a sign-in is renewed.', 'A few seconds, or while you are signed in'],
                ['`__clerk_environment`', 'Local storage. A copy of the sign-in form’s public settings.', 'Renewed when the site loads. Not used after 24 hours, but can stay until you clear it'],
                ['Names that start with `__clerk_password_confirmation_error`', 'Local storage. Records that a sign-in ended while you were confirming your password.', 'Not used after 5 minutes, but can stay until you next sign in'],
              ],
            },
            { kind: 'text', text: 'These are the longest periods that Clerk asks for. Your browser can end them sooner. Chrome, for example, keeps no cookie for more than [400 days](https://developer.chrome.com/blog/cookie-max-age-expires) unless it is renewed.' },
          ],
        },
        {
          id: 'security',
          title: 'Security',
          blocks: [
            {
              kind: 'table',
              caption: 'Used to protect the site from automated traffic',
              head: HEAD,
              rows: [
                ['`__cf_bm`', 'Cookie set by Cloudflare on clerk.vesconte.com, Clerk’s address on our site. It helps to tell people from robots.', '30 minutes'],
                ['`_cfuvid`', 'Cookie set by Cloudflare on clerk.vesconte.com. It tells apart visitors who share an internet address.', 'Until you close the browser'],
                ['Sign-up check', 'Cloudflare Turnstile reads technical details of your browser to check that a person is opening the account.', 'During sign-up'],
                ['Visitor check', 'Vercel, our hosting provider, shows some visitors a short check. The browser then remembers that you passed.', '1 hour'],
              ],
            },
          ],
        },
        {
          id: 'features',
          title: 'Features you use',
          blocks: [
            { kind: 'text', text: 'These items are kept only in your browser, and we hold no copy. In two cases the site sends us part of one, to get an answer from our server:' },
            {
              kind: 'list',
              items: [
                'A ranking page may ask for the last company in your recent searches.',
                'When you open, compare or test a saved group or view, the site sends the companies and settings it needs. Names and notes are not sent.',
              ],
            },
            {
              kind: 'table',
              caption: 'Set by Vesconte',
              head: HEAD,
              rows: [
                ['`atlas_groups_v1`', 'Local storage. The groups you create on the Correlation page.', 'Until you delete them'],
                ['`atlas_notebook_v1`', 'Local storage. The views and notes you save on the Correlation page.', 'Until you delete them'],
                ['`spy_recent_tickers_v1`, `spy_recent_tickers_saved_v1`', 'Local storage. The last six results you opened from search, and the date of the last one.', 'Until your first visit after 90 days without a new pick'],
                ['`spy_ticker_index_v1`', 'Session storage. A copy of the public list of companies, so that search answers at once.', 'Until you close the tab'],
                ['`vesconte:retry-feedback`', 'Session storage. Remembers that you pressed Retry, so the page can say whether it worked.', 'Until the message is shown or you close the tab'],
                ['`vesconte:header-backdrop`, `vesconte:header-backdrop-slow`', 'Session storage. Turns off a visual effect on slower devices.', 'Until you close the tab'],
                ['`vesconte.ticker-identity-node-2`', 'Session storage. The position of a small drawing at the top of company pages, so that an animation ends in the right place.', 'Until you close the tab'],
              ],
            },
            { kind: 'text', text: 'Your browser can delete local storage sooner. Safari, for example, can do it after [seven days of use](https://webkit.org/blog/10218/full-third-party-cookie-blocking-and-more/) in which you do not click, tap or type on our site. Keep a copy of any note that matters to you.' },
          ],
        },
        {
          id: 'what-we-do-not-use',
          title: 'What we do not use',
          blocks: [
            {
              kind: 'list',
              items: [
                'Advertising cookies or pixels.',
                'Analytics that keep an identifier in your browser.',
                'Recordings of your screen, mouse or typing.',
                'Social network buttons that report your visit.',
              ],
            },
            { kind: 'text', text: 'Earlier versions of the site kept random numbers in local storage to record visits and clicks. The site now deletes them the next time you open a page. Other items from earlier versions can stay until you clear them in your browser.' },
            { kind: 'text', text: 'If we ever want to measure use in your browser, we will ask first. Saying no will be as easy as saying yes, and the site will work the same.' },
          ],
        },
        {
          id: 'your-control',
          title: 'Your control',
          blocks: [
            { kind: 'text', text: 'You can see and delete these items in your browser settings, usually under privacy or site data. If you delete the sign-in cookies, you will be signed out. If you delete the Correlation items, your groups and notes are lost, because we hold no copy.' },
            { kind: 'text', text: 'If you block all cookies, you cannot sign in. Most public pages should still open, but the visitor check may stop you.' },
          ],
        },
        {
          id: 'other-sites',
          title: 'Other sites',
          blocks: [
            { kind: 'text', text: 'When you follow a link to another site, that site applies its own rules. How we use personal data is in the [Privacy policy](/legal/privacy).' },
          ],
        },
        {
          id: 'changes-and-contact',
          title: 'Changes and contact',
          blocks: [
            { kind: 'text', text: 'When we add, remove or change an item, we update this page, its version and its date. We do the same when we learn that a supplier has changed one of theirs. Questions go to [{email}](mailto:{email}).' },
          ],
        },
      ],
    },
  ],
}
