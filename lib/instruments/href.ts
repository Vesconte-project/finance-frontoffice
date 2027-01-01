import { tabHref } from '../research-tabs'
import { INSTRUMENT_KINDS, type InstrumentKind, type InstrumentTab } from './kinds'

/** Every kind but companies. */
export type PageKind = Exclude<InstrumentKind, 'company'>

/** Companies and funds are found by their ticker, which their address writes in capitals. */
const isListing = (kind: InstrumentKind) => kind === 'company' || kind === 'fund'

/**
 * The address of an instrument's page, on one of its tabs when named: the one place that writes it,
 * for the search, the links between pages and the pages themselves. The slug of a company or a fund is its ticker.
 * A tab the kind does not have is the page's own address.
 */
export function instrumentHref(kind: InstrumentKind, slug: string, tab?: string): string {
  const { basePath, tabs } = INSTRUMENT_KINDS[kind]
  const page = `${basePath}/${isListing(kind) ? encodeURIComponent(slug.toUpperCase()) : slug}`
  return tab && tabs.some(({ key }) => key === tab) ? tabHref(tabs, page, tab) : page
}

/** The address of a company's page. */
export const companyHref = (symbol: string, tab?: string): string => instrumentHref('company', symbol, tab)

/**
 * Where the old ends of an address lead, for `next.config.ts`, which answers before a page is asked for and keeps the query.
 * A tab that is hidden opens the page itself until it is shown, so what leads there is not for ever.
 */
export const movedAddresses = () =>
  Object.values(INSTRUMENT_KINDS).flatMap(({ basePath, tabs, moved = {} }) => {
    const page = `${basePath}/:slug`, hidden = tabs.filter((tab) => tab.hidden).map(({ key }) => key)
    return [...Object.entries(moved), ...hidden.map((key) => [key, key] as const)].map(([old, now]) => {
      const gone = hidden.includes(now)
      return { source: `${page}/${old}`, destination: gone ? page : tabHref(tabs, page, now), permanent: !gone }
    })
  })

/** The ticker in a company address, as the company pages write it. */
export function tickerFromParam(param: string): string {
  try {
    return decodeURIComponent(param).trim().toUpperCase()
  } catch {
    return param.trim().toUpperCase()
  }
}

/** An address of an instrument, read. `tab` is the end of the address, by its new name where it has one; null at the page itself. */
export type InstrumentPath = { kinds: readonly InstrumentKind[]; slug: string; tab: string | null }

/**
 * Reads an address that `instrumentHref` writes, or null for any other: the one place that does. A company and a fund share
 * theirs, so the address alone does not say which of the two it is.
 */
export function readInstrumentPath(pathname: string): InstrumentPath | null {
  const [, place, slug, tab] = pathname.split('/')
  const kinds = (Object.keys(INSTRUMENT_KINDS) as InstrumentKind[]).filter((kind) => INSTRUMENT_KINDS[kind].basePath === `/${place}`)
  if (!kinds.length || !slug) return null
  const moved = tab ? kinds.map((kind) => INSTRUMENT_KINDS[kind].moved ?? {}).find((names) => Object.hasOwn(names, tab))?.[tab] : undefined
  return { kinds, slug: isListing(kinds[0]!) ? tickerFromParam(slug) : slug, tab: moved ?? (tab || null) }
}

/** What the tab at an address is called. The kinds that share a place have no two tabs of one key with two names, so it takes no kind. */
export const tabNameAt = ({ kinds, tab }: InstrumentPath): string =>
  kinds.flatMap((kind) => INSTRUMENT_KINDS[kind].tabs).find(({ key }) => key === tab)?.label ?? INSTRUMENT_KINDS[kinds[0]!].tabs[0]!.label

/** The tab of a kind that an address is on. One that names none of them is on the first. */
export function tabAt(kind: InstrumentKind, path: InstrumentPath | null): InstrumentTab {
  const { tabs } = INSTRUMENT_KINDS[kind]
  return tabs.find(({ key }) => key === path?.tab) ?? tabs[0]!
}
