import { expect, test, type Page } from '@playwright/test'
import { hydrated } from './fixtures/hydrated'

/*
 * A page's choices (components/charts/ViewControls.tsx), on the parts gallery: each capsule opens its own list,
 * a phone's one capsule opens them all, and focus goes back to the capsule that was pressed.
 */

test('each capsule opens its own list, closes on a choice, and takes focus back', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/qa/instruments/charts-a')
  const controls = page.locator('[data-view-controls="3"]')
  const capsules = controls.locator(':scope > button[aria-haspopup="dialog"]:visible')
  await expect(capsules).toHaveCount(3)
  for (const at of [1, 2]) {
    const capsule = capsules.nth(at)
    await capsule.click()
    await expect(capsule).toHaveAttribute('aria-expanded', 'true')
    await expect(page.getByRole('dialog')).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await expect(capsule).toBeFocused()
  }
  // Safari does not focus a button it clicks, so the browser has nothing to give focus back to: the page does it.
  const last = capsules.nth(2)
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur())
  await last.evaluate((button: HTMLButtonElement) => button.click())
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(last).toBeFocused()
  const before = await capsules.nth(1).getAttribute('aria-label')
  await capsules.nth(1).press('Enter')
  await page.getByRole('dialog').getByRole('listitem').nth(1).getByRole('link').click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(capsules.nth(1)).not.toHaveAttribute('aria-label', before!)
  await expect(capsules.nth(1)).toBeFocused()
})

test('phone: one capsule opens every choice and stays open on one, then takes focus back', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/qa/instruments/charts-a')
  const all = page.locator('[data-view-controls="3"]').getByRole('button', { name: /^View: / })
  await all.click()
  const sheet = page.getByRole('dialog', { name: 'View' })
  await expect(sheet).toBeVisible()
  await expect(sheet.locator('details')).toHaveCount(3)
  await sheet.locator('summary').nth(1).click()
  await sheet.locator('details').nth(1).getByRole('link').nth(1).click()
  await expect(page).toHaveURL(/\?/)
  await expect(sheet).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(sheet).toHaveCount(0)
  await expect(all).toBeFocused()
})

test('phone: the list of choices is a sheet from the foot of the screen, whatever page opens it', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 })
  // A shared dialog gives way to the shape its opener gives it, in whatever order a page has the two style files.
  for (const path of ['/commodities/qa-oil', '/qa/instruments/charts-a']) {
    await page.goto(path)
    const sheet = page.getByRole('dialog', { name: 'View' })
    await expect(async () => {
      if (!(await sheet.isVisible())) await page.getByRole('button', { name: /^View: / }).first().click({ timeout: 1_000 })
      await expect(sheet).toBeVisible({ timeout: 500 })
    }).toPass()
    await expect.poll(() => sheet.evaluate((node) => { const { borderRadius } = getComputedStyle(node), box = node.getBoundingClientRect(); return [borderRadius, Math.round(box.left), Math.round(box.width), Math.round(window.innerHeight - box.bottom)] }), path).toEqual(['14px 14px 0px 0px', 0, 360, 0])
  }
})

for (const [base, tab] of [['/commodities/qa-oil', 'economy'], ['/currencies/qa-mark', 'rates'], ['/countries/qa-north', 'calendar']]) for (const width of [1440, 390]) test(`a list is of the page it was opened on, ${base}, ${width} wide`, async ({ page }) => {
  await page.setViewportSize({ width, height: 900 })
  await page.goto(`${base}/${tab}`)
  await hydrated(page)
  await page.locator('[data-instrument-band]').getByRole('link', { name: 'Overview', exact: true }).filter({ visible: true }).click()
  await expect(page).toHaveURL(new RegExp(`${base}$`))
  await hydrated(page)
  await page.locator('[data-instrument-band] [data-view-controls] > button').filter({ visible: true }).first().click()
  const list = page.locator('dialog[open]')
  await expect(list).toBeVisible()
  await page.goBack()
  await expect(page).toHaveURL(new RegExp(`${base}/${tab}$`))
  await expect(list).toHaveCount(0)
  // Nor does it open by itself on the way back to its page.
  await page.goForward()
  await expect(page).toHaveURL(new RegExp(`${base}$`))
  await hydrated(page)
  await expect(list).toHaveCount(0)
})

/** A phone's page whose currency stands alone until the list of prices comes, once its capsule answers. */
async function alone(page: Page, width: number) {
  await page.setViewportSize({ width, height: 844 })
  await page.goto('/commodities/qa-last-month', { waitUntil: 'commit' })
  const band = page.locator('[data-instrument-band]'), currency = band.getByRole('button', { name: /^Currency: / }).filter({ visible: true }), all = band.getByRole('button', { name: /^View: / })
  await expect.poll(() => currency.evaluateAll(([button]) => Boolean(button) && Object.keys(button).some((key) => key.startsWith('__reactProps'))), { timeout: 15_000 }).toBe(true)
  await expect(band.locator('[data-view-controls="1"]')).toHaveCount(1)
  return { band, currency, all, late: () => expect(band.locator('[data-view-controls="2"]')).toHaveCount(1, { timeout: 15_000 }) }
}

test('phone: the capsule of all choices takes the focus of the one it stands in for', async ({ page }) => {
  const { currency, all, late } = await alone(page, 320)
  await currency.focus()
  await late()
  await expect(all).toBeFocused()
})

test('phone: a list that is open stays open when another choice comes, gives the focus to the capsule of both, and the sheet then has them', async ({ page }) => {
  const { currency, all, late } = await alone(page, 390), list = page.getByRole('dialog', { name: 'Currency' })
  await currency.click()
  await expect(list).toBeVisible()
  await late()
  await expect(list).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(list).toHaveCount(0)
  await expect(all).toBeFocused()
  await all.press('Enter')
  await expect(page.getByRole('dialog', { name: 'View' }).locator('details')).toHaveCount(2)
})
