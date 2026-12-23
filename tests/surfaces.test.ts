import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import test from 'node:test'
import { FEATURE_KEYS, featureReadable, featureState } from '../lib/feature-access'
import { API_SURFACES, isFeature, PAGE_SURFACES, surfaceOf } from '../lib/surfaces'
import { ACCOUNT_MENU_TILES, HEADER_LINKS, HEADER_MENUS } from '../components/header-menu/header-menus'
import { FOOTER_LINKS } from '../components/marketing/site-config'
import { allStockResearchItems, stockResearchHref, stockResearchPrimaryItems } from '../components/stocks/stock-nav-config'
import { INDEXABLE_PAGES, publicSitemap } from '../lib/crawl-policy'
import { ALERTS_PATH, LAB_BASE } from '../lib/model-lab/ia'
import { FEATURE_LINKS } from '../lib/navigation'

const files = (directory: string): string[] => readdirSync(directory, { recursive: true, encoding: 'utf8' })
  .map((name) => join(directory, name).replaceAll('\\', '/'))

/** `app/(app)/lab/page.tsx` is served at `/lab`: route groups are not part of the address. */
function addresses(name: 'page.tsx' | 'route.ts'): string[] {
  return files('app')
    .filter((file) => file.endsWith(`/${name}`))
    .map((file) => `/${file.split('/').slice(1, -1).filter((part) => !/^\(.*\)$/.test(part)).join('/')}`)
    .sort()
}

test('every page on disk is classified, and every classified page exists', () => {
  const pages = addresses('page.tsx')
  assert.ok(pages.length > 50, 'the pages were not found')
  assert.deepEqual(Object.keys(PAGE_SURFACES).sort(), pages)
})

test('every route handler on disk is classified, and every classified route exists', () => {
  const routes = addresses('route.ts')
  assert.ok(routes.length > 20, 'the routes were not found')
  assert.deepEqual(Object.keys(API_SURFACES).sort(), routes)
})

test('an address takes the class of the page Next opens for it', () => {
  assert.equal(surfaceOf('/'), PAGE_SURFACES['/'])
  assert.equal(surfaceOf('/product#limits'), 'public')
  assert.equal(surfaceOf('/screener?sort=score'), 'public')
  assert.equal(surfaceOf('/stocks/AAPL'), 'public')
  // A written segment wins over a named one, and a catch-all takes the rest.
  assert.equal(surfaceOf('/dashboard/research/synthetic'), PAGE_SURFACES['/dashboard/research/synthetic'])
  assert.equal(surfaceOf('/stocks/AAPL/financials/income'), PAGE_SURFACES['/stocks/[ticker]/financials/[statement]'])
  assert.equal(surfaceOf('/account'), 'account')
  assert.equal(surfaceOf('/account/security/keys'), 'account')
  assert.equal(surfaceOf('/api/model-lab/runs/abc'), API_SURFACES['/api/model-lab/[...parts]'])
  // `[...parts]` needs at least one, and nothing answers at an address with no file.
  assert.equal(surfaceOf('/api/model-lab'), null)
  assert.equal(surfaceOf('/stocks/AAPL/nothing-here'), null)
  assert.equal(surfaceOf('/nothing-here'), null)
})

test('every menu, footer, ticker tab and sitemap entry opens a classified page', () => {
  const entries = [
    ...HEADER_MENUS.flatMap((menu) => menu.tiles.map((tile) => tile.href)),
    ...HEADER_LINKS.map((link) => link.href),
    ...ACCOUNT_MENU_TILES.map((tile) => tile.href),
    ...FOOTER_LINKS.map((link) => link.href),
    ...allStockResearchItems.map((item) => stockResearchHref('AAPL', item)),
    ...Object.values(FEATURE_LINKS).map((link) => link.href),
  ]
  for (const href of entries) assert.notEqual(surfaceOf(href), null, href)
  // The sitemap and the ticker tabs are what an anonymous reader is sent to: always a public page.
  for (const { path } of INDEXABLE_PAGES) assert.equal(surfaceOf(path), 'public', path)
  for (const { url } of publicSitemap('https://example.invalid', ['AAPL', 'BRK.B'])) assert.equal(surfaceOf(new URL(url).pathname), 'public', url)
  for (const item of stockResearchPrimaryItems) assert.equal(surfaceOf(stockResearchHref('AAPL', item)), 'public', item.key)
})

test('every link written in the home, the marketing pages, the header and the footer opens a classified page', () => {
  const sources = [...files('components/marketing'), ...files('components/header-menu'), 'components/SiteFooter.tsx', 'components/stocks/TickerMobileControls.tsx']
  const links = sources.filter((file) => /\.tsx?$/.test(file))
    .flatMap((file) => [...readFileSync(file, 'utf8').matchAll(/\bhref(?:=\{?|:\s*)(["'`])(\/[^"'`]*)\1/g)]
      // A `${value}` inside an address stands for one segment.
      .map((match) => ({ file, href: match[2].replace(/\$\{[^}]*\}/g, 'x') })))
  assert.ok(links.some(({ file }) => file.startsWith('components/marketing/Home')), 'the home links were not found')
  for (const { file, href } of links) {
    const surface = surfaceOf(href)
    assert.notEqual(surface, null, `${file}: ${href}`)
    // Written here, it would reach every browser: a link behind a feature lives in lib/navigation.ts.
    assert.ok(surface && !isFeature(surface), `${file}: ${href} is behind a feature`)
  }
})

test('the Model Lab, its API and the alerts inbox follow one feature, and so do their links', () => {
  const lab = Object.entries({ ...PAGE_SURFACES, ...API_SURFACES })
    .filter(([path]) => path === LAB_BASE || path.startsWith(`${LAB_BASE}/`) || path === ALERTS_PATH || path.startsWith('/api/model-lab/'))
  assert.ok(lab.length >= 19)
  // `labContext` asks once, for the Lab's address, on behalf of all of them.
  for (const [path, surface] of lab) assert.equal(surface, 'research.ai', path)
  for (const link of Object.values(FEATURE_LINKS)) assert.equal(surfaceOf(link.href), 'research.ai', link.label)
  for (const tile of [...ACCOUNT_MENU_TILES, ...HEADER_MENUS.flatMap((menu) => menu.tiles)]) assert.ok(!isFeature(surfaceOf(tile.href)!), tile.label)
})

test('a page behind a feature asks before giving its title, for its own address', () => {
  for (const file of files('app').filter((name) => name.endsWith('/page.tsx'))) {
    const path = `/${file.split('/').slice(1, -1).filter((part) => !/^\(.*\)$/.test(part)).join('/')}`
    const source = readFileSync(file, 'utf8')
    if (isFeature(PAGE_SURFACES[path as keyof typeof PAGE_SURFACES])) assert.ok(source.includes(`surfaceMetadata('${path}', `), file)
    else assert.ok(!source.includes('surfaceMetadata('), file)
  }
})

test('a page behind a feature asks before it returns anything', () => {
  for (const file of files('app').filter((name) => name.endsWith('/page.tsx'))) {
    const path = `/${file.split('/').slice(1, -1).filter((part) => !/^\(.*\)$/.test(part)).join('/')}`
    if (!isFeature(PAGE_SURFACES[path as keyof typeof PAGE_SURFACES])) continue
    const source = readFileSync(file, 'utf8')
    const page = source.slice(source.indexOf('export default'))
    // The Lab home sends its loading shapes while it asks, as a `loading.tsx` does: no link in them.
    if (path === LAB_BASE && /^[^{]*\{\s*return \(\s*<Suspense fallback=\{<HomeSkeleton \/>\}>\s*<HomeBody \/>\s*<\/Suspense>/.test(page)) continue
    const asked = page.search(/await (?:labContext|requireSurface)\(/)
    assert.ok(asked > 0, `${file} never asks`)
    assert.doesNotMatch(page.slice(0, asked), /\breturn\b/, `${file} returns before it asks`)
  }
})

test('a page behind a feature runs under the Clerk proxy, or its access could not be read', () => {
  const proxy = readFileSync('proxy.ts', 'utf8')
  for (const [path, surface] of Object.entries({ ...PAGE_SURFACES, ...API_SURFACES })) {
    if (!isFeature(surface)) continue
    const first = path.startsWith('/api/') ? path.split('/').slice(0, 3).join('/') : `/${path.split('/')[1]}`
    assert.ok(proxy.includes(`'${first}(.*)'`), path)
  }
})

test('a feature is open only when the access answer says so', () => {
  const answer = (allowed: boolean, reason: string) => ({ features: { 'research.ai': { allowed, reason } } })
  assert.equal(featureState(answer(true, 'authorized'), 'research.ai'), 'open')
  assert.equal(featureState(answer(false, 'feature_internal'), 'research.ai'), 'closed')
  assert.equal(featureState(answer(false, 'entitlement_required'), 'research.ai'), 'closed')
  // `feature_internal` closes whatever else the answer carries.
  assert.equal(featureState(answer(true, 'feature_internal'), 'research.ai'), 'closed')
  // Left out of the answer is closed; an answer that could not be read is neither.
  assert.equal(featureState({ features: {} }, 'research.ai'), 'closed')
  assert.equal(featureState(answer(true, 'authorized'), 'atlas.pro'), 'closed')
  assert.equal(featureState(null, 'research.ai'), 'unavailable')
  // Only the literal `true` opens.
  assert.equal(featureState({ features: { 'research.ai': { allowed: 'true', reason: 'authorized' } } }, 'research.ai'), 'closed')
  assert.equal(new Set(FEATURE_KEYS).size, FEATURE_KEYS.length)
})

test('an access answer without a feature reads as closed; one written badly does not read', () => {
  assert.equal(featureReadable({ features: {} }, 'research.ai'), true)
  assert.equal(featureReadable({ features: { 'research.ai': { allowed: false, reason: 'feature_internal' } } }, 'research.ai'), true)
  assert.equal(featureReadable({ features: { 'research.ai': { reason: 'authorized' } } }, 'research.ai'), false)
  assert.equal(featureReadable({ features: { 'research.ai': null } }, 'research.ai'), false)
  assert.equal(featureReadable({ features: null }, 'research.ai'), false)
  assert.equal(featureReadable({}, 'research.ai'), false)
})
