/**
 * Who runs the site, for the legal documents.
 *
 * The values are personal data, and this repository is public, so they live only in private
 * server variables (`.env.example`, "Legal pages"). Never write them in code, tests, fixtures
 * or screenshots, and never give them a `NEXT_PUBLIC_` name.
 */
type Env = Readonly<Record<string, string | undefined>>

/** The tokens a document may use, and what a preview shows where the real value would be. */
export const LEGAL_TOKENS = {
  operator: '[Full legal name]',
  legalForm: '[Sole trader or company]',
  taxId: '[Tax number]',
  address: '[Postal address]',
  registry: '[Registry and number]',
  phone: '[Phone number]',
  disputeCentre: '[Consumer arbitration centre and its website]',
  author: '[Full name, job title]',
} as const

/** Details the site can open without. A line that uses one is left out while it has no value. */
export const OPTIONAL_TOKENS: readonly LegalToken[] = ['phone', 'author']

export type LegalToken = keyof typeof LEGAL_TOKENS
export type LegalEntity = Readonly<Record<LegalToken, string>>

/** Tokens that identify a person. A document that prints one is kept out of search engines. */
export const IDENTITY_TOKENS = ['operator', 'taxId', 'address', 'registry', 'phone', 'author'] as const satisfies readonly LegalToken[]

const VARIABLES: Record<LegalToken, string> = {
  operator: 'LEGAL_OPERATOR_NAME',
  legalForm: 'LEGAL_OPERATOR_FORM',
  taxId: 'LEGAL_OPERATOR_TAX_ID',
  address: 'LEGAL_OPERATOR_ADDRESS',
  registry: 'LEGAL_OPERATOR_REGISTRY',
  phone: 'LEGAL_OPERATOR_PHONE',
  disputeCentre: 'LEGAL_DISPUTE_CENTRE',
  author: 'LEGAL_RESEARCH_AUTHOR',
}

/** The operator's details, or the names of the variables still missing. */
export function readLegalEntity(env: Env = process.env): { entity: LegalEntity } | { missing: string[] } {
  const entries = (Object.keys(VARIABLES) as LegalToken[]).map((token) => [token, env[VARIABLES[token]]?.trim() ?? ''] as const)
  const missing = entries.filter(([token, value]) => value === '' && !OPTIONAL_TOKENS.includes(token)).map(([token]) => VARIABLES[token])
  return missing.length > 0 ? { missing } : { entity: Object.fromEntries(entries) as LegalEntity }
}

/** The details as one page prints them. A value may hold both languages, as «Português | English». */
export function legalEntityIn(entity: LegalEntity, language: 'en' | 'pt'): LegalEntity {
  const inLanguage = (value: string) => {
    const [pt, en = pt] = value.split(' | ')
    return language === 'pt' ? pt : en
  }
  return Object.fromEntries(Object.entries(entity).map(([token, value]) => [token, inLanguage(value)])) as LegalEntity
}
