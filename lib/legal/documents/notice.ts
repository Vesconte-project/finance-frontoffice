import type { LegalDocument } from '../types'

export const notice: LegalDocument = {
  slug: 'notice',
  title: 'Legal notice',
  description: 'Who runs Vesconte and how to reach them.',
  pt: {
    title: 'Informação legal',
    description: 'Quem gere a Vesconte e como nos podes contactar.',
  },
  versions: [
    {
      version: '1.0',
      status: 'draft',
      effectiveDate: null,
      pt: {
        summary: [],
        sections: [
          {
            id: 'operator',
            title: 'Quem gere este site',
            blocks: [
              {
                kind: 'table',
                caption: 'Responsável por vesconte.com',
                head: ['Elemento', 'Informação'],
                rows: [
                  ['Nome', '{operator}'],
                  ['Forma jurídica', '{legalForm}'],
                  ['Morada', '{address}'],
                  ['Número de identificação fiscal (NIF)', '{taxId}'],
                  ['Registo comercial', '{registry}'],
                  ['Email', '[{email}](mailto:{email})'],
                  ['Telefone', '{phone} (chamada para a rede móvel nacional)'],
                ],
              },
              { kind: 'text', text: 'Vesconte é o nome deste site e deste produto. A pessoa ou empresa indicada acima é responsável por eles.' },
            ],
          },
          {
            id: 'contact',
            title: 'Como nos contactar',
            blocks: [
              { kind: 'text', text: 'Escreve para [{email}](mailto:{email}), em português ou em inglês. Quem lê e responde é uma pessoa.' },
              { kind: 'text', text: 'O mesmo endereço, nas mesmas línguas, é o nosso ponto de contacto para o Regulamento dos Serviços Digitais, o Regulamento (UE) 2022/2065. Serve os utilizadores do site (artigo 12.º). Serve também as autoridades nacionais, a Comissão Europeia e o Comité Europeu dos Serviços Digitais (artigo 11.º).' },
              { kind: 'text', text: 'Se achares que alguma coisa neste site é ilegal, envia-nos o endereço da página e explica porquê. Diz também que, tanto quanto sabes, o que escreves é verdade. Se quiseres resposta, indica o teu nome e o teu endereço de email. Nesse caso, confirmamos que recebemos a mensagem e dizemos-te o que decidimos, porquê e como podes contestar a decisão.' },
              { kind: 'text', text: 'Se encontrares uma falha de segurança, diz-nos onde está e como a podemos ver. Pedimos-te que não abras dados de outras pessoas e que nos dês tempo para a corrigir antes de a publicares.' },
            ],
          },
          {
            id: 'figures',
            title: 'Quem responde pelos números',
            blocks: [
              { kind: 'text', text: 'A pessoa ou empresa indicada acima é responsável pela forma como este site escolhe, calcula e mostra os números. A página [Sobre os números](/pt/legal/disclosures) explica o que são, o que depende de escolhas nossas e que interesses temos.' },
            ],
          },
          {
            id: 'complaints',
            title: 'Reclamações e litígios',
            blocks: [
              {
                kind: 'table',
                caption: 'Onde reclamar ou resolver um litígio',
                head: ['Via', 'Onde'],
                rows: [
                  ['Nós', '[{email}](mailto:{email})'],
                  ['Livro de reclamações eletrónico oficial', '[Livro de Reclamações](https://www.livroreclamacoes.pt/inicio)'],
                  ['Centro de arbitragem de conflitos de consumo', '{disputeCentre}'],
                ],
              },
              { kind: 'text', text: 'Respondemos às reclamações no prazo de 15 dias úteis. Não tens de nos escrever antes de usares outra via. Os [Termos de serviço](/pt/legal/terms#complaints) explicam a arbitragem para consumidores.' },
            ],
          },
          {
            id: 'supervisory-bodies',
            title: 'Autoridades',
            blocks: [
              {
                kind: 'table',
                caption: 'Autoridades portuguesas, por assunto',
                head: ['Assunto', 'Autoridade', 'Site'],
                rows: [
                  ['Direitos dos consumidores', 'Autoridade de Segurança Alimentar e Económica (ASAE)', '[asae.gov.pt](https://www.asae.gov.pt)'],
                  ['Serviços online', 'Autoridade Nacional de Comunicações (ANACOM)', '[anacom.pt](https://www.anacom.pt)'],
                  ['Dados pessoais', 'Comissão Nacional de Proteção de Dados (CNPD)', '[cnpd.pt](https://www.cnpd.pt)'],
                ],
              },
              { kind: 'text', text: 'Estas autoridades verificam se a lei é cumprida. Não analisaram nem aprovaram a Vesconte.' },
            ],
          },
          {
            id: 'use-of-details',
            title: 'Uso destes dados',
            blocks: [
              { kind: 'text', text: 'Estes dados são publicados para que os leitores possam identificar e contactar quem gere o site. Não aceitamos que sejam usados para publicidade nem em listas de envio.' },
            ],
          },
          {
            id: 'documents',
            title: 'Outros documentos',
            blocks: [
              { kind: 'text', text: 'Todos os outros documentos estão na página [Documentos legais](/pt/legal).' },
            ],
          },
        ],
      },
      summary: [],
      sections: [
        {
          id: 'operator',
          title: 'Who runs this site',
          blocks: [
            {
              kind: 'table',
              caption: 'Operator of vesconte.com',
              head: ['Detail', 'Value'],
              rows: [
                ['Name', '{operator}'],
                ['Legal form', '{legalForm}'],
                ['Address', '{address}'],
                ['Tax number (NIF)', '{taxId}'],
                ['Business registry', '{registry}'],
                ['Email', '[{email}](mailto:{email})'],
                ['Phone', '{phone} (call to the Portuguese national mobile network)'],
              ],
            },
            { kind: 'text', text: 'Vesconte is the name of this website and product. The person or company named above is responsible for it.' },
          ],
        },
        {
          id: 'contact',
          title: 'How to reach us',
          blocks: [
            { kind: 'text', text: 'Write to [{email}](mailto:{email}) in Portuguese or English. A person reads and answers.' },
            { kind: 'text', text: 'The same address, in the same languages, is our contact point for the Digital Services Act, Regulation (EU) 2022/2065. It is for users of the site (article 12). It is also for national authorities, the European Commission and the European Board for Digital Services (article 11).' },
            { kind: 'text', text: 'If you think something on this site is illegal, send us the address of the page and explain why. Say too that what you write is true as far as you know. If you want an answer, add your name and email address. We will then confirm that we received your message and tell you what we decide, why, and how you can contest it.' },
            { kind: 'text', text: 'If you find a security weakness, tell us where it is and how to see it. Please do not open other people’s data, and give us time to fix it before you publish it.' },
          ],
        },
        {
          id: 'figures',
          title: 'Who answers for the figures',
          blocks: [
            { kind: 'text', text: 'The person or company named above is responsible for how this site chooses, calculates and shows its figures. [About the figures](/legal/disclosures) explains what they are, what is our judgement and which interests we have.' },
          ],
        },
        {
          id: 'complaints',
          title: 'Complaints and disputes',
          blocks: [
            {
              kind: 'table',
              caption: 'Where to complain or settle a dispute',
              head: ['Route', 'Where'],
              rows: [
                ['Us', '[{email}](mailto:{email})'],
                ['Official Portuguese complaints book', '[Livro de Reclamações](https://www.livroreclamacoes.pt/inicio)'],
                ['Consumer arbitration centre', '{disputeCentre}'],
              ],
            },
            { kind: 'text', text: 'We answer complaints within 15 working days. You do not have to write to us before you use another route. The [Terms of service](/legal/terms#complaints) explain arbitration for consumers.' },
          ],
        },
        {
          id: 'supervisory-bodies',
          title: 'Authorities',
          blocks: [
            {
              kind: 'table',
              caption: 'Portuguese authorities, by subject',
              head: ['Subject', 'Authority', 'Website'],
              rows: [
                ['Consumer rights', 'Autoridade de Segurança Alimentar e Económica (ASAE)', '[asae.gov.pt](https://www.asae.gov.pt)'],
                ['Online services', 'Autoridade Nacional de Comunicações (ANACOM)', '[anacom.pt](https://www.anacom.pt)'],
                ['Personal data', 'Comissão Nacional de Proteção de Dados (CNPD)', '[cnpd.pt](https://www.cnpd.pt)'],
              ],
            },
            { kind: 'text', text: 'These authorities check that the law is followed. They have not reviewed or approved Vesconte.' },
          ],
        },
        {
          id: 'use-of-details',
          title: 'Use of these details',
          blocks: [
            { kind: 'text', text: 'These details are published so that readers can identify and contact the operator. We do not agree to their use for advertising or in mailing lists.' },
          ],
        },
        {
          id: 'documents',
          title: 'Other documents',
          blocks: [
            { kind: 'text', text: 'All the other documents are on the [Legal page](/legal).' },
          ],
        },
      ],
    },
  ],
}
