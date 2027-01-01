import { expect, test, type APIRequestContext } from './fixtures/test'

/**
 * What the server answers at every address of a listing: of a company, of a fund, whose page is under `/funds`, of a listing that is
 * paused or not tracked, and of a ticker that did not load. A change of how these pages are made changes none of it.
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

/** The same under every ticker of `/stocks`. `as` is the ticker as the address writes it. */
const common = (as: string): Record<string, Answer> => ({
  // Only funds have these tabs: the address leads to their place, which knows who is one.
  ...from(FUND_TABS.map((tab) => [`/${tab}?currency=EUR`, { status: 308, to: `/funds/${as}/${tab}?currency=EUR`, by: 'header', forgotten: false }])),
  // An old address leads on before the page is asked for, so it is the same for a fund and for a ticker that does not load.
  ...from(Object.entries(OLD_TABS).map(([tab, now]) => [`/${tab}?currency=EUR`, { status: 308, to: `/stocks/${as}/${now}?currency=EUR`, by: 'header', forgotten: false }])),
  ...from(SIGNALS.map((tab) => [`/${tab}?family=trend`, { status: 307, to: `/stocks/${as}?family=trend`, by: 'header', forgotten: false }])),
  ...from(['nothing-here', 'rankings/more', 'Financials'].map((tab) => [`/${tab}`, { status: 404, title: 'Not found · Vesconte', robots: 'noindex | noindex, nofollow' }])),
})

/** A page with a company's tabs. */
const withCompanyTabs = (code: string, { title, name }: { title: string; name?: string }): Record<string, Answer> => ({
  '': { status: 200, title: `${title} · Vesconte`, description: overviewOf(code, name) },
  ...from(Object.entries(COMPANY_TABS).map(([tab, label]) => [`/${tab}`, { status: 200, title: `${code} ${label} · Vesconte`, ...(tab === 'relationships' ? { description: related(code) } : {}) }])),
  ...common(code),
})

/** A fund asked for as a company: every tab leads to its page, and the browser is told to forget it, as a list decides who is a fund. */
const fundAsCompany = (code: string, as = code): Record<string, Answer> => ({
  ...from(['', ...Object.keys(COMPANY_TABS).map((tab) => `/${tab}`)].map((end) => [`${end}?currency=EUR`, { status: 308, to: `/funds/${code}?currency=EUR`, by: 'header', forgotten: true }])),
  ...common(as),
})

const fundPage = (code: string, title: string): Record<string, Answer> => ({
  '': { status: 200, title: `${title} · Vesconte` },
  ...from(Object.entries({ holdings: 'Holdings', exposure: 'Exposure', returns: 'Returns', income: 'Income' }).map(([tab, label]) => [`/${tab}`, { status: 200, title: `${code} ${label} · Vesconte` }])),
  // A tab that no fund has figures for yet.
  '/cost?currency=EUR': { status: 200, to: `/funds/${code}?currency=EUR`, by: 'page', permanent: false, title: `${title.split(' · ')[1]} · Vesconte` },
})

/** Another listing asked for as a fund. */
const notAFund = (code: string): Record<string, Answer> => ({
  ...from(['', ...FUND_TABS.map((tab) => `/${tab}`)].map((end) => [`${end}?currency=EUR`, { status: 308, to: `/stocks/${code}?currency=EUR`, by: 'header', forgotten: true }])),
  '/valuation?currency=EUR': { status: 308, to: `/stocks/${code}/valuation?currency=EUR`, by: 'header', forgotten: true },
})

/** A ticker in small letters: each tab leads to the one address that has it. */
const inCapitals = (to: string, tabs: string[]) => from(['', ...tabs.map((tab) => `/${tab}`)].map((end) => [`${end}?currency=EUR`, { status: 308, to: `${to}${end}?currency=EUR`, by: 'header', forgotten: true } as Answer]))

const LISTINGS: readonly [what: string, at: string, answers: Record<string, Answer>][] = [
  ['a company', '/stocks/QAS', withCompanyTabs('QAS', { title: 'QAS · Qa Short stock', name: 'Qa Short Inc.' })],
  ['a company in small letters', '/stocks/qas', inCapitals('/stocks/QAS', Object.keys(COMPANY_TABS))],
  ['a company with a dot in its ticker', '/stocks/QA.B', withCompanyTabs('QA.B', { title: 'QA.B · Qa Second Shares', name: 'Qa Second Shares Inc.' })],
  ['a paused company', '/stocks/QASUSP', withCompanyTabs('QASUSP', { title: 'QASUSP · Qa Suspended Company stock', name: 'Qa Suspended Company' })],
  ['a company that is not tracked', '/stocks/QAENDED', withCompanyTabs('QAENDED', { title: 'QAENDED · Qa Retired Holdings stock', name: 'Qa Retired Holdings Inc.' })],
  ['a ticker that did not load', '/stocks/NO.NE', withCompanyTabs('NO.NE', { title: 'NO.NE' })],
  ['a fund', '/funds/QAFLC', fundPage('QAFLC', 'QAFLC · Qa Large Companies ETF')],
  ['a fund in small letters', '/funds/qaflc', inCapitals('/funds/QAFLC', ['holdings', 'exposure', 'returns', 'income'])],
  ['a fund whose holdings are not held', '/funds/QAFUND', fundPage('QAFUND', 'QAFUND · Qa World Shares')],
  ['a fund at the place of a company', '/stocks/QAFLC', fundAsCompany('QAFLC')],
  ['a fund at the place of a company, in small letters', '/stocks/qaflc', fundAsCompany('QAFLC', 'qaflc')],
  ['a company at the place of a fund', '/funds/QAS', notAFund('QAS')],
]

for (const [what, at, answers] of LISTINGS) {
  test(`every address of ${what} gives its answer`, async ({ request }) => {
    const found: Record<string, Answer> = {}
    for (const end of Object.keys(answers)) found[end] = await answerAt(request, `${at}${end}`)
    expect(found).toEqual(answers)
  })
}

test('a page names its one address for search engines, without the choices of its query', async ({ request }) => {
  for (const [path, address] of [['/stocks/QAS?currency=EUR', '/stocks/QAS'], ['/stocks/QAS/events', '/stocks/QAS/events'], ['/funds/QAFLC/holdings?currency=EUR', '/funds/QAFLC/holdings'], ['/countries/qa-north/companies', '/countries/qa-north/companies'], ['/stocks/QAS/nothing-here', null]] as const) {
    const named = [...(await (await request.get(path)).text()).matchAll(/<link rel="canonical" href="([^"]*)"/g)].map(([, href]) => new URL(href!).pathname + new URL(href!).search)
    expect([...new Set(named)], path).toEqual(address ? [address] : [])
  }
})
