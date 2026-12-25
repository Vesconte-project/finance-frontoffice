import { legalEntityIn, readLegalEntity } from './entity'
import { legalPath, openLegalDocument } from './index'
import { disclosures } from './documents/disclosures'

/** What a ranking says about its maker: the person responsible, and the page with the full statement. */
export type ResearchDisclosure = { author: string | null; href: string | null }

/** Server only: it reads private variables. Both are null while the disclosures page is closed. */
export function researchDisclosure(env: Readonly<Record<string, string | undefined>> = process.env): ResearchDisclosure {
  if (!openLegalDocument(disclosures, env)) return { author: null, href: null }
  const read = readLegalEntity(env)
  return { author: ('entity' in read && legalEntityIn(read.entity, 'en').author) || null, href: legalPath(disclosures.slug) }
}
