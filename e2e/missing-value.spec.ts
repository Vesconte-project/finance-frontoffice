import { expect, test, type Page } from '@playwright/test'

/*
 * The missing-value mark (founder decision FV-19, 2026-12-01): a dashed empty mark in the
 * value's place, never "—", a blank or 0, with its reason on every input: in the accessible
 * name, in a tip on hover and on keyboard focus, and on a tap for touch, where there is no hover.
 * The income ranking's method rail has measures with no weight: each shows the mark.
 */

const mark = (page: Page) => page.getByRole('button', { name: 'Yield weight: Not weighted' })

/** Text nodes that are only a dash: a value drawn as a dash. Dashes inside prose are punctuation. */
async function dashValues(page: Page) {
  return page.locator('main').evaluate((main) => {
    const walker = document.createTreeWalker(main, NodeFilter.SHOW_TEXT)
    let count = 0
    for (let node = walker.nextNode(); node; node = walker.nextNode()) if (/^\s*[—–]\s*$/.test(node.textContent ?? '')) count++
    return count
  })
}

async function sidewaysOverflow(page: Page) {
  return page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
}

test.describe('missing-value mark', () => {
  test('names its reason, opens on hover and focus, and closes on Escape', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto('/picks/income')
    await expect(mark(page)).toBeVisible()
    await expect(page.locator('[data-missing-value][data-reason="Not weighted"]')).toHaveCount(3)
    expect(await dashValues(page)).toBe(0)

    await mark(page).hover()
    await expect(page.getByRole('tooltip')).toHaveText('Not weighted')
    await page.mouse.move(0, 0)
    await expect(page.getByRole('tooltip')).toHaveCount(0)

    // Keyboard focus (focus-visible) opens it too.
    await page.keyboard.press('Tab')
    await mark(page).focus()
    await expect(mark(page)).toBeFocused()
    await expect(page.getByRole('tooltip')).toHaveText('Not weighted')
    await expect(mark(page)).toHaveAttribute('aria-describedby', /.+/)
    await page.keyboard.press('Escape')
    await expect(page.getByRole('tooltip')).toHaveCount(0)
  })

  test('opens on a tap, closes on a tap elsewhere, and keeps a 320 px page from scrolling sideways', async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width: 320, height: 568 }, hasTouch: true, isMobile: true })
    const page = await context.newPage()
    await page.goto('/picks/income')
    await expect(mark(page)).toBeVisible()
    await mark(page).tap()
    const tip = page.getByRole('tooltip')
    await expect(tip).toHaveText('Not weighted')
    const box = await tip.boundingBox()
    expect(box).not.toBeNull()
    expect(box!.x).toBeGreaterThanOrEqual(0)
    expect(box!.x + box!.width).toBeLessThanOrEqual(320)
    expect(await sidewaysOverflow(page)).toBeLessThanOrEqual(1)
    // The mark is a target of at least 24 px for a finger.
    const target = await mark(page).evaluate((element) => {
      const hit = getComputedStyle(element, '::before')
      const rect = element.getBoundingClientRect()
      return { height: rect.height - 2 * parseFloat(hit.top), width: rect.width - 2 * parseFloat(hit.left) }
    })
    expect(target.height).toBeGreaterThanOrEqual(24)
    await page.locator('h1').first().tap()
    await expect(tip).toHaveCount(0)
    await context.close()
  })
})
