import 'server-only'
import { flag, object, orNull, words } from './instruments/contract'
import { countryNamed } from './instruments/dependence-reader'
import { instrumentHref } from './instruments/href'

export type CompanyCountry = { code: string; name: string; /** Null where we have no page of it. */ href: string | null }

/** `homeCountry` or `listedCountry` of the ticker summary. Null when nobody knows it, when the backend does not send it, and for an answer that cannot be read: the page is whole without it. */
export function companyCountry(sent: unknown): CompanyCountry | null {
  if (sent === undefined || sent === null) return null
  try {
    const raw = object(sent, 'country'), code = words(raw.code, 'country.code'), page = orNull(object)(raw.page, 'country.page')
    const name = countryNamed(code) ?? (page && words(page.name, 'country.page.name'))
    if (!name) throw new Error(`No name for the country «${code}»`)
    const [kind, slug] = page ? words(page.id, 'country.page.id').split(':') : []
    if (page && (kind !== 'country' || !slug)) throw new Error('country.page.id')
    return { code, name, href: page && flag(page.hasPage, 'country.page.hasPage') ? instrumentHref('country', slug) : null }
  } catch (error) {
    console.error('[company-countries]', error instanceof Error ? error.message : error)
    return null
  }
}
