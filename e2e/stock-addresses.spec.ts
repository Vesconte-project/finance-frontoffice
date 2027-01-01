import { expect, test, type APIRequestContext } from '@playwright/test'

/**
 * What the server answers at every address under a ticker: of a company, of a fund with a page of its own and of one without, of a
 * listing that is paused or not tracked, and of a ticker that did not load. A change of how these pages are made changes none of it.
 */
type Answer = {
  status: number
  /** Where a redirect leads, and how: in the headers, or in the page when its answer had begun. */
  to?: string
  by?: 'header' | 'page'
  /** Of one in the page, whose status says nothing of it. */
  permanent?: boolean
  /** Of one in the headers: the browser is told to forget it. */
  forgotten?: boolean
  title?: string
  /** Left out where it is the site's own. */
  description?: string
  robots?: string
}

const SITE = 'Explore company data, rankings, relationships and watchlists in Vesconte.'
const read = (html: string, pattern: RegExp) => [...new Set([...html.matchAll(pattern)].map(([, value]) => value!.replaceAll('&amp;', '&').replaceAll('&#x27;', '’')))].join(' | ')

async function answerAt(request: APIRequestContext, path: string): Promise<Answer> {
  const response = await request.get(path, { maxRedirects: 0 }), { location: header, 'cache-control': keeping = '' } = response.headers()
  // A redirect says nothing else to a reader.
  if (header) return { status: response.status(), to: header.replace(/^https?:\/\/[^/]+/, ''), by: 'header', forgotten: keeping.includes('no-store') }
  const html = await response.text(), to = read(html, /<meta id="__next-page-redirect"[^>]* content="\d+;url=([^"]*)"/g)
  // Next writes no wait for a permanent one, and a second for any other.
  const wait = read(html, /<meta id="__next-page-redirect"[^>]* content="(\d+);/g)
  const title = read(html, /<title>([^<]*)<\/title>/g), description = read(html, /<meta name="description" content="([^"]*)"/g), robots = read(html, /<meta name="robots" content="([^"]*)"/g)
  return { status: response.status(), ...(to ? { to, by: 'page' as const, permanent: wait === '0' } : {}), title, ...(description === SITE ? {} : { description }), ...(robots ? { robots } : {}) }
}

const COMPANY_TABS = { fundamentals: 'Fundamentals', financials: 'Financials', valuation: 'Valuation', rankings: 'Rankings', events: 'Events', relationships: 'Relationships', business: 'Business', ownership: 'Ownership', 'ai-research': 'AI Research', methodology: 'Methodology' }
const FUND_TABS = ['holdings', 'exposure', 'returns', 'income', 'cost']
const OLD_TABS = { profile: 'business', 'holdings-dividends': 'fundamentals', 'financials/income': 'financials', 'financials/any-word': 'financials' }
const SIGNALS = ['signals', 'signal-history', 'performance', 'indicators']

const related = (code: string) => `Where ${code} sits on the weekly market atlas and the companies it moves with.`
const overviewOf = (code: string, name = code) => `Price history, technical readings, fundamentals and relationships for ${name} (${code}).`
const from = <Value>(entries: [string, Value][]) => Object.fromEntries(entries) as Record<string, Value>

/** The same under every ticker. `as` is the ticker as the address writes it. */
const common = (as: string): Record<string, Answer> => ({
  ...from(SIGNALS.map((tab) => [`/${tab}?family=trend`, { status: 307, to: `/stocks/${as}?family=trend`, by: 'header', forgotten: false }])),
  ...from(['nothing-here', 'rankings/more', 'Financials', 'Holdings'].map((tab) => [`/${tab}`, { status: 404, title: 'Not found · Vesconte', robots: 'noindex | noindex, nofollow' }])),
})

/** A page with a company's tabs. One that did not load says so in place of a tab, of an old address too. */
const withCompanyTabs = (code: string, { title, name, loaded = true, as = code }: { title: string; name?: string; loaded?: boolean; as?: string }): Record<string, Answer> => ({
  '': { status: 200, title: `${title} · Vesconte`, description: overviewOf(code, name) },
  ...from(Object.entries(COMPANY_TABS).map(([tab, label]) => [`/${tab}`, { status: 200, title: `${code} ${label} · Vesconte`, ...(tab === 'relationships' ? { description: related(code) } : {}) }])),
  ...from(FUND_TABS.map((tab) => [`/${tab}?currency=EUR`, { status: 200, ...(loaded ? { to: `/stocks/${code}`, by: 'page', permanent: false } : {}), title: `${code} Not found · Vesconte`, robots: 'noindex, nofollow' }])),
  ...from(Object.entries(OLD_TABS).map(([tab, now]) => [`/${tab}?currency=EUR`, { status: 200, ...(loaded ? { to: `/stocks/${code}/${now}`, by: 'page', permanent: true } : {}), title: `${code} · Vesconte` }])),
  ...common(as),
})

const fundPage = (code: string, title: string, as = code): Record<string, Answer> => ({
  '': { status: 200, title: `${title} · Vesconte` },
  ...from(Object.entries({ holdings: 'Holdings', exposure: 'Exposure', income: 'Income' }).map(([tab, label]) => [`/${tab}`, { status: 200, title: `${code} ${label} · Vesconte` }])),
  // Tabs that no fund has figures for yet.
  ...from(Object.entries({ returns: 'Returns', cost: 'Cost & trading' }).map(([tab, label]) => [`/${tab}?currency=EUR`, { status: 200, to: `/stocks/${code}?currency=EUR`, by: 'page', permanent: false, title: `${code} ${label} · Vesconte` }])),
  ...from([...Object.keys(COMPANY_TABS), ...Object.keys(OLD_TABS)].map((tab) => [`/${tab}?currency=EUR`, { status: 307, to: `/stocks/${code}`, by: 'header', forgotten: true }])),
  ...common(as),
})

const LISTINGS: readonly [what: string, as: string, answers: Record<string, Answer>][] = [
  ['a company', 'QAS', withCompanyTabs('QAS', { title: 'QAS · Qa Short stock', name: 'Qa Short Inc.' })],
  ['a company in small letters', 'qas', withCompanyTabs('QAS', { title: 'QAS · Qa Short stock', name: 'Qa Short Inc.', as: 'qas' })],
  ['a company with a dot in its ticker', 'QA.B', withCompanyTabs('QA.B', { title: 'QA.B · Qa Second Shares', name: 'Qa Second Shares Inc.' })],
  ['a paused company', 'QASUSP', withCompanyTabs('QASUSP', { title: 'QASUSP · Qa Suspended Company stock', name: 'Qa Suspended Company' })],
  ['a company that is not tracked', 'QAENDED', withCompanyTabs('QAENDED', { title: 'QAENDED · Qa Retired Holdings stock', name: 'Qa Retired Holdings Inc.' })],
  ['a fund without a page of its own', 'QAFUND', withCompanyTabs('QAFUND', { title: 'QAFUND · Qa World Shares', name: 'Qa World Shares' })],
  ['a ticker that did not load', 'NO.NE', withCompanyTabs('NO.NE', { title: 'NO.NE', loaded: false })],
  ['a fund', 'QAFLC', fundPage('QAFLC', 'QAFLC · Qa Large Companies ETF')],
  ['a fund in small letters', 'qaflc', fundPage('QAFLC', 'QAFLC · Qa Large Companies ETF', 'qaflc')],
]

for (const [what, as, answers] of LISTINGS) {
  test(`every address of ${what} answers as it did`, async ({ request }) => {
    const found: Record<string, Answer> = {}
    for (const end of Object.keys(answers)) found[end] = await answerAt(request, `/stocks/${as}${end}`)
    expect(found).toEqual(answers)
  })
}
