import { expect, test, type Locator, type Page } from '@playwright/test'
import { COMPARE, COMPARE_TITLE, CREATE_ACCOUNT, INTERNAL_NOTE, NOT_ON_SALE, PAGE_TITLE, PLAN_BOXES, READ_FAQ, YOUR_PLAN, type PlanId, type ReaderPlan } from '../components/plans/words'

/*
 * The plans page: `/pricing` as a visitor gets it, and `/qa/plans`, the same page told who reads it.
 * Which plan an account's answer names is a unit test's (`tests/plans-page.test.ts`).
 */

const SIGNED_IN: readonly ReaderPlan[] = ['free', 'pro', 'premium', 'internal', 'unknown']

const box = (page: Page, id: PlanId) => page.locator(`[data-plan="${id}"]`)
const create = (page: Page) => page.locator('main').getByRole('link', { name: CREATE_ACCOUNT })
const fold = (page: Page) => page.getByRole('button', { name: COMPARE_TITLE })
const table = (page: Page) => page.getByRole('table', { name: COMPARE_TITLE })
const sideways = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)

async function sample(page: Page, reader: ReaderPlan) {
  await page.goto(`/qa/plans?plan=${reader}`, { waitUntil: 'load' })
  await expect(page.locator(`main[data-reader="${reader}"]`)).toBeVisible()
}

test('a visitor is offered an account, and no plan that is not on sale', async ({ page }) => {
  const errors: string[] = []
  const asked: string[] = []
  const events: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()) })
  page.on('request', (request) => {
    const { pathname } = new URL(request.url())
    if (pathname.startsWith('/api/platform')) asked.push(pathname)
    if (pathname === '/api/analytics/event') events.push(request.postData() ?? '')
  })
  await page.goto('/pricing', { waitUntil: 'load' })
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(PAGE_TITLE)
  await expect(create(page)).toBeVisible({ timeout: 15_000 })
  await expect(create(page)).toHaveCount(1)
  await expect(box(page, 'free').getByRole('link')).toHaveAttribute('href', '/sign-up?redirect_url=/dashboard')
  for (const { id, name, price } of PLAN_BOXES) {
    await expect(box(page, id).getByRole('heading', { level: 2 })).toHaveText(name)
    await expect(box(page, id).getByText(price, { exact: true })).toBeVisible()
  }
  for (const id of ['pro', 'premium'] as const) {
    await expect(box(page, id).getByText(NOT_ON_SALE, { exact: true })).toBeVisible()
    await expect(box(page, id).locator('a, button')).toHaveCount(0)
  }
  await expect(page.getByText(YOUR_PLAN, { exact: true })).toHaveCount(0)
  // From a tablet up the comparison is in the page: nothing has to open it.
  await expect(table(page)).toBeVisible()
  await expect(fold(page)).toBeHidden()
  // An event would be sent 1.5 seconds after the page opened.
  await page.waitForTimeout(2_000)
  expect(events, 'the site measures nothing').toEqual([])
  expect(asked, 'a visitor has no account to ask about').toEqual([])
  expect(errors).toEqual([])
})

test('until it is known that nobody is signed in, no account is offered', async ({ page }) => {
  await page.route('**/clerk.browser.js', (route) => route.abort())
  const refused = page.waitForEvent('requestfailed', (request) => request.url().endsWith('/clerk.browser.js'))
  await page.goto('/pricing', { waitUntil: 'load' })
  await refused
  await expect(page.locator('main[data-reader="asking"]')).toBeVisible()
  await expect(page.locator('main').getByText(CREATE_ACCOUNT, { exact: true })).toHaveCount(1)
  await expect(create(page)).toHaveCount(0)
})

for (const { name, width, height } of [{ name: 'desktop', width: 1440, height: 900 }, { name: 'phone', width: 390, height: 844 }]) {
  test(`no signed-in reader is offered an account, and each finds the plan at once, on a ${name}`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.setViewportSize({ width, height })
    const places = () => page.locator('[data-plan]').evaluateAll((all) => all.map((panel) => {
      const { top, height: tall } = panel.getBoundingClientRect()
      return [Math.round(top + scrollY), Math.round(tall)]
    }))
    await sample(page, 'visitor')
    await expect(create(page)).toBeVisible()
    const forVisitor = await places()
    for (const reader of SIGNED_IN) {
      await sample(page, reader)
      await expect(page.locator('main').getByText(CREATE_ACCOUNT), reader).toHaveCount(0)
      const mine = PLAN_BOXES.filter(({ id }) => id === reader).map(({ id }) => id)
      await expect(page.getByText(YOUR_PLAN, { exact: true }), reader).toHaveCount(mine.length)
      for (const id of mine) await expect(box(page, id).getByText(YOUR_PLAN, { exact: true })).toBeVisible()
      for (const id of ['pro', 'premium'] as const) {
        await expect(box(page, id).getByText(NOT_ON_SALE, { exact: true }), `${reader}: ${id}`).toHaveCount(id === reader ? 0 : 1)
      }
      await expect(page.getByText(INTERNAL_NOTE, { exact: true }), reader).toHaveCount(reader === 'internal' ? 1 : 0)
      // The answer arrives after the page: nothing moves for it.
      expect(await places(), reader).toEqual(forVisitor)
    }
  })
}

test('on a phone the comparison opens and closes, and stays a table', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await sample(page, 'visitor')
  await expect(fold(page)).toHaveAttribute('aria-expanded', 'false')
  await expect(table(page)).toHaveCount(0)

  await fold(page).click()
  await expect(fold(page)).toHaveAttribute('aria-expanded', 'true')
  await expect(table(page)).toBeVisible()
  await expect(table(page).getByRole('columnheader')).toHaveCount(4)
  const rows = COMPARE.flatMap((group) => group.rows)
  await expect(table(page).getByRole('row')).toHaveCount(rows.length + 1)
  for (const row of rows) await expect(table(page).getByRole('rowheader', { name: row.label }).first()).toBeVisible()
  expect(await sideways(page)).toBe(0)

  await fold(page).click()
  await expect(table(page)).toHaveCount(0)
})

test('the keyboard reaches everything in order, and shows where it is', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.setViewportSize({ width: 390, height: 844 })
  await sample(page, 'visitor')
  const seen = (control: Locator) => control.evaluate((element) => {
    const { outlineStyle, outlineWidth } = getComputedStyle(element)
    const { top, bottom } = element.getBoundingClientRect()
    return outlineStyle !== 'none' && Number.parseFloat(outlineWidth) >= 2 && top >= 0 && bottom <= innerHeight
  })
  const faq = page.locator('main').getByRole('link', { name: READ_FAQ })

  // From the field in the header's place to the page's own first control.
  await page.locator('main h1').evaluate((title) => { title.tabIndex = -1; title.focus() })
  await page.keyboard.press('Tab')
  await expect(create(page)).toBeFocused()
  expect(await seen(create(page))).toBe(true)
  await page.keyboard.press('Tab')
  await expect(fold(page)).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(table(page)).toBeVisible()
  expect(await seen(fold(page))).toBe(true)
  await page.keyboard.press('Space')
  await expect(table(page)).toHaveCount(0)
  await expect(fold(page)).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(faq).toBeFocused()
  expect(await seen(faq)).toBe(true)
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(/\/faq$/)
})

test('nothing is wider than the screen, for the shortest and the longest page', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  for (const reader of ['visitor', 'internal'] as const) {
    await page.setViewportSize({ width: 390, height: 844 })
    await sample(page, reader)
    await fold(page).click()
    for (const width of [320, 360, 390, 480, 767, 768, 820, 1024, 1366, 1440, 1536, 1920]) {
      await page.setViewportSize({ width, height: 900 })
      await expect(table(page)).toBeVisible()
      expect(await sideways(page), `${reader}, ${width} px`).toBe(0)
      // The stage clips what is too wide, so a panel or the table is measured itself.
      const outside = await page.locator('main :is([data-plan], [data-plan] *, table, th, td)').evaluateAll((all) => all
        .filter((element) => element.checkVisibility() && element.getBoundingClientRect().right > innerWidth + 1)
        .map((element) => element.textContent?.trim().slice(0, 40)))
      expect(outside, `${reader}, ${width} px`).toEqual([])
    }
  }
})
