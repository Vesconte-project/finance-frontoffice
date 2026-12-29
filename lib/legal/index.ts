import { CONTACT_EMAIL } from '../../components/marketing/site-config'
import { IDENTITY_TOKENS, LEGAL_TOKENS, OPTIONAL_TOKENS, legalEntityIn, readLegalEntity, type LegalEntity } from './entity'
import { cookies } from './documents/cookies'
import { dataSources } from './documents/data-sources'
import { disclosures } from './documents/disclosures'
import { notice } from './documents/notice'
import { privacy } from './documents/privacy'
import { terms } from './documents/terms'
import type { LegalBlock, LegalBody, LegalDocument, LegalLanguage, LegalSection, LegalVersion } from './types'

export type { LegalBlock, LegalBody, LegalDocument, LegalLanguage, LegalSection, LegalVersion } from './types'

type Env = Readonly<Record<string, string | undefined>>

/** Every legal document, in the order the footer and /legal list them. */
export const LEGAL_DOCUMENTS: readonly LegalDocument[] = [terms, privacy, cookies, disclosures, dataSources, notice]

/** What a page draws: the version in force, with the operator's details filled in. */
export type OpenLegalDocument = {
  slug: LegalDocument['slug']
  language: LegalLanguage
  /** The languages this version exists in, for the switch at the top of the page. */
  languages: LegalLanguage[]
  title: string
  description: string
  version: string
  draft: boolean
  effectiveDate: string | null
  summary: string[]
  sections: LegalSection[]
}

/** `/legal/terms`, `/pt/legal/terms`; without a document, the page that lists them. */
export function legalPath(slug?: string, language: LegalLanguage = 'en'): string {
  return `${language === 'pt' ? '/pt' : ''}/legal${slug ? `/${slug}` : ''}`
}

const TOKEN = /\{([a-zA-Z]+)\}/g

/** Fills `{token}`s. An unknown one throws, so a typing mistake fails the build and not the reader. */
export function fillLegalText(text: string, entity: LegalEntity): string {
  const values: Record<string, string> = { ...entity, email: CONTACT_EMAIL }
  return text.replace(TOKEN, (_, token: string) => {
    const value = values[token]
    if (value === undefined) throw new Error(`Unknown token {${token}} in a legal document`)
    return value
  })
}

/** Fills one block. A paragraph, list item or table row that uses an absent optional detail is left out. */
function fillBlock(block: LegalBlock, entity: LegalEntity): LegalBlock[] {
  const fill = (text: string) => fillLegalText(text, entity)
  const known = (text: string) => !OPTIONAL_TOKENS.some((token) => entity[token] === '' && text.includes(`{${token}}`))
  if (block.kind === 'text') return known(block.text) ? [{ ...block, text: fill(block.text) }] : []
  if (block.kind === 'list') return [{ ...block, items: block.items.filter(known).map(fill) }]
  return [{ ...block, rows: block.rows.filter((row) => row.every(known)).map((row) => row.map(fill)) }]
}

/** Every string a reader sees in one body of text. */
export function legalStrings(body: LegalBody): string[] {
  return [
    ...body.summary,
    ...body.sections.flatMap(({ title, blocks }) => [
      title,
      ...blocks.flatMap((block) => {
        if (block.kind === 'text') return [block.text]
        if (block.kind === 'list') return [...block.items]
        return [block.caption, ...block.head, ...block.rows.flat()]
      }),
    ]),
  ]
}

/** Whether a version prints the operator's name, tax number, address or registry entry. */
export function printsIdentity(version: LegalVersion): boolean {
  const text = legalStrings(version).join('\n')
  return IDENTITY_TOKENS.some((token) => text.includes(`{${token}}`))
}

/**
 * The version readers may open now, or null.
 *
 * Production needs both halves: a version marked `published` and the operator's details in the
 * environment. Without either the page is a 404 and nothing links to it, because a legal page
 * with a blank where the name should be is worse than none. Everywhere else the newest version
 * opens, with stand-ins for missing details.
 */
export function openLegalDocument(document: LegalDocument, env: Env = process.env, language: LegalLanguage = 'en'): OpenLegalDocument | null {
  const production = env.VERCEL_ENV === 'production'
  const version = production ? document.versions.find(({ status }) => status === 'published') : document.versions[0]
  const body = language === 'pt' ? version?.pt : version
  if (!version || !body) return null
  const read = readLegalEntity(env)
  if (production && 'missing' in read) return null
  const entity = legalEntityIn('entity' in read ? read.entity : LEGAL_TOKENS, language)
  const { title, description } = language === 'pt' ? document.pt : document
  return {
    slug: document.slug,
    language,
    languages: version.pt ? ['en', 'pt'] : ['en'],
    title,
    description,
    version: version.version,
    draft: version.status === 'draft' || 'missing' in read,
    effectiveDate: version.effectiveDate,
    summary: body.summary.map((line) => fillLegalText(line, entity)),
    sections: body.sections.map((section) => ({ ...section, blocks: section.blocks.flatMap((block) => fillBlock(block, entity)) })),
  }
}

/** The documents a reader can open now. The footer, the pages and the sign-up line all ask here. */
export function openLegalDocuments(env: Env = process.env, language: LegalLanguage = 'en'): OpenLegalDocument[] {
  return LEGAL_DOCUMENTS.flatMap((document) => openLegalDocument(document, env, language) ?? [])
}

/** Whether search engines may read a document: published, and without anyone's name or address in it. */
export function legalIsSearchable(slug: LegalDocument['slug'], env: Env = process.env): boolean {
  const version = LEGAL_DOCUMENTS.find((document) => document.slug === slug)?.versions.find(({ status }) => status === 'published')
  return version !== undefined && 'entity' in readLegalEntity(env) && !printsIdentity(version)
}

/** The legal pages for the sitemap and robots.txt, in both languages. */
export function searchableLegalPaths(env: Env = process.env): string[] {
  const slugs = LEGAL_DOCUMENTS.filter(({ slug }) => legalIsSearchable(slug, env)).map(({ slug }) => slug)
  if (slugs.length === 0) return []
  return (['en', 'pt'] as const).flatMap((language) => [legalPath(undefined, language), ...slugs.map((slug) => legalPath(slug, language))])
}
