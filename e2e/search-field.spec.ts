import { expect, test, type Page } from './fixtures/test'
import { mount, serveComponent } from './fixtures/mount'
import { hydrated } from './fixtures/hydrated'
import { serveSearch } from './fixtures/search'

/*
 * The site search's own state (components/search/TickerSearchCombobox.tsx): which row is marked, the
 * placeholder of the homepage field, this browser's recent picks, and what is asked of the site's server, when, and what the
 * reader sees when it is slow, refuses or does not answer.
 */

const items = [
  { id: 'AAPL', kind: 'company', name: 'Alpha One', exchange: 'NASDAQ', hasSignals: true },
  { id: 'AMZN', kind: 'company', name: 'Alpha Two', exchange: 'NASDAQ', hasSignals: true },
  { id: 'AMD', kind: 'company', name: 'Alpha Three', exchange: 'NASDAQ', hasSignals: true },
]
const PLACEHOLDER = 'Search a company'

async function open(page: Page) {
  await page.route('**/api/analytics/event', (route) => route.fulfill({ status: 204 }))
  return serveSearch(page, items)
}

const field = (page: Page) => page.locator('[data-dock-search] input[role="combobox"]')
async function openField(page: Page) {
  await page.locator('[data-dock-search] .dock-search__field').click()
  await expect(field(page)).toBeFocused()
}

test('other results drop the marked row; the same results keep it', async ({ page }) => {
  await open(page)
  await page.goto('/')
  await openField(page)
  const input = field(page)
  await input.fill('alpha')
  await expect(page.getByRole('option')).toHaveCount(3)
  await input.press('ArrowDown')
  await input.press('ArrowDown')
  await expect(page.getByRole('option').nth(1)).toHaveAttribute('aria-selected', 'true')
  await input.press('End')
  await input.press('Space')
  await expect(input).toHaveValue('alpha ')
  await expect(page.getByRole('option').nth(1)).toHaveAttribute('aria-selected', 'true')
  await input.pressSequentially('t')
  await expect(page.getByRole('option')).toHaveCount(2)
  await expect(page.locator('[role="option"][aria-selected="true"]')).toHaveCount(0)
  await expect(input).not.toHaveAttribute('aria-activedescendant', /.+/)
})

test('reduced motion: the placeholder holds still', async ({ page }) => {
  await open(page)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.clock.install()
  await page.goto('/')
  await hydrated(page)
  await page.clock.fastForward(12_000)
  await expect(field(page)).toHaveAttribute('placeholder', PLACEHOLDER)
})

const words = (search: { asked: Array<Record<string, unknown>> }) => search.asked.map((question) => question.words)
const listbox = (page: Page) => page.getByRole('listbox')
const input = (page: Page) => page.getByRole('combobox', { name: 'Ticker' })
const opened = (page: Page) => page.evaluate(() => (window as unknown as { opened?: string }).opened ?? null)

/** The field alone, with a router that writes down where it was sent. */
async function alone(page: Page, props: Record<string, unknown> = {}) {
  const search = await serveSearch(page, items, 'http://component.test/api/**')
  await serveComponent(page, 'components/PerformanceTickerAutocomplete.tsx', {
    'next/navigation': "exports.useRouter = () => ({ push(to) { window.opened = to } }); exports.usePathname = () => '/'",
    '@/components/motion/ScrollRuntime': 'exports.useScrollRuntime = () => ({ runtime: { scrollTo() {} } })',
    '@/lib/analytics': 'exports.trackEvent = (...sent) => { (window.measured ??= []).push(sent) }',
    '@/lib/universe-flight': 'exports.flyToTicker = () => {}',
  })
  await mount(page, { initialTicker: '', ...props })
  return search
}

test('nothing is asked before the field is used; recent picks lead the list, and nothing is kept in the tab', async ({ page }) => {
  const errors: string[] = [], addresses: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()) })
  page.on('request', (request) => addresses.push(request.url()))
  await page.addInitScript(() => {
    localStorage.setItem('spy_recent_tickers_v1', JSON.stringify(['AMD']))
    localStorage.setItem('spy_recent_tickers_saved_v1', String(Date.now()))
  })
  const search = await alone(page)
  await page.waitForTimeout(300)
  expect(search.asked).toEqual([])
  await input(page).click()
  await expect(page.getByRole('option').first()).toHaveAccessibleName(/^Alpha Three, AMD, .*Recent$/)
  await input(page).fill('alpha')
  await expect(page.getByRole('option')).toHaveCount(3)
  expect(search.asked).toEqual([{ words: '', recent: ['AMD'] }, { words: 'alpha', recent: ['AMD'] }])
  // Rubbed out and typed again: already answered here.
  await input(page).fill('')
  await expect(page.getByRole('option').first()).toHaveAccessibleName(/Recent$/)
  await input(page).fill('alpha')
  await expect(page.getByRole('option').first()).not.toHaveAccessibleName(/Recent$/)
  expect(search.asked).toHaveLength(2)
  expect(addresses.filter((url) => /alpha|AMD/i.test(decodeURIComponent(url)))).toEqual([])
  expect(await page.evaluate(() => JSON.stringify(sessionStorage))).not.toMatch(/alpha/i)
  // What is measured is how long the words were and how many rows came, never which.
  await input(page).press('Enter')
  await expect.poll(() => opened(page)).not.toBe(null)
  expect(await page.evaluate(() => JSON.stringify((window as unknown as { measured?: unknown }).measured))).not.toMatch(/alpha|AAPL|AMZN|AMD/i)
  expect(errors).toEqual([])
})

test('keys typed fast are asked together, and the last words are always asked', async ({ page }) => {
  const search = await alone(page)
  await input(page).click()
  await input(page).pressSequentially('alpha three', { delay: 30 })
  await expect.poll(() => words(search).at(-1)).toBe('alpha three')
  await expect(page.getByRole('option')).toHaveCount(1)
  expect(words(search).length).toBeLessThan(7)
})

test('an answer that arrives late never takes the place of a later one', async ({ page }) => {
  const search = await alone(page)
  const held = (() => { let release = () => {}; const until = new Promise<void>((resolve) => { release = resolve }); return { until, release } })
  const late = held(), last = held()
  search.held = ({ words: asked }) => (asked === 'alpha t' ? late.until : asked === 'alpha three' ? last.until : undefined)
  await input(page).click()
  await input(page).fill('alpha t')
  await expect.poll(() => words(search)).toContain('alpha t')
  await input(page).fill('alpha th')
  await expect(page.getByRole('option')).toHaveCount(1)
  // The next words are on their way, so the field shows the newest answer it has.
  await input(page).fill('alpha three')
  await expect.poll(() => words(search)).toContain('alpha three')
  const arrived = page.waitForResponse((response) => response.request().postData()?.includes('"alpha t"') ?? false)
  late.release()
  await arrived
  await page.waitForTimeout(150)
  await expect(page.getByRole('option')).toHaveCount(1)
  last.release()
  await expect(listbox(page)).toHaveAttribute('aria-busy', 'false')
  await expect(page.getByRole('option')).toHaveAccessibleName(/^Alpha Three/)
})

test('Enter before the answer opens the first row for the words typed, not for the ones before', async ({ page }) => {
  const search = await alone(page)
  await input(page).click()
  await input(page).fill('alpha')
  await expect(page.getByRole('option')).toHaveCount(3)
  let release = () => {}
  const slow = new Promise<void>((resolve) => { release = resolve })
  search.held = () => slow
  await input(page).fill('alpha three')
  await input(page).press('Enter')
  await page.waitForTimeout(300)
  expect(await opened(page)).toBe(null)
  release()
  await expect.poll(() => opened(page)).toBe('/stocks/AMD#signals')
})

test('a slow server: the field says it is loading, and words that changed give up an Enter', async ({ page }) => {
  const search = await alone(page)
  let release = () => {}
  const slow = new Promise<void>((resolve) => { release = resolve })
  search.held = () => slow
  await input(page).click()
  await input(page).fill('alpha o')
  await input(page).press('Enter')
  await expect(listbox(page).getByRole('status')).toHaveText('Loading…')
  await expect(listbox(page)).toHaveAttribute('aria-busy', 'true')
  await input(page).fill('alpha t')
  release()
  await expect(page.getByRole('option')).toHaveCount(2)
  await expect(listbox(page)).toHaveAttribute('aria-busy', 'false')
  expect(await opened(page)).toBe(null)
})

test('a search that fails says so to everyone, and Enter, the button or another word asks again', async ({ page }) => {
  const search = await alone(page)
  search.fail = true
  await input(page).click()
  await input(page).fill('alpha')
  const problem = listbox(page).getByRole('status').filter({ hasText: 'Search isn’t working right now.' })
  await expect(problem).toBeVisible()
  const asked = search.asked.length
  await page.waitForTimeout(500)
  expect(search.asked.length, 'nothing is asked again by itself').toBe(asked)
  await problem.getByRole('button', { name: 'Try again' }).click()
  await expect.poll(() => search.asked.length).toBe(asked + 1)
  await expect(problem).toBeVisible()
  await expect(input(page)).toBeFocused()
  search.fail = false
  await problem.getByRole('button', { name: 'Try again' }).click()
  await expect(page.getByRole('option')).toHaveCount(3)
  await expect(problem).toHaveCount(0)
  search.fail = true
  await input(page).fill('alpha tw')
  await expect(problem).toBeVisible()
  search.fail = false
  await input(page).press('Enter')
  await expect.poll(() => opened(page)).toBe('/stocks/AMZN#signals')
})

test('past the limit the field says when it goes on, asks nothing meanwhile, and goes on by itself', async ({ page }) => {
  const search = await alone(page)
  await input(page).click()
  await input(page).fill('alpha')
  await expect(page.getByRole('option')).toHaveCount(3)
  search.limit = 2
  await input(page).fill('alpha t')
  await expect(listbox(page).getByRole('status')).toContainText('That was a lot of searches in a short time.')
  await expect(listbox(page).getByRole('status')).toContainText('Search continues by itself in 2 seconds.')
  const asked = search.asked.length
  search.limit = null
  await input(page).fill('alpha th')
  await input(page).fill('alpha three')
  await page.waitForTimeout(500)
  expect(search.asked.length).toBe(asked)
  await expect(page.getByRole('option')).toHaveCount(1)
  expect(words(search).at(-1)).toBe('alpha three')
  expect(search.asked.length).toBe(asked + 1)
})

test('without a connection the field says so, and nothing is offered from a copy', async ({ page, context }) => {
  await alone(page)
  await page.unroute('http://component.test/api/**')
  await input(page).click()
  await context.setOffline(true)
  await input(page).fill('alpha')
  await expect(listbox(page).getByText('Search isn’t working right now.')).toBeVisible()
  await expect(page.getByRole('option')).toHaveCount(0)
})

test('a new starting value replaces what the field holds; the same one leaves it', async ({ page }) => {
  await alone(page, { initialTicker: 'AMD' })
  const field = page.getByRole('combobox', { name: 'Ticker' })
  await expect(field).toHaveValue('AMD')
  await field.fill('alpha')
  await expect(page.getByRole('option')).toHaveCount(3)
  await field.press('ArrowDown')
  await mount(page, { initialTicker: 'AMD' })
  await expect(field).toHaveValue('alpha')
  await expect(page.locator('[role="option"][aria-selected="true"]')).toHaveCount(1)
  await mount(page, { initialTicker: 'AAPL' })
  await expect(field).toHaveValue('AAPL')
  await expect(page.locator('[role="option"][aria-selected="true"]')).toHaveCount(0)
})

const stocks = [
  ...items,
  { id: 'SAP', kind: 'company', name: 'Sigma Software', exchange: 'NYQ', entity_id: 'e1', sibling_symbols: ['SAP', 'SAP.DE'] },
  { id: 'currency:alpha-crown', kind: 'currency', slug: 'alpha-crown', name: 'Alpha crown' },
]

const LINK = "exports.default = (props) => require('react').createElement('a', props)"

test('the stock picker searches companies and funds alone, and adds the first row for the words typed', async ({ page }) => {
  const search = await serveSearch(page, stocks, 'http://component.test/api/**')
  await serveComponent(page, 'e2e/fixtures/stock-picker.tsx', { 'next/link': LINK })
  await mount(page, { chosen: ['AAPL'] })
  const input = page.getByRole('searchbox', { name: 'Add a stock' }), rows = page.getByRole('list', { name: 'Suggestions' }).getByRole('button'), chosen = page.getByRole('list', { name: 'Chosen stocks' }).getByRole('listitem')
  await expect(input).toHaveAttribute('placeholder', 'Search 4 symbols')
  await input.fill('alpha')
  await expect(rows).toHaveText([/AMD/, /AMZN/])
  let release = () => {}
  const slow = new Promise<void>((resolve) => { release = resolve })
  search.held = () => slow
  await input.fill('sigma')
  await input.press('Enter')
  await page.waitForTimeout(300)
  await expect(chosen).toHaveCount(1)
  release()
  await expect(chosen).toHaveText([/^AAPL/, /^SAP/])
  await expect(input).toHaveValue('')
  expect(search.asked.every(({ among }) => among === 'listings')).toBe(true)
})

test('pasted symbols are asked for at once; those not listed stay in view, and a failure keeps what was pasted', async ({ page }) => {
  const search = await serveSearch(page, stocks, 'http://component.test/api/**')
  await serveComponent(page, 'e2e/fixtures/stock-picker.tsx', { 'next/link': LINK })
  await mount(page)
  const paste = page.getByRole('textbox', { name: 'Paste tickers' }), chosen = page.getByRole('list', { name: 'Chosen stocks' }).getByRole('listitem')
  await expect(paste).toBeEnabled()
  const before = search.asked.length
  search.fail = true
  await paste.fill('amd, sap.de nope AAPL')
  await page.getByRole('button', { name: 'Add', exact: true }).click()
  await expect(page.getByRole('status')).toContainText('Search isn’t working right now.')
  await expect(paste).toHaveValue('amd, sap.de nope AAPL')
  search.fail = false
  await page.getByRole('button', { name: 'Try again' }).click()
  await expect(chosen).toHaveText([/^AMD/, /^AAPL/])
  await expect(page.locator('[data-pasted-not-added]')).toContainText('SAP.DE NOPE')
  await expect(page.getByRole('status')).toHaveCount(0)
  expect(search.asked.slice(before)).toEqual([{ symbols: ['AMD', 'SAP.DE', 'NOPE', 'AAPL'] }, { symbols: ['AMD', 'SAP.DE', 'NOPE', 'AAPL'] }])
})

test('the stock picker that cannot reach the list says so, and asks again', async ({ page }) => {
  const search = await serveSearch(page, stocks, 'http://component.test/api/**')
  search.fail = true
  await serveComponent(page, 'e2e/fixtures/stock-picker.tsx', { 'next/link': LINK })
  await mount(page)
  await expect(page.getByRole('searchbox')).toHaveCount(0)
  search.fail = false
  await page.getByRole('button').first().click()
  await expect(page.getByRole('searchbox', { name: 'Add a stock' })).toBeEnabled()
})

test('the compact header asks for the name of its company once, when the heading has gone', async ({ page }) => {
  const search = await serveSearch(page, stocks, 'http://component.test/api/**')
  await serveComponent(page, 'components/header-menu/HeaderContext.tsx', {
    'next/link': LINK,
    'next/navigation': "exports.usePathname = () => '/stocks/SAP.DE'",
    '@/components/motion/ScrollRuntime': 'exports.useScrollRuntime = () => ({ runtime: { scrollTo() {} }, reducedMotion: false })',
  })
  await page.evaluate(() => document.body.insertAdjacentHTML('beforeend', '<main><h1 style="margin-top:120px">Sigma</h1><div style="height:3000px"></div></main>'))
  await mount(page)
  const back = page.getByRole('button', { name: /back to top/ })
  await expect(back).toBeAttached()
  await page.waitForTimeout(300)
  expect(search.asked).toEqual([])
  await page.evaluate(() => window.scrollTo(0, 1500))
  await expect(back).toHaveAccessibleName(/^Sigma Software, /)
  await page.evaluate(() => window.scrollTo(0, 0))
  await page.evaluate(() => window.scrollTo(0, 1500))
  await page.waitForTimeout(200)
  expect(search.asked).toEqual([{ symbols: ['SAP.DE'] }])
})
