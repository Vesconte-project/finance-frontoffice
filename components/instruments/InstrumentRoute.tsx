import { cache, Suspense, type ReactNode } from 'react'
import type { Metadata } from 'next'
import { notFound, redirect } from 'next/navigation'
import InstrumentFrame from '@/components/instruments/InstrumentFrame'
import { InstrumentLoading } from '@/components/instruments/InstrumentTabs'
import LeaveWithout from '@/components/instruments/LeaveWithout'
import OwnTabs from '@/components/instruments/OwnTabs'
import { Said } from '@/components/instruments/OfferedChoices'
import { instrumentHref, tickerFromParam } from '@/lib/instruments/href'
import { INSTRUMENT_KINDS } from '@/lib/instruments/kinds'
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

/** `app/(app)/<place>/[slug]/layout.tsx`, and that of `/stocks/[ticker]`, a place that two kinds share. */
export function instrumentLayout(source: InstrumentSource) {
  return async function InstrumentLayout({ children, params }: { children: ReactNode; params: SlugParams | TickerParams }) {
    const named = await params, shared = 'ticker' in named, slug = shared ? tickerFromParam(named.ticker) : named.slug
    const content = await findInstrument(source, slug)
    if (!content) notFound()
    const { kind } = content.identity
    const frame = <InstrumentFrame content={content} basePath={instrumentHref(kind, slug)}>{children}</InstrumentFrame>
    // Around the frame: inside it a tab may wait, and after that a redirect is no longer a real one.
    return <>{content.code ?? source.code}{shared ? <OwnTabs kind={kind} slug={slug}>{frame}</OwnTabs> : frame}</>
  }
}

/** `app/(app)/<place>/[slug]/[[...tab]]/page.tsx`. An address goes one tab deep. */
export function instrumentPage(source: InstrumentSource) {
  return async function InstrumentPage({ params, searchParams }: InstrumentPageProps) {
    const { slug, tab = [] } = await params
    const content = tab.length > 1 ? null : await findInstrument(source, slug)
    if (!content) notFound()
    return <InstrumentTab basePath={instrumentHref(source.kind, slug)} content={content} tab={tab[0]} searchParams={searchParams} />
  }
}

/** The title of that page: "Euro", then "Euro Rates". */
export async function instrumentMetadata(source: InstrumentSource, params: TabParams): Promise<Metadata> {
  const { slug, tab } = await params
  return tabMetadata(await findInstrument(source, slug), tab)
}

/** The same of a page that is already found, or null. */
export function tabMetadata(content: InstrumentContent | null, tab: readonly string[] = []): Metadata {
  const found = content && tab.length <= 1 ? tabOf(content, tab[0]) : null
  if (!content || !found) return { title: 'Not found', ...NOT_INDEXED }
  const { name } = content.identity
  return { title: !found.drawn || found.drawn.first ? name : `${name} ${found.drawn.label}`, ...(content.description ? { description: content.description } : {}), ...(content.mark ? NOT_INDEXED : {}) }
}

type TickerProps = { params: TickerParams; searchParams: Asked }

/** Until a page under a ticker has its own title, and before the name of each of its tabs but the first, which is in the layout's segment and writes the whole. */
export async function tickerMetadata({ params }: { params: TickerParams }): Promise<Metadata> {
  const ticker = tickerFromParam((await params).ticker)
  return { title: { template: companyTabTemplate(ticker), absolute: brandedTitle(ticker) } }
}

/**
 * `app/(app)/stocks/[ticker]/<tab>/page.tsx`, and `page.tsx` for the first tab: one short file for each tab, which names it and, for
 * a company's, what draws it. A company's tabs are drawn on the server, and Next keeps the code of each apart only by its route file.
 * One that the page does not have leads to the page itself.
 */
export function tickerTab(source: InstrumentSource, tab: string, Own?: (props: TickerTabProps) => Promise<ReactNode>) {
  const find = async (params: TickerParams) => {
    const ticker = tickerFromParam((await params).ticker), content = await findInstrument(source, ticker)
    if (!content) notFound()
    return { ticker, content, basePath: instrumentHref(content.identity.kind, ticker) }
  }
  const named = ({ identity: { kind } }: InstrumentContent) => INSTRUMENT_KINDS[kind].tabs.find(({ key }) => key === tab)
  return {
    async Page({ params, searchParams }: TickerProps) {
      const { ticker, content, basePath } = await find(params)
      if (!named(content)) redirect(basePath)
      return InstrumentTab({ basePath, content, tab, searchParams, own: Own && (() => Own({ ticker, searchParams })) })
    },
    async metadata({ params }: TickerProps): Promise<Metadata> {
      const { content } = await find(params), item = named(content)
      return item && content.meta ? content.meta(item) : { title: 'Not found', ...NOT_INDEXED }
    },
  }
}
