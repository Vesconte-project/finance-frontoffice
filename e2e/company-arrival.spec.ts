import { expect, test, type Page } from '@playwright/test'

/**
 * From the homepage's search into a company page (lib/universe-flight): the header and the loading
 * mark come in once and stay, even when the company's data arrives while they are still rising.
 * QAWAIT's summary is late by about the time the rise takes (scripts/e2e-backend-stub.mjs).
 */
type Frame = { at: number; name: number | null; tabs: number | null; chrome: string | null; mark: number | null; text: boolean }

async function openFromHomepage(page: Page, ticker: string) {
  await page.goto('/')
  const input = page.locator('[data-dock-search] input')
  await page.locator('[data-dock-search] .dock-search__field').click()
  await expect(input).toBeFocused()
  await input.fill(ticker)
  await expect(page.getByRole('option', { name: new RegExp(ticker) }).first()).toBeVisible()
  await page.evaluate(() => {
    const frames: Frame[] = []
    const shown = (selector: string) => {
      const start = document.querySelector(`[data-stock-ticker-layout] ${selector}`)
      if (!start) return null
      let opacity = 1
      for (let el: Element | null = start; el; el = el.parentElement) opacity *= Number(getComputedStyle(el).opacity)
      return Number(opacity.toFixed(3))
    }
    const began = performance.now()
    const note = () => {
      frames.push({
        at: Math.round(performance.now() - began),
        name: shown('[data-ticker-name]'),
        tabs: shown('[data-ticker-navigation]'),
        chrome: document.querySelector('[data-ticker-chrome]')?.getAttribute('data-ticker-chrome') ?? null,
        mark: shown('[data-ticker-research-loading]'),
        text: Boolean(document.querySelector('[data-stock-ticker-layout]')?.textContent?.includes('Loading ticker data')),
      })
      requestAnimationFrame(note)
    }
    requestAnimationFrame(note)
    Object.assign(window, { arrivalFrames: frames })
  })
  await input.press('Enter')
  await expect(page).toHaveURL(new RegExp(`/stocks/${ticker}$`))
  await expect(page.locator('[data-ticker-chrome="ready"]')).toBeVisible()
  await page.waitForTimeout(1500)
  return page.evaluate(() => (window as unknown as { arrivalFrames: Frame[] }).arrivalFrames)
}

/** The most an element lost after having come in; 0 when it only ever rises. */
function mostLost(values: Array<number | null>) {
  let best = 0, lost = 0
  for (const value of values) {
    if (value === null) continue
    lost = Math.max(lost, best - value)
    best = Math.max(best, value)
  }
  return lost
}

test('the company header comes in once, though its data arrives while it rises', async ({ page }) => {
  const frames = await openFromHomepage(page, 'QAWAIT')
  const on = frames.filter((f) => f.chrome)
  expect(on.some((f) => f.chrome === 'loading')).toBe(true)
  expect(mostLost(on.map((f) => f.name))).toBeLessThan(0.15)
  expect(mostLost(on.map((f) => f.tabs))).toBeLessThan(0.15)
  expect(on.at(-1)).toMatchObject({ name: 1, tabs: 1 })
})

test('one loading mark holds the content from the first frame until the company is drawn', async ({ page }) => {
  const frames = await openFromHomepage(page, 'QAWAIT')
  expect(frames.some((f) => f.text)).toBe(false)
  expect(mostLost(frames.map((f) => f.mark))).toBeLessThan(0.15)
})
