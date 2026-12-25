import { expect, test, type Page } from '@playwright/test'
import { mount, serveComponent } from './fixtures/mount'

/*
 * The site search's own state (components/search/TickerSearchCombobox.tsx): which row is marked, the typed
 * examples in the empty homepage field, this browser's recent picks, and how often the index is asked for.
 */

const items = [
  { id: 'AAPL', kind: 'company', name: 'Alpha One', exchange: 'NASDAQ', hasSignals: true },
  { id: 'AMZN', kind: 'company', name: 'Alpha Two', exchange: 'NASDAQ', hasSignals: true },
  { id: 'AMD', kind: 'company', name: 'Alpha Three', exchange: 'NASDAQ', hasSignals: true },
]
const PLACEHOLDER = 'Search a ticker or company…'

/** Answers the ticker index and counts how often it is asked for; `fail` refuses it. */
async function serveIndex(page: Page) {
  const index = { asked: 0, fail: false, held: null as Promise<void> | null }
  await page.route('**/api/analytics/event', (route) => route.fulfill({ status: 204 }))
  await page.route('**/api/tickers/index', async (route) => {
    index.asked += 1
    if (index.held) await index.held
    return index.fail ? route.fulfill({ status: 500, json: { error: 'down' } }) : route.fulfill({ json: { items } })
  })
  return index
}

const field = (page: Page) => page.locator('[data-dock-search] input[role="combobox"]')
async function openField(page: Page) {
  await page.locator('[data-dock-search] .dock-search__field').click()
  await expect(field(page)).toBeFocused()
}

test('other results drop the marked row; the same results keep it', async ({ page }) => {
  await serveIndex(page)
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

test('the typed examples stop when the field is used, and come back from its real placeholder', async ({ page }) => {
  await serveIndex(page)
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.clock.install()
  await page.goto('/')
  const input = field(page)
  await expect(input).toHaveAttribute('placeholder', PLACEHOLDER)
  await page.waitForLoadState('networkidle')
  // seven seconds after it is ready, the placeholder is erased letter by letter
  await page.clock.fastForward(7_100)
  await expect(input).not.toHaveAttribute('placeholder', PLACEHOLDER)
  await openField(page)
  await expect(input).toHaveAttribute('placeholder', PLACEHOLDER)
  await input.press('Escape')
  // closed again, it holds the real placeholder for the same wait, then starts over from it
  await page.clock.fastForward(6_000)
  await expect(input).toHaveAttribute('placeholder', PLACEHOLDER)
  await page.clock.fastForward(1_100)
  await expect(input).toHaveAttribute('placeholder', new RegExp(`^${PLACEHOLDER.slice(0, 20)}`))
  await expect(input).not.toHaveAttribute('placeholder', PLACEHOLDER)
})

test('reduced motion: the placeholder holds still', async ({ page }) => {
  await serveIndex(page)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.clock.install()
  await page.goto('/')
  await page.waitForLoadState('networkidle')
  await page.clock.fastForward(12_000)
  await expect(field(page)).toHaveAttribute('placeholder', PLACEHOLDER)
})

test('the index is asked for once in a tab, and recent picks lead the list', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()) })
  await page.addInitScript(() => {
    localStorage.setItem('spy_recent_tickers_v1', JSON.stringify(['AMD']))
    localStorage.setItem('spy_recent_tickers_saved_v1', String(Date.now()))
  })
  const index = await serveIndex(page)
  let release = () => {}
  index.held = new Promise((resolve) => { release = resolve })
  await page.goto('/')
  const search = page.locator('[data-dock-search] .ticker-search__root')
  await expect(search.locator('.animate-spin').first()).toBeAttached()
  release()
  await expect(search.locator('.animate-spin')).toHaveCount(0)
  await openField(page)
  await expect(page.getByRole('option').first()).toHaveAccessibleName(/^Alpha Three, AMD, .*Recent$/)
  await field(page).fill('alpha')
  await expect(page.getByRole('option')).toHaveCount(3)
  expect(index.asked).toBe(1)

  // the tab keeps its copy: another page load asks nothing and never shows as loading
  await page.reload()
  await openField(page)
  await expect(page.getByRole('option').first()).toHaveAccessibleName(/^Alpha Three, AMD, .*Recent$/)
  await expect(search.locator('.animate-spin')).toHaveCount(0)
  await page.waitForLoadState('networkidle')
  expect(index.asked).toBe(1)
  expect(errors).toEqual([])
})

test('an index that fails says so, and using the field again asks again', async ({ page }) => {
  const index = await serveIndex(page)
  index.fail = true
  await page.goto('/')
  await openField(page)
  await field(page).fill('alpha')
  const listbox = page.locator('[data-dock-search] [role="listbox"]')
  await expect(listbox.getByText('Search isn’t working right now.')).toBeVisible()
  await page.waitForLoadState('networkidle')
  const asked = index.asked
  index.fail = false
  await field(page).pressSequentially(' ')
  await expect(page.getByRole('option')).toHaveCount(3)
  await expect(listbox.getByText('Search isn’t working right now.')).toHaveCount(0)
  expect(index.asked).toBe(asked + 1)
})

test('a new starting value replaces what the field holds; the same one leaves it', async ({ page }) => {
  await page.route('http://component.test/api/**', (route) => route.fulfill({ json: { items } }))
  await serveComponent(page, 'components/PerformanceTickerAutocomplete.tsx', {
    'next/navigation': "exports.useRouter = () => ({ push() {} }); exports.usePathname = () => '/'",
    '@/components/motion/ScrollRuntime': 'exports.useScrollRuntime = () => ({ runtime: { scrollTo() {} } })',
    '@/lib/analytics': 'exports.trackEvent = () => {}',
    '@/lib/universe-flight': 'exports.flyToTicker = () => {}',
  })
  await mount(page, { initialTicker: 'AMD' })
  const input = page.getByRole('combobox', { name: 'Ticker' })
  await expect(input).toHaveValue('AMD')
  await input.fill('alpha')
  await expect(page.getByRole('option')).toHaveCount(3)
  await input.press('ArrowDown')
  await mount(page, { initialTicker: 'AMD' })
  await expect(input).toHaveValue('alpha')
  await expect(page.locator('[role="option"][aria-selected="true"]')).toHaveCount(1)
  await mount(page, { initialTicker: 'AAPL' })
  await expect(input).toHaveValue('AAPL')
  await expect(page.locator('[role="option"][aria-selected="true"]')).toHaveCount(0)
})
