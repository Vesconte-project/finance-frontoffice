import type { LegalLanguage } from './types'

/** The words of the page around a legal document, in the document's language. */
export const LEGAL_PAGE_WORDS = {
  en: {
    list: 'Legal',
    listDescription: 'The documents that govern Vesconte, in one place.',
    version: 'Version',
    since: 'In force since',
    draft: 'Draft for review. Not in force.',
    all: 'All legal documents',
    contents: 'On this page',
    summary: 'In short',
    language: 'English',
    languages: 'Language',
  },
  pt: {
    list: 'Documentos legais',
    listDescription: 'Os documentos que regem a Vesconte, num só sítio.',
    version: 'Versão',
    since: 'Em vigor desde',
    draft: 'Rascunho para revisão. Ainda não está em vigor.',
    all: 'Todos os documentos legais',
    contents: 'Nesta página',
    summary: 'Em resumo',
    language: 'Português',
    languages: 'Idioma',
  },
} as const satisfies Record<LegalLanguage, Record<string, string>>

/** Portugal's official complaints book. Every page of a business open to consumers must lead to it. */
export const COMPLAINTS_BOOK_URL = 'https://www.livroreclamacoes.pt/inicio'
