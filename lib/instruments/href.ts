import { tabHref } from '../research-tabs'
import { INSTRUMENT_KINDS, type InstrumentKind, type InstrumentTab } from './kinds'

/** Every kind but companies. */
export type PageKind = Exclude<InstrumentKind, 'company'>

/** Companies and funds are found by their ticker, which their address writes in capitals. */
export const isListing = (kind: InstrumentKind) => kind === 'company' || kind === 'fund'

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
    // A tab that only funds have was asked for beside the companies'.
    const funds = basePath === INSTRUMENT_KINDS.company.basePath ? INSTRUMENT_KINDS.fund.tabs.filter(({ key }) => !tabs.some((tab) => tab.key === key)).map(({ key }) => ({ source: `${page}/${key}`, destination: `${INSTRUMENT_KINDS.fund.basePath}/:slug/${key}`, permanent: true })) : []
    return [...funds, ...[...Object.entries(moved), ...hidden.map((key) => [key, key] as const)].map(([old, now]) => {
      const gone = hidden.includes(now)
      return { source: `${page}/${old}`, destination: gone ? page : tabHref(tabs, page, now), permanent: !gone }
    })]
  })

/** A part of an address as it is written there, with its marks decoded. */
export function decodedParam(param: string): string {
  try {
    return decodeURIComponent(param).trim()
  } catch {
    return param.trim()
  }
}

/** The ticker in an address, as the pages write it. */
export const tickerFromParam = (param: string): string => decodedParam(param).toUpperCase()

/** An address of an instrument, read. `tab` is the end of the address, by its new name where it has one; null at the page itself. */
export type InstrumentPath = { kind: InstrumentKind; slug: string; tab: string | null }

/** Reads an address that `instrumentHref` writes, or null for any other: the one place that does. */
export function readInstrumentPath(pathname: string): InstrumentPath | null {
  const [, place, slug, tab] = pathname.split('/')
  const kind = (Object.keys(INSTRUMENT_KINDS) as InstrumentKind[]).find((kind) => INSTRUMENT_KINDS[kind].basePath === `/${place}`)
  if (!kind || !slug) return null
  const names = INSTRUMENT_KINDS[kind].moved ?? {}, moved = tab && Object.hasOwn(names, tab) ? names[tab] : undefined
  return { kind, slug: isListing(kind) ? tickerFromParam(slug) : slug, tab: moved ?? (tab || null) }
}

/** The tab of a kind that an address is on. One that names none of them is on the first. */
export function tabAt(kind: InstrumentKind, path: Pick<InstrumentPath, 'tab'> | null): InstrumentTab {
  const { tabs } = INSTRUMENT_KINDS[kind]
  return tabs.find(({ key }) => key === path?.tab) ?? tabs[0]!
}

/** What the tab at an address is called. */
export const tabNameAt = (path: InstrumentPath): string => tabAt(path.kind, path).label
