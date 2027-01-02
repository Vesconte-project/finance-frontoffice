import { cache, Suspense, type ReactNode } from 'react'
import type { Metadata } from 'next'
import { notFound, redirect } from 'next/navigation'
import InstrumentFrame from '@/components/instruments/InstrumentFrame'
import { InstrumentLoading } from '@/components/instruments/InstrumentTabs'
import LeaveWithout from '@/components/instruments/LeaveWithout'
import LivesAt from '@/components/instruments/LivesAt'
import { Said } from '@/components/instruments/OfferedChoices'
import { decodedParam, instrumentHref, isListing, tickerFromParam } from '@/lib/instruments/href'
import { INSTRUMENT_KINDS, type InstrumentKind } from '@/lib/instruments/kinds'
import { tabsOf, type InstrumentContent, type InstrumentSource, type TabView, type TickerTabProps } from '@/lib/instruments/page'
import { brandedTitle, companyTabTemplate } from '@/lib/page-title'
import { carryViewParams, heldIn, TAB_PARAMS, VIEW_PARAMS } from '@/lib/view-params'

/**
 * The route files of an instrument page, for every kind. The files of a kind under `app/` only name
 * its source, so a new kind is a row in `lib/instruments/kinds.ts`, a file in `pages/` and its short
 * route files, and never a second way to draw a page.
 */
type Asked = Promise<Record<string, string | string[] | undefined>>
type SlugParams = Promise<{ slug: string }>
type TabParams = Promise<{ slug: string; tab?: string[] }>
type TickerParams = Promise<{ ticker: string }>
export type InstrumentPageProps = { params: TabParams; searchParams: Asked }

/** The layout, the page and its title each need the instrument: one request asks its source once. */
export const findInstrument = cache((source: InstrumentSource, slug: string) => source.find(slug))

const NOT_INDEXED: Metadata = { robots: { index: false, follow: false } }

/**
 * The tab an address names: `drawn`; or `missing`, one of the kind's that this page does not draw, which
 * sends the reader to the page itself; or null, no tab at all. So a search for "gold futures" opens gold
 * until its Futures tab exists, and then opens that.
 */
function tabOf(content: InstrumentContent, key?: string) {
  const tabs = tabsOf(content), item = key === undefined ? tabs[0] : tabs.find((tab) => tab.key === key)
  if (item) return { drawn: { ...item, first: item === tabs[0], draw: content.tabs[item.key] } }
  return INSTRUMENT_KINDS[content.identity.kind].tabs.some((tab) => tab.key === key) ? { missing: true as const } : null
}

/**
 * One tab, with the page-wide choices of the address: the same reading as the band's and the blocks'.
 * `basePath` is the page's own address, without a tab, as in `InstrumentFrame`.
 */
export async function InstrumentTab({ basePath, content, tab, searchParams, own }: { basePath: string; content: InstrumentContent; tab?: string; searchParams: Asked; /** Draws a tab that its route file draws. */ own?: () => Promise<ReactNode> }) {
  const found = tabOf(content, tab)
  if (!found) notFound()
  const asked = await searchParams
  // The first of two, as the browser reads them.
  const address = { get: (name: string) => [asked[name]].flat()[0] ?? null }, held = heldIn(content.choices ?? {}, address, content.awaited)
  const page = carryViewParams(basePath, held), has = found.drawn && content.unsure?.[found.drawn.key]
  // A tab that left the row still answers at its address, if a file draws it.
  if (!found.drawn) return own ? own() : redirect(page)
  const view: TabView = Object.fromEntries([...VIEW_PARAMS.map((param) => [param, held.get(param)]), ...TAB_PARAMS.map((param) => [param, address.get(param)])].filter(([, value]) => value !== null))
  const drawn = <>{found.drawn.draw ? await found.drawn.draw(view) : await own?.()}{content.says ? <Suspense><Said {...content.says(view)} /></Suspense> : null}</>
  if (!has) return drawn
  // Whether the page has the tab is an answer of today: a past day does not wait for it.
  return <>{held.get('known') !== null ? drawn : <Suspense fallback={<InstrumentLoading />}><Once has={has}>{drawn}</Once></Suspense>}<LeaveWithout has={has} to={page} /></>
}

/** A tab, once the answer is that the page has it. */
async function Once({ has, children }: { has: Promise<boolean>; children: ReactNode }) {
  return await has ? <>{children}</> : null
}

/**
 * The kind that an address really names, when its page is at another address: one request asks once. A ticker in small letters
 * is at the address of its own kind in capitals, the only one that has the page.
 */
const livesAt = cache(async (source: InstrumentSource, slug: string) => await source.elsewhere?.(slug) ?? (isListing(source.kind) && slug !== slug.toUpperCase() ? source.kind : null))

/** The one address of a tab, for search engines: without the choices of its query. */
const addressOf = (kind: InstrumentKind, slug: string, tab?: string): Metadata => ({ alternates: { canonical: instrumentHref(kind, slug, tab) } })

/** `app/(app)/<place>/[slug]/layout.tsx`, and that of `/stocks/[ticker]`. */
export function instrumentLayout(source: InstrumentSource) {
  return async function InstrumentLayout({ children, params }: { children: ReactNode; params: SlugParams | TickerParams }) {
    const named = await params, slug = 'ticker' in named ? decodedParam(named.ticker) : named.slug
    const other = await livesAt(source, slug)
    if (other) return <LivesAt kind={other} slug={slug} />
    const content = await findInstrument(source, slug)
    if (!content) notFound()
    return <>{source.code}<InstrumentFrame content={content} basePath={instrumentHref(content.identity.kind, slug)}>{children}</InstrumentFrame></>
  }
}

/** `app/(app)/<place>/[slug]/[[...tab]]/page.tsx`. An address goes one tab deep. */
export function instrumentPage(source: InstrumentSource) {
  return async function InstrumentPage({ params, searchParams }: InstrumentPageProps) {
    const { slug, tab = [] } = await params
    // For a move inside the app, which keeps the layout: asked for whole, the layout leads on and this is not drawn.
    const other = await livesAt(source, slug)
    if (other) return <LivesAt kind={other} slug={slug} />
    const content = tab.length > 1 ? null : await findInstrument(source, slug)
    if (!content) notFound()
    return <InstrumentTab basePath={instrumentHref(source.kind, slug)} content={content} tab={tab[0]} searchParams={searchParams} />
  }
}

/** The title of that page: "Euro", then "Euro Rates". */
export async function instrumentMetadata(source: InstrumentSource, params: TabParams): Promise<Metadata> {
  const { slug, tab } = await params
  if (await livesAt(source, slug)) return {}
  const content = await findInstrument(source, slug), found = content && (tab?.length ?? 0) <= 1 ? tabOf(content, tab?.[0]) : null
  return { ...await tabMetadata(content, tab), ...(found?.drawn && !content?.mark ? addressOf(source.kind, slug, tab?.[0]) : {}) }
}

/** The same of a page that is already found, or null. */
export async function tabMetadata(content: InstrumentContent | null, tab: readonly string[] = []): Promise<Metadata> {
  const found = content && tab.length <= 1 ? tabOf(content, tab[0]) : null
  if (!content || !found) return { title: 'Not found', ...NOT_INDEXED }
  const { name } = content.identity
  if (found.drawn && content.meta) return { ...await content.meta(found.drawn), ...(content.mark ? NOT_INDEXED : {}) }
  return { title: !found.drawn || found.drawn.first ? name : `${name} ${found.drawn.label}`, ...(content.description ? { description: content.description } : {}), ...(content.mark ? NOT_INDEXED : {}) }
}

type TickerProps = { params: TickerParams; searchParams: Asked }

/** Until a page under a ticker has its own title, and before the name of each of its tabs but the first, which is in the layout's segment and writes the whole. */
export async function tickerMetadata({ params }: { params: TickerParams }): Promise<Metadata> {
  const ticker = tickerFromParam((await params).ticker)
  return { title: { template: companyTabTemplate(ticker), absolute: brandedTitle(ticker) } }
}

/**
 * `app/(app)/stocks/[ticker]/<tab>/page.tsx`, and `page.tsx` for the first tab: one short file for each tab, which names it and what
 * draws it. A company's tabs are drawn on the server, and Next keeps the code of each apart only by its route file.
 */
export function tickerTab(source: InstrumentSource, tab: string, Own: (props: TickerTabProps) => Promise<ReactNode>) {
  const find = async (params: TickerParams) => {
    const ticker = decodedParam((await params).ticker)
    const other = await livesAt(source, ticker)
    if (other) return { ticker, other }
    const content = await findInstrument(source, ticker)
    if (!content) notFound()
    return { ticker, content }
  }
  return {
    async Page({ params, searchParams }: TickerProps) {
      const found = await find(params)
      if (found.other) return <LivesAt kind={found.other} slug={found.ticker} />
      return InstrumentTab({ basePath: instrumentHref(source.kind, found.ticker), content: found.content, tab, searchParams, own: () => Own({ ticker: found.ticker, searchParams }) })
    },
    async metadata({ params }: TickerProps): Promise<Metadata> {
      const found = await find(params), item = INSTRUMENT_KINDS[source.kind].tabs.find(({ key }) => key === tab)
      return found.content?.meta && item ? { ...await found.content.meta(item), ...addressOf(source.kind, found.ticker, tab) } : {}
    },
  }
}
