import { expect, test } from './fixtures/test'

/**
 * On a phone the band of an instrument stays over its page, folded to as many lines as its figures take. What a reader is
 * brought to stops right under it, whatever the kind of page and however narrow the phone.
 */
const PAGES = ['/stocks/QAS', '/funds/QAFLC', '/countries/qa-north', '/currencies/qa-mark', '/commodities/qa-oil', '/indices/qa-prices', '/crypto/qa-bit', '/yields/qa-land', '/central-banks/qa-reserve', '/credit/qa-bonds', '/economy/qa-prices']

test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, contextOptions: { reducedMotion: 'reduce' } })

for (const address of PAGES) {
  test(`a chapter of ${address} stops under the band`, async ({ page }) => {
    await page.goto(address)
    const chapters = page.locator('[data-arrival-part="content"] [data-research-chapter][id]:visible')
    await expect(chapters.nth(1)).toBeVisible({ timeout: 15_000 })
    const id = await chapters.nth(1).getAttribute('id')
    for (const width of [390, 320]) {
      await page.setViewportSize({ width, height: 844 })
      // As a link to the chapter does, from further down the page, where the band is folded.
      await page.evaluate(() => window.scrollTo(0, 600))
      await expect(page.locator('html')).toHaveClass(/chrome-scrolled/)
      await expect.poll(() => page.evaluate((target) => {
        const chapter = document.getElementById(target)!
        chapter.scrollIntoView({ behavior: 'instant', block: 'start' })
        return Math.abs(Math.round(chapter.getBoundingClientRect().top - document.querySelector('[data-ticker-hero]')!.firstElementChild!.getBoundingClientRect().bottom))
      }, id!), { timeout: 10_000, message: `${width} px` }).toBe(0)
    }
  })
}
