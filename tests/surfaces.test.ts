import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import test from 'node:test'
import { FEATURE_KEYS, featureReadable, featureState, OPEN_WITHOUT_ACCOUNT } from '../lib/feature-access'
import { API_SURFACES, isFeature, PAGE_SURFACES, surfaceOf } from '../lib/surfaces'
import { ACCOUNT_MENU_TILES, HEADER_LINKS, HEADER_MENUS } from '../components/header-menu/header-menus'
import { FOOTER_LINKS } from '../components/marketing/site-config'
import { companyHref } from '../lib/instruments/href'
import { companyTabs, INSTRUMENT_KINDS } from '../lib/instruments/kinds'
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
  assert.equal(surfaceOf('/stocks/AAPL/financials'), PAGE_SURFACES['/stocks/[ticker]/financials'])
  assert.equal(surfaceOf('/account'), 'account')
  assert.equal(surfaceOf('/account/security/keys'), 'account')
  assert.equal(surfaceOf('/account/closing'), PAGE_SURFACES['/account/closing'])
  assert.equal(PAGE_SURFACES['/account/closing'], 'account')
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
    ...INSTRUMENT_KINDS.company.tabs.filter(({ hidden }) => !hidden).map(({ key }) => companyHref('AAPL', key)),
    ...Object.values(FEATURE_LINKS).map((link) => link.href),
  ]
  for (const href of entries) assert.notEqual(surfaceOf(href), null, href)
  // The sitemap and the ticker tabs are what an anonymous reader is sent to: always a public page.
  for (const { path } of INDEXABLE_PAGES) assert.equal(surfaceOf(path), 'public', path)
  for (const { url } of publicSitemap('https://example.invalid', [{ ticker: 'AAPL', fund: false }, { ticker: 'BRK.B', fund: false }, { ticker: 'SPY', fund: true }])) assert.equal(surfaceOf(new URL(url).pathname), 'public', url)
  for (const { key } of companyTabs(false)) assert.equal(surfaceOf(companyHref('AAPL', key)), 'public', key)
})

test('every link written in the home, the marketing pages, the header and the footer opens a classified page', () => {
  const sources = [...files('components/marketing'), ...files('components/header-menu'), 'components/SiteFooter.tsx', 'components/stocks/TickerMobileControls.tsx']
  const links = sources.filter((file) => /\.tsx?$/.test(file))
    .flatMap((file) => [...readFileSync(file, 'utf8').matchAll(/\bhref(?:=\{?|:\s*)(["'`])(\/[^"'`]*)\1/g)]
      // A `${value}` inside an address stands for one segment.
      .map((match) => ({ file, href: match[2].replace(/\$\{[^}]*\}/g, 'x') })))
  assert.ok(links.some(({ file }) => file.startsWith('components/marketing/home/')), 'the home links were not found')
  for (const { file, href } of links) {
    const surface = surfaceOf(href)
    assert.notEqual(surface, null, `${file}: ${href}`)
    // Written here, it would reach every browser: a link behind a feature lives in lib/navigation.ts.
    assert.ok(surface && !isFeature(surface), `${file}: ${href} is behind a feature`)
  }
})

test('"Explore this" is on pages written for everybody, so it asks for the right before it reads or draws anything', () => {
  // The pages have only the empty place. The words, the links and the readers of the Lab come after the answer about the reader.
  for (const file of ['components/instruments/InstrumentFrame.tsx', 'components/instruments/InstrumentBand.tsx', 'components/instruments/CompanyBand.tsx']) {
    const source = readFileSync(file, 'utf8')
    assert.doesNotMatch(source, /model-lab\/(?:ia|question\/(?:words|client|api|draft))|labHref|Model Lab<|ExploreParts/, file)
  }
  const folder = 'components/model-lab/question/measures'
  const place = readFileSync(`${folder}/ExploreThis.tsx`, 'utf8')
  assert.doesNotMatch(place, /labHref|question\/words|^import .*ExploreParts/m)
  assert.match(place, /if \(!explore\) return null/)
  const asks = readFileSync(`${folder}/use-explore.ts`, 'utf8')
  assert.match(asks, /const open = Boolean\(userId\) && links\.some\(\(\{ href \}\) => href === LAB_BASE\)/)
  assert.match(asks, /if \(!open\) return\n/)
  assert.doesNotMatch(asks, /^import \{[^}]*\} from '@\/lib\/model-lab\/question\/client'/m)
})

test('the Model Lab, its API and the alerts inbox follow one feature, and so do their links', () => {
  const lab = Object.entries({ ...PAGE_SURFACES, ...API_SURFACES })
    .filter(([path]) => path === LAB_BASE || path.startsWith(`${LAB_BASE}/`) || path === ALERTS_PATH || path.startsWith('/api/model-lab/'))
  assert.ok(lab.length >= 16)
  // It runs the Lab's jobs under the saved research address; the saved results themselves stay the reader's own.
  assert.equal(surfaceOf('/dashboard/research/synthetic'), 'research.ai')
  assert.equal(surfaceOf('/dashboard/research'), 'account')
  assert.equal(surfaceOf('/dashboard/research/3f0e0f3c-6f0b-4b52-9c37-5d6b0e6a1c11'), 'account')
  // `labContext` asks once, for the Lab's address, on behalf of all of them.
  for (const [path, surface] of lab) assert.equal(surface, 'research.ai', path)
  for (const link of [FEATURE_LINKS.alerts, FEATURE_LINKS.lab]) assert.equal(surfaceOf(link.href), 'research.ai', link.label)
  for (const tile of [...ACCOUNT_MENU_TILES, ...HEADER_MENUS.flatMap((menu) => menu.tiles)]) assert.ok(!isFeature(surfaceOf(tile.href)!), tile.label)
})

test('Today lists for every reader only a destination that needs no account', () => {
  for (const link of Object.values(FEATURE_LINKS)) {
    const surface = surfaceOf(link.href)!
    assert.ok(isFeature(surface), link.label)
    assert.equal('menu' in link, OPEN_WITHOUT_ACCOUNT.has(surface), link.label)
  }
  assert.equal(surfaceOf(FEATURE_LINKS.companies.href), 'companies.figures')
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
    const asked = page.search(/await (?:labContext|questionContext|requireSurface)\(/)
    assert.ok(asked > 0, `${file} never asks`)
    assert.doesNotMatch(page.slice(0, asked), /\breturn\b/, `${file} returns before it asks`)
  }
})

test('no loading shape is sent above a page behind a feature before something has asked', () => {
  const folder = (file: string) => file.slice(0, file.lastIndexOf('/'))
  const inside = (file: string, outer: string) => folder(file) === folder(outer) || file.startsWith(`${folder(outer)}/`)
  const app = files('app')
  const asking = app.filter((file) => file.endsWith('/layout.tsx') && /await (?:labContext|requireSurface)\(/.test(readFileSync(file, 'utf8')))
  assert.ok(asking.length >= 2, 'the Lab and alerts layouts were not found')
  let checked = 0
  for (const page of app.filter((name) => name.endsWith('/page.tsx'))) {
    const path = `/${page.split('/').slice(1, -1).filter((part) => !/^\(.*\)$/.test(part)).join('/')}`
    if (!isFeature(PAGE_SURFACES[path as keyof typeof PAGE_SURFACES])) continue
    checked += 1
    // A `loading.tsx` sends a 200 at once: after it, a closed page can no longer answer 404 nor a released one redirect.
    for (const loading of app.filter((file) => file.endsWith('/loading.tsx') && inside(page, file)))
      assert.ok(asking.some((layout) => inside(loading, layout)), `${loading} answers before ${page} asks`)
  }
  assert.ok(checked >= 16)
})

test('a page behind a feature runs under the Clerk proxy, or its access could not be read', () => {
  const proxy = readFileSync('proxy.ts', 'utf8')
  for (const [path, surface] of Object.entries({ ...PAGE_SURFACES, ...API_SURFACES })) {
    if (!isFeature(surface)) continue
    const first = path.startsWith('/api/') ? path.split('/').slice(0, 3).join('/') : `/${path.split('/')[1]}`
    assert.ok(proxy.includes(`'${first}(.*)'`), path)
  }
})

test('the page that ends the chat’s login is the same for everyone: public, and outside the Clerk proxy', () => {
  const proxy = readFileSync('proxy.ts', 'utf8')
  const entries = [...proxy.slice(proxy.indexOf('matcher: [')).matchAll(/^ {4}'([^']+)',$/gm)].map(([, entry]) => new RegExp(`^${entry}$`))
  assert.ok(entries.length > 20, 'the matcher was not found')
  assert.ok(entries.some((entry) => entry.test('/stocks/AAPL')))
  const path = '/assistant-connect'
  assert.equal(API_SURFACES[path], 'public')
  assert.ok(!entries.some((entry) => entry.test(path)))
  // The frame is a site of its own.
  assert.ok(!('/assistant-frame' in API_SURFACES))
})

test('a feature is open to an account, locked by its plan, or closed, as the access answer says', () => {
  const answer = (allowed: boolean, reason: string) => ({ features: { 'research.ai': { allowed, reason } } })
  assert.equal(featureState(answer(true, 'authorized'), 'research.ai'), 'open')
  // The backend's two reasons for a closed feature close it whatever else the answer carries.
  for (const reason of ['feature_internal', 'feature_qa']) {
    assert.equal(featureState(answer(false, reason), 'research.ai'), 'closed')
    assert.equal(featureState(answer(true, reason), 'research.ai'), 'closed')
  }
  // Every other refusal is about the account (finance-backend `AuthorizationStore._decision`).
  for (const reason of ['entitlement_required', 'entitlement_expired', 'billing_stale', 'billing_unavailable', 'subscription_ineligible', 'policy_unconfigured', 'usage_policy_unconfigured'])
    assert.equal(featureState(answer(false, reason), 'research.ai'), 'locked', reason)
  // Left out of the answer is closed; an answer that could not be read is neither.
  assert.equal(featureState({ features: {} }, 'research.ai'), 'closed')
  assert.equal(featureState(answer(true, 'authorized'), 'atlas.pro'), 'closed')
  assert.equal(featureState(null, 'research.ai'), 'unavailable')
  // Only the literal `true` opens, and a refusal with no reason says nothing about the feature.
  assert.equal(featureState({ features: { 'research.ai': { allowed: 'true', reason: 'authorized' } } }, 'research.ai'), 'closed')
  assert.equal(featureState({ features: { 'research.ai': { allowed: false } } }, 'research.ai'), 'closed')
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
