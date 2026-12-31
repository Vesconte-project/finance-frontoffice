import { expect, test, type Page } from '@playwright/test'
import { hydrated } from './fixtures/hydrated'
import { streamed } from './fixtures/streaming'

/*
 * Listings we track and the display currency on the ticker pages, against the
 * synthetic won-listed QAK (e2e/fixtures/ticker-page.mjs: two tracked
 * listings, one primary) and the fixture backend's synthetic rates
 * (e2e/fixtures/display-currency.mjs: no KRW rate before 2019 nor in June
 * 2026). Every conversion is the backend's: the page only shows what
 * `?currency=` returned. The currency lives in the URL only.
 *
 * PLAYWRIGHT_CAPTURE_DIR=<dir> also writes the review screenshots.
 */

const captureDir = process.env.PLAYWRIGHT_CAPTURE_DIR?.trim()

async function capture(page: Page, name: string) {
  if (!captureDir) return
  // Let the chart's draw-in finish.
  await page.waitForTimeout(1500)
  await page.screenshot({ path: `${captureDir}/${name}.png`, fullPage: false })
}

async function noHorizontalOverflow(page: Page) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
  expect(overflow).toBeLessThanOrEqual(0)
}

const control = (page: Page) => page.getByRole('button', { name: /^Listings and currency/ })
const dialog = (page: Page) => page.getByRole('dialog', { name: 'Listings and currency' })

test.use({ viewport: { width: 1440, height: 900 } })

test('the page reads in the listing currency until a currency is chosen; nothing is remembered', async ({ page }) => {
  const currencyReads: string[] = []
  page.on('request', (request) => {
    if (new URL(request.url()).pathname === '/api/currencies') currencyReads.push(request.url())
  })
  await page.goto('/stocks/QAK')
  await hydrated(page)
  expect(currencyReads).toEqual([])
  await expect(page.locator('[data-ticker-price]')).toHaveText('₩75,000')
  await expect(page.locator('[data-ticker-price-converted]')).toHaveCount(0)
  await expect(page.locator('[data-currency-story]')).toHaveCount(0)
  await expect(control(page)).toHaveAccessibleName('Listings and currency: KRW listing')
  expect(await page.evaluate(() => Object.keys(window.localStorage).filter((key) => key.includes('currency')))).toEqual([])
})

test('the control lists the listings we track, each other one linking to its page, then the currencies', async ({ page }) => {
  await page.goto('/stocks/QAK')
  await control(page).click()
  const panel = dialog(page)
  await expect(panel).toBeVisible()

  // The listings are the page's segmented control; the current one is chosen.
  const listings = panel.locator('[data-tracked-listings="available"]')
  const listingSwitch = listings.getByRole('radiogroup', { name: 'Listings we track' })
  await expect(listingSwitch.getByRole('radio', { name: 'QAK · KRW' })).toHaveAttribute('aria-checked', 'true')
  await expect(listingSwitch.getByRole('radio', { name: 'QAKY · USD' })).toHaveAttribute('aria-checked', 'false')
  // Where the current listing trades is said in the traded-price row.
  const current = panel.locator('[data-currency-option=""] [data-listing-current="QAK"]')
  await expect(current).toContainText('KSC · South Korea')
  await expect(current).not.toContainText('XKRX')
  await expect(panel).not.toContainText(/all exchanges/i)

  const currencies = panel.locator('[data-display-currencies]')
  await expect(panel).toContainText('not a traded listing')
  // The listing's own currency is the default and is not offered twice.
  await expect(currencies.locator('[data-currency-option]')).toHaveText([/KRW/, /USD/, /EUR/])
  await expect(currencies.locator('[data-currency-option=""]')).toHaveAttribute('aria-current', 'true')
  await capture(page, 'qak-1440-listings-currency')

  // Escape closes it and focus returns to the control.
  await page.keyboard.press('Escape')
  await expect(panel).toBeHidden()
  await expect(control(page)).toBeFocused()
})

test('choosing another listing in the switch opens its page', async ({ page }) => {
  await page.goto('/stocks/QAK')
  await control(page).click()
  await dialog(page).getByRole('radio', { name: 'QAKY · USD' }).click()
  await expect(page).toHaveURL(/\/stocks\/QAKY$/)
})

test('choosing USD in the header converts the ticker page; there is no second toggle', async ({ page }) => {
  await page.goto('/stocks/QAK')
  await control(page).click()
  await dialog(page).locator('[data-currency-option="USD"]').click()
  await expect(page).toHaveURL(/\/stocks\/QAK\?currency=USD$/)
  await expect(control(page)).toBeFocused()
  await expect(control(page)).toHaveAccessibleName('Listings and currency: KRW listing, shown in USD')

  // Header: the original stays, the converted value is beside it.
  await expect(page.locator('[data-ticker-price]')).toHaveText('₩75,000')
  await expect(page.locator('[data-ticker-price-converted="USD"]')).toContainText('≈ $54.', { timeout: 15_000 })

  // The header choice is the only control: the chart follows it, no toggle under the chart.
  await expect(page.locator('[data-chart-currency-toggle]')).toHaveCount(0)
  await expect(page.locator('[data-currency-story="USD"]')).toBeVisible({ timeout: 15_000 })
  // A card is in one currency, never both: converted when every amount it draws converts.
  for (const card of ['net-cash', 'revenue']) {
    const text = await page.locator(`[data-fundamental-card="${card}"]`).textContent()
    expect(/₩/.test(text ?? '') && /\$/.test(text ?? '')).toBe(false)
  }

  // The tabs keep the currency and read their amounts in it.
  await expect(page.getByRole('link', { name: 'Fundamentals', exact: true })).toHaveAttribute('href', '/stocks/QAK/fundamentals?currency=USD')
  await page.goto('/stocks/QAK/fundamentals?currency=USD')
  await expect(page.locator('[data-ticker-price-converted="USD"]')).toContainText('≈ $', { timeout: 15_000 })
  // The fixture has no won rate before 2019, so ten years of dividends cannot all convert:
  // they stay in won, whole, and the tab says so.
  await expect(page.locator('#dividends')).toContainText('₩361')
  await expect(page.locator('#dividends')).not.toContainText(/\$\d+\.\d{2}/)
  await expect(page.locator('[data-currency-notice="USD"]')).toContainText('dividends')
  await expect(page.locator('[data-currency-notice="USD"]')).toContainText('stay in KRW')
})

test('the chart in USD uses each day’s backend value, and “What the currency did” splits the range return', async ({ page }) => {
  await page.goto('/stocks/QAK?currency=USD')
  const story = page.locator('#currency')
  const decomposition = story.locator('[data-currency-decomposition]')
  await expect(decomposition).toBeVisible({ timeout: 15_000 })
  await expect(decomposition.locator('dt')).toHaveText(['The company, in KRW', 'The currency, KRW against USD', 'Together, in USD'])
  for (const part of ['local', 'currency', 'converted']) {
    await expect(decomposition.locator(`[data-decomposition="${part}"]`)).toHaveText(/^[+−]\d+\.\d%$/)
  }
  // The split said in words, and both lines drawn from the same start.
  await expect(story.locator('[data-currency-story-sentence]')).toContainText('in USD')
  await expect(story.locator('[data-currency-story-sentence]')).toContainText('South Korean won')
  await expect(story.locator('[data-chart-variant="wide"] path').nth(2)).toBeAttached()
  // The fixture publishes no KRW rate in June 2026, inside the default one-year range.
  await expect(story.locator('[data-decomposition-range]')).toContainText(/\d+ days without a USD rate are left out\./)
  await expect(story.locator('[data-decomposition-range]')).toContainText('not a listing traded in USD')
  // Candles follow the currency too: the backend converts each day's bar.
  await expect(page.locator('[data-chart-kind-toggle]')).toBeVisible()
  await capture(page, 'qak-1440-chart-usd')

  // The split holds: (1 + USD) = (1 + KRW)(1 + currency), within rounding of one decimal.
  const [local, fx, usd] = await Promise.all(['local', 'currency', 'converted'].map(async (part) => {
    const value = await decomposition.locator(`[data-decomposition="${part}"]`).textContent()
    return Number((value ?? '').replace('−', '-').replace('+', '').replace('%', '')) / 100
  }))
  expect(Math.abs((1 + usd) - (1 + local) * (1 + fx))).toBeLessThan(0.003)

  // The chapter follows the chart's range: before 2019 there is no KRW rate, so ALL counts more left-out days.
  await page.getByRole('radiogroup', { name: 'Chart timeframe' }).getByRole('radio', { name: 'ALL', exact: true }).click()
  await expect(story.locator('[data-decomposition-range]')).toContainText(/\d{3,} days without a USD rate/)

  // Back to won, from the header: the chapter goes and candles return.
  await control(page).click()
  await dialog(page).locator('[data-currency-option=""]').click()
  await expect(page).toHaveURL(/\/stocks\/QAK$/)
  await expect(story).toHaveCount(0)
  await expect(page.locator('[data-chart-kind-toggle]')).toBeVisible()
})

test('unavailable or absent listings fail open; a currency the backend does not list is ignored', async ({ page }) => {
  await page.goto('/stocks/QAS')
  await control(page).click()
  await expect(dialog(page).locator('[data-tracked-listings="unavailable"]')).toContainText('We can’t show the listings we track for QAS right now.')
  await expect(dialog(page).locator('[data-currency-option]')).toHaveText([/USD/, /EUR/, /KRW/])
  await page.keyboard.press('Escape')

  // QAL has no listings block at all (an older backend): the section is not shown.
  await page.goto('/stocks/QAL')
  await control(page).click()
  await expect(dialog(page).locator('[data-tracked-listings]')).toHaveCount(0)
  await expect(dialog(page).locator('[data-display-currencies]')).toBeVisible()
  await page.keyboard.press('Escape')

  await page.goto('/stocks/QAK?currency=XYZ')
  await expect(page.locator('[data-ticker-price]')).toHaveText('₩75,000')
  await expect(page.locator('[data-ticker-price-converted]')).toHaveCount(0)
  await expect(page.locator('[data-currency-story]')).toHaveCount(0)
})

test('a dollar listing can show its price in euros', async ({ page }) => {
  await page.goto('/stocks/QAS?currency=EUR')
  await expect(page.locator('[data-ticker-price]')).toHaveText('$341.07')
  await expect(page.locator('[data-ticker-price-converted="EUR"]')).toContainText('≈ €', { timeout: 15_000 })
})

test('a listing quoted in pence reads in pounds, beside the price as quoted; its accounts keep their own currency', async ({ page }) => {
  await page.goto('/stocks/QAP')
  await expect(page.locator('[data-ticker-price]')).toHaveText('£75.00')
  await expect(page.locator('[data-ticker-price-quoted]')).toHaveText(', quoted as 7,500p')
  await expect(page.locator('[data-ticker-quote]')).toContainText('+£1.20')
  await expect(control(page)).toHaveAccessibleName('Listings and currency: GBP listing')
  await expect(page.locator('main')).toContainText('£5B')
  await expect(page.locator('[data-fundamental-card="net-cash"]')).toContainText('$2B')
  await capture(page, 'qap-1440-overview')
  await page.locator('[data-expand-chart]').click()
  await expect(page.getByRole('dialog')).toContainText(/Price chart · \w+ · GBP/)
  await expect(page.getByRole('dialog').locator('[data-expanded-chart-legend]')).toContainText('£75.00')
  await expect(page.locator('body')).not.toContainText('GBp')

  await page.goto('/stocks/QAP/ownership')
  await expect(page.locator('main')).toContainText(/→\s*to\s*£75\.00/)
  // No other listing has a second price.
  await page.goto('/stocks/QAS')
  await expect(page.locator('[data-ticker-price]')).toHaveText('$341.07')
  await expect(page.locator('[data-ticker-price-quoted]')).toHaveCount(0)
})

for (const width of [320, 390, 768, 1366, 1920]) {
  test(`the price as quoted fits the header at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 })
    await page.goto('/stocks/QAP')
    // The header is streamed: now and then the page has loaded and it is still unseen, with no box.
    await streamed(page)
    await expect(page.locator('[data-ticker-price-quoted]')).toBeVisible()
    const [price, quoted] = await Promise.all(['[data-ticker-price]', '[data-ticker-price-quoted]'].map((part) => page.locator(part).boundingBox()))
    expect(price && quoted).toBeTruthy()
    expect(quoted!.x + quoted!.width).toBeLessThanOrEqual(width)
    // Beside the price, on its line.
    expect(quoted!.x).toBeGreaterThanOrEqual(price!.x + price!.width)
    expect(quoted!.y).toBeLessThan(price!.y + price!.height)
    await noHorizontalOverflow(page)
    await capture(page, `qap-${width}-header`)
  })
}

test.describe('phone', () => {
  test.use({ viewport: { width: 375, height: 812 }, hasTouch: true, isMobile: true })

  test('the control, the dialog and the converted chart fit a 375px screen', async ({ page }) => {
    await page.goto('/stocks/QAK?currency=USD')
    await expect(page.locator('[data-ticker-price-converted="USD"]')).toContainText('≈ $', { timeout: 15_000 })
    // On a phone the control is a line in the ticker band's menu (PRD-84).
    await page.locator('[data-ticker-chrome="ready"]').getByRole('button', { name: 'Menu' }).click()
    await expect(page.getByRole('dialog', { name: 'Menu' })).toBeVisible()
    const box = await control(page).boundingBox()
    expect(box).not.toBeNull()
    await noHorizontalOverflow(page)
    await capture(page, 'qak-375-usd')

    await control(page).click()
    const panel = dialog(page)
    await expect(panel).toBeVisible()
    // Measure once the opening animation has settled.
    await panel.evaluate((element) => Promise.all(element.getAnimations().map((animation) => animation.finished)))
    const panelBox = await panel.boundingBox()
    expect(panelBox?.x ?? -1).toBeGreaterThanOrEqual(0)
    expect((panelBox?.x ?? 0) + (panelBox?.width ?? 0)).toBeLessThanOrEqual(375)
    // The listing switch is the shared segmented control, whose touch target
    // reaches past its 32px pill (SegmentedControl.module.css); rows are 44px.
    const rows = panel.locator('a[data-currency-option]')
    for (const row of await rows.all()) {
      expect((await row.boundingBox())?.height ?? 0).toBeGreaterThanOrEqual(44)
    }
    await capture(page, 'qak-375-dialog')
    await page.keyboard.press('Escape')
    await expect(panel).toBeHidden()
    await page.keyboard.press('Escape')
    await expect(page.getByRole('dialog', { name: 'Menu' })).toBeHidden()

    await expect(page.locator('#currency [data-currency-decomposition]')).toBeVisible({ timeout: 15_000 })
    await noHorizontalOverflow(page)
    await capture(page, 'qak-375-chart-usd')
  })
})

test('with reduced motion the dialog opens and closes without animation and keeps its content', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/stocks/QAK')
  await control(page).focus()
  await page.keyboard.press('Enter')
  await expect(dialog(page)).toBeVisible()
  await expect(dialog(page).locator('[data-tracked-listings="available"]')).toBeVisible()
  expect(await dialog(page).evaluate((element) => getComputedStyle(element).animationName)).toBe('none')
  await page.keyboard.press('Escape')
  await expect(dialog(page)).toBeHidden()
  await expect(control(page)).toBeFocused()
})

test('the expanded chart is in the chosen currency and compares several currencies from the same day', async ({ page }) => {
  await page.goto('/stocks/QAK?currency=USD')
  await page.locator('[data-expand-chart]').click()
  const chart = page.getByRole('dialog')
  await expect(chart).toContainText('Price chart · daily · USD')
  await expect(chart.locator('[data-expanded-chart-legend]')).toContainText('$')

  await chart.locator('[data-compare-toggle]').click()
  const compare = chart.locator('[data-currency-compare]')
  await expect(compare).toBeVisible()
  // The listing's line and the chosen currency's, from the same day.
  await expect(compare.locator('[data-compare-line="KRW"]')).toBeAttached({ timeout: 15_000 })
  await expect(compare.locator('[data-compare-line="USD"]')).toBeAttached({ timeout: 15_000 })
  // A third currency adds its own line.
  await compare.locator('[data-compare-currency="EUR"]').click()
  await expect(compare.locator('[data-compare-line="EUR"]')).toBeAttached({ timeout: 15_000 })
  await expect(compare.locator('[data-compare-currency="EUR"]')).toContainText(/[+−]?\d+\.\d%/)
  await expect(compare.locator('[data-compare-note]')).toContainText('from the same day at 0%')
  await capture(page, 'qak-1440-compare-currencies')

  // Back to the price chart.
  await chart.locator('[data-compare-toggle]').click()
  await expect(compare).toHaveCount(0)
  await expect(chart.locator('[data-expanded-chart-legend]')).toBeVisible()
})
