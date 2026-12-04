import { expect, test, type Page } from '@playwright/test'

// The region strip at real counts: the fixture backend started with E2E_STUB_REGIONS=40 serves a week
// of 40 regions (e2e/fixtures/atlas-many-regions.mjs), in any tier.
test.skip(process.env.E2E_STUB_REGIONS !== '40', 'needs the fixture backend serving 40 regions')

function watchConsole(page: Page): string[] {
  const errors: string[] = []
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text())
  })
  page.on('pageerror', (error) => errors.push(error.message))
  return errors
}

const strip = (page: Page) => page.getByRole('toolbar', { name: /^Regions, sized by/ })

async function open(page: Page, width: number) {
  await page.setViewportSize({ width, height: width < 600 ? 740 : 900 })
  await page.goto('/markets/network')
  await expect(page.getByRole('application', { name: /Relationship atlas/ })).toBeVisible({ timeout: 30_000 })
  await expect(strip(page).getByRole('button', { name: /more regions/ })).toBeVisible()
}

/** Every press target in the bar is at least 24 px wide, and the bar does not overflow. */
async function expectReadable(page: Page) {
  const widths = await strip(page).getByRole('button').evaluateAll((buttons) => buttons.map((button) => button.getBoundingClientRect().width))
  expect(Math.min(...widths)).toBeGreaterThanOrEqual(23.5)
  const bar = await strip(page).evaluate((element) => ({ scroll: element.scrollWidth, client: element.clientWidth }))
  expect(bar.scroll).toBeLessThanOrEqual(bar.client + 1)
}

for (const width of [375, 1440]) {
  test(`40 regions: 24 px segments, the smallest merged into "+N", which opens into them, at ${width}px`, async ({ page }) => {
    const errors = watchConsole(page)
    await open(page, width)
    await expect(page.locator('[data-atlas-strip] p')).toHaveText('40 regions · by companies')
    await expectReadable(page)
    const more = strip(page).getByRole('button', { name: /more regions/ })
    const merged = Number((await more.getAttribute('aria-label'))!.match(/^(\d+) more regions/)![1])
    const zones = strip(page).locator('[data-kind="zone"]')
    expect((await zones.count()) + merged).toBe(40)

    if (width >= 1440) {
      // every segment wide enough for its name says it
      const unnamed = await zones.evaluateAll((buttons) => buttons.filter((button) => {
        const name = button.querySelector('[data-part]') as HTMLElement
        return button.getAttribute('data-fit') === 'none' && name.scrollWidth + 12 <= button.clientWidth
      }).length)
      expect(unnamed).toBe(0)
    }

    // pointing at the "+N" says what it holds; pressing it opens them, behind a way back
    await more.hover()
    await expect(page.locator('[data-atlas-strip] p')).toHaveText(new RegExp(`^${merged} more regions · \\d+ companies$`, 'i'))
    await more.click()
    const back = strip(page).getByRole('button', { name: 'Back to every region' })
    await expect(back).toBeVisible()
    await expectReadable(page)
    // a merged region is now its own segment and opens its panel
    const opened = strip(page).locator('[data-kind="zone"]').first()
    const name = (await opened.getAttribute('aria-label'))!.split(',')[0]
    await opened.click()
    await expect(page.getByRole('complementary', { name: 'Details' }).getByRole('heading', { name })).toBeVisible({ timeout: 30_000 })

    // the keyboard: back to every region, then Enter on the "+N" moves focus into what it held
    await back.focus()
    await page.keyboard.press('Enter')
    await expect(strip(page).getByRole('button', { name: /more regions/ })).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(strip(page).locator('[data-kind="zone"]').first()).toBeFocused()
    expect(errors).toEqual([])
  })
}
