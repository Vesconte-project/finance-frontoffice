import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import test from 'node:test'
import { brandedTitle, companyTabTemplate, companyTitle, HOME_TITLE, PAGE_TITLE_TEMPLATE, waitingTitle } from '../lib/page-title'
import { tickerFromParam } from '../lib/instruments/href'

const HOMEPAGE = join('app', '(marketing)', 'page.tsx')
const pages = readdirSync('app', { recursive: true, encoding: 'utf8' })
  .filter((path) => /(^|[\\/])page\.tsx$/.test(path))
  .map((path) => join('app', path))
  .sort()

/** A page that only sends the reader elsewhere draws no element, so no tab ever shows its title. */
const onlyRedirects = (source: string) => /\b(permanentRedirect|redirect)\(/.test(source) && !/\/>|<\//.test(source)
/** The page's own metadata export, to the end of its line or its closing brace: a `title:` elsewhere in the file does not count. */
const metadataOf = (source: string) =>
  /^export (?:const (?:metadata|generateMetadata)\b|(?:async )?function generateMetadata\b)(?:.*\}$|[\s\S]*?^\}$)/m.exec(source)?.[0] ?? ''
/** The title of a tab under a ticker comes from the page's source (`meta`), which `e2e/stock-addresses.spec.ts` reads for every tab. */
const ofTicker = (source: string) => /^const tab = tickerTab\(source, '[a-z-]+'/m.test(source) && /^export const generateMetadata = tab\.metadata$/m.test(source)
const hasTitle = (source: string) => ofTicker(source) || /\btitle\b\s*[:,}]/.test(metadataOf(source))

test('every page that draws something names itself in the browser tab', () => {
  assert.ok(pages.length > 50, `only ${pages.length} pages found`)
  const unnamed = pages.filter((path) => {
    const source = readFileSync(path, 'utf8')
    return path !== HOMEPAGE && !onlyRedirects(source) && !hasTitle(source)
  })
  assert.deepEqual(unnamed, [], 'add `export const metadata = { title: ... }`: without it the tab shows the homepage title')
})

test('the brand is added by the root template, never by a page', () => {
  const branded = pages.filter((path) => {
    const source = readFileSync(path, 'utf8')
    // Open Graph is the one place a page asks for the brand: the template does not reach it.
    return /[|·—-] Vesconte\b|\bVesconte [|·—-]/.test(source) || /brandedTitle\(/.test(metadataOf(source).replace(/openGraph: \{[\s\S]*?\}/, ''))
  })
  assert.deepEqual(branded, [], 'write the page title alone; `app/layout.tsx` adds the brand')
  // A layout with a title of its own replaces the template for every page under it.
  const titled = readdirSync('app', { recursive: true, encoding: 'utf8' })
    .filter((path) => /(^|[\\/])layout\.tsx$/.test(path) && /^export (?:const|async function|function) (?:metadata|generateMetadata)\b/m.test(readFileSync(join('app', path), 'utf8')))
  assert.deepEqual(titled.sort(), [join('(app)', 'stocks', '[ticker]', 'layout.tsx'), 'layout.tsx'].sort())
  assert.match(readFileSync('app/layout.tsx', 'utf8'), /title: \{ template: PAGE_TITLE_TEMPLATE, default: HOME_TITLE \}/)
})

test('the guard reads only the metadata of the page', () => {
  const draws = '\nexport default function Page() { return <Card item={{ title: 1 }} /> }\n'
  assert.equal(hasTitle(`export const metadata = { title: 'Feature' }${draws}`), true)
  assert.equal(hasTitle(`export const metadata: Metadata = {\n  title: 'Feature',\n}${draws}`), true)
  assert.equal(hasTitle(`export const metadata = { description: 'No title' }${draws}`), false)
  assert.equal(hasTitle(draws), false)
  assert.equal(hasTitle("const tab = tickerTab(source, 'events', CompanyEvents)\nexport const generateMetadata = tab.metadata\nexport default tab.Page\n"), true)
  assert.equal(hasTitle("const tab = tickerTab(source, 'events', CompanyEvents)\nexport default tab.Page\n"), false)
})

test('one separator, the page first and the brand last, except on the homepage', () => {
  assert.equal(PAGE_TITLE_TEMPLATE.replace('%s', 'Calendar'), 'Calendar · Vesconte')
  assert.equal(brandedTitle('Calendar'), PAGE_TITLE_TEMPLATE.replace('%s', 'Calendar'))
  assert.equal(companyTabTemplate('AMZN').replace('%s', 'Financials'), 'AMZN Financials · Vesconte')
  assert.equal(HOME_TITLE, 'Vesconte')
})

test('a company title leads with its ticker and drops the legal form', () => {
  const title = (ticker: string, name: string | null, assetType: string | null = 'equity') => companyTitle({ ticker, name, assetType })
  assert.equal(title('AMZN', 'Amazon.com, Inc.'), 'AMZN · Amazon.com stock')
  assert.equal(title('WMT', 'Walmart Inc.'), 'WMT · Walmart stock')
  assert.equal(title('TSM', 'Taiwan Semiconductor Manufacturing Company Limited', 'adr'), 'TSM · Taiwan Semiconductor Manufacturing Company stock')
  // Two shares of one company stay apart.
  assert.notEqual(title('GOOG', 'Alphabet Inc.'), title('GOOGL', 'Alphabet Inc.'))
  // A form that is part of the name stays, and nothing is left hanging.
  assert.equal(title('NWSA', 'News Corp'), 'NWSA · News Corp stock')
  assert.equal(title('CCL', 'Carnival Corporation & plc'), 'CCL · Carnival Corporation & plc stock')
  assert.equal(title('INTC', 'Intel Corporation'), 'INTC · Intel Corporation stock')
  // Letters inside a name are not a legal form.
  assert.equal(title('PCOR', 'Procore Incline'), 'PCOR · Procore Incline stock')
  assert.equal(title('X', 'Acme Common Stock'), 'X · Acme Common Stock')
})

test('only an instrument the registry calls a stock is called one', () => {
  assert.equal(companyTitle({ ticker: 'SPY', name: 'SPDR S&P 500 ETF Trust', assetType: 'index_proxy' }), 'SPY · SPDR S&P 500 ETF Trust')
  assert.equal(companyTitle({ ticker: 'GDX', name: 'VanEck Gold Miners', assetType: 'etf' }), 'GDX · VanEck Gold Miners')
  for (const assetType of ['unknown', '', null, undefined]) {
    assert.equal(companyTitle({ ticker: 'ABC', name: 'Abc Holdings', assetType }), 'ABC · Abc Holdings')
  }
})

test('a company with no name keeps its ticker, and says it once', () => {
  assert.equal(companyTitle({ ticker: 'ABC', name: null }), 'ABC')
  assert.equal(companyTitle({ ticker: 'ABC', name: 'abc', assetType: 'equity' }), 'ABC stock')
})

test('the ticker in the address is read as written, and a broken address does not throw', () => {
  assert.equal(tickerFromParam('amzn'), 'AMZN')
  assert.equal(tickerFromParam('%5Egspc'), '^GSPC')
  assert.equal(tickerFromParam('%E0%A4%A'), '%E0%A4%A')
})

test('while a page loads, a company\'s tab says its ticker and any other tab the brand', () => {
  assert.equal(waitingTitle('/stocks/kbh'), 'KBH · Vesconte')
  assert.equal(waitingTitle('/funds/spy/holdings'), 'SPY · Vesconte')
  assert.equal(waitingTitle('/stocks/QANV-B.CO/financials'), 'QANV-B.CO · Vesconte')
  assert.equal(waitingTitle('/stocks'), 'Vesconte')
  assert.equal(waitingTitle('/lab/runs/1'), 'Vesconte')
})
