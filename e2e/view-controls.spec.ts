import { expect, test } from '@playwright/test'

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
