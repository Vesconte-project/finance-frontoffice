/**
 * The shape of a legal document. Text is written once, in `lib/legal/documents/`, and the page,
 * its contents list, the footer, the sitemap and the tests all read it from there.
 *
 * Inline text knows two things only: a link, `[label](/legal/privacy)`, and a token such as
 * `{email}`, filled from `lib/legal/entity.ts` (`fillLegalText` throws on an unknown one).
 */
export type LegalBlock =
  | { kind: 'text'; text: string }
  | { kind: 'list'; items: readonly string[] }
  | { kind: 'table'; caption: string; head: readonly string[]; rows: readonly (readonly string[])[] }

/** Ids are written by hand, so rewording a title never breaks a link to its section. */
export type LegalSection = { id: string; title: string; blocks: readonly LegalBlock[] }

export type LegalBody = {
  /** The "In short" lines. The full text prevails, so they may never say more than it does. */
  summary: readonly string[]
  sections: readonly LegalSection[]
}

/** The English body sits on the version itself, the Portuguese one under `pt`. */
export type LegalVersion = LegalBody & {
  version: string
  /** A draft opens in development and previews; Vercel Production serves only `published`. */
  status: 'draft' | 'published'
  /** YYYY-MM-DD. Required to publish. */
  effectiveDate: string | null
  /**
   * The same text in Portuguese: same section ids, same blocks, same rows. Required to publish,
   * because readers in Portugal must have the contract in Portuguese.
   */
  pt: LegalBody | null
}

export type LegalLanguage = 'en' | 'pt'

export type LegalSlug = 'terms' | 'privacy' | 'cookies' | 'disclosures' | 'data-sources' | 'notice'

export type LegalDocument = {
  slug: LegalSlug
  title: string
  /** The line under the title on /legal, and the page's description for search engines. */
  description: string
  pt: { title: string; description: string }
  /** Newest first. The text of a published version never changes: a change is a new version. */
  versions: readonly LegalVersion[]
}
