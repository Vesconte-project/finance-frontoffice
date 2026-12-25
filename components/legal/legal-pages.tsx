import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import LegalDocument from '@/components/legal/LegalDocument'
import LegalHub from '@/components/legal/LegalHub'
import { legalIsSearchable, legalPath, openLegalDocuments, type LegalLanguage } from '@/lib/legal'
import { LEGAL_PAGE_WORDS } from '@/lib/legal/page-words'
import { brandedTitle } from '@/lib/page-title'

/** What `/legal` and `/pt/legal` share. The route files only say which language they are. */
export type LegalParams = { params: Promise<{ document: string }> }

const openLanguages = (): LegalLanguage[] => (['en', 'pt'] as const).filter((language) => openLegalDocuments(process.env, language).length > 0)

const alternates = (languages: readonly LegalLanguage[], language: LegalLanguage, slug?: string): Metadata['alternates'] => ({
  canonical: legalPath(slug, language),
  ...(languages.length > 1 ? { languages: Object.fromEntries(languages.map((option) => [option, legalPath(slug, option)])) } : {}),
})

export const legalParams = (language: LegalLanguage) => openLegalDocuments(process.env, language).map(({ slug }) => ({ document: slug }))

export const legalHubOpen = (language: LegalLanguage) => openLanguages().includes(language)

export function legalHubMetadata(language: LegalLanguage): Metadata {
  const { list, listDescription: description } = LEGAL_PAGE_WORDS[language]
  return {
    description,
    alternates: alternates(openLanguages(), language),
    openGraph: { type: 'website', url: legalPath(undefined, language), title: brandedTitle(list), description },
  }
}

export function LegalHubPage({ language }: { language: LegalLanguage }) {
  const documents = openLegalDocuments(process.env, language)
  if (documents.length === 0) notFound()
  return <LegalHub documents={documents} language={language} languages={openLanguages()} />
}

async function find({ params }: LegalParams, language: LegalLanguage) {
  const { document: slug } = await params
  return openLegalDocuments(process.env, language).find((document) => document.slug === slug)
}

export async function legalDocumentMetadata(props: LegalParams, language: LegalLanguage): Promise<Metadata> {
  const document = await find(props, language)
  if (!document) return { title: LEGAL_PAGE_WORDS[language].list }
  const { slug, title, description, languages } = document
  return {
    title,
    description,
    alternates: alternates(languages, language, slug),
    openGraph: { type: 'article', url: legalPath(slug, language), title: brandedTitle(title), description },
    // A page with the operator's name or address in it stays out of search results.
    ...(legalIsSearchable(slug) ? {} : { robots: { index: false, follow: false, noarchive: true, nosnippet: true } }),
  }
}

export async function LegalDocumentPage({ language, ...props }: LegalParams & { language: LegalLanguage }) {
  const document = await find(props, language)
  if (!document) notFound()
  return <LegalDocument document={document} />
}
