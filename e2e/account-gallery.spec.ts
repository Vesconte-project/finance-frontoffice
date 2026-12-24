import { expect, test, type Page } from '@playwright/test'

/*
 * The account page as `/qa/account/house` draws it, on made-up accounts and with no session: what a
 * unit test cannot see, a press across the edge of a dialog and text larger than usual. The page on a
 * real account is `account-page.spec.ts`.
 */

/** `part` is the address of one panel: a phone opens it and keeps the others folded. */
const gallery = (state: string, part = '') => `/qa/account/house${part}?state=${state}`

async function open(page: Page, state: string, part?: '/security') {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto(gallery(state, part), { waitUntil: 'load' })
  await expect(page.locator('#plan h2')).toBeVisible()
}

/** The reader's own text size in the browser's settings, which the window's breakpoints follow too. */
async function setTextSize(page: Page, standard: number) {
  const session = await page.context().newCDPSession(page)
  await session.send('Page.setFontSizes', { fontSizes: { standard, fixed: 13 } })
}

/** Every pair of texts in one panel that are printed over one another. */
const crossings = (page: Page, panel: '#plan' | '#security') => page.locator(panel).evaluate((panel) => {
  const texts: Array<{ text: string; box: DOMRect }> = []
  for (const element of panel.querySelectorAll('*')) {
    if (element.closest('.sr-only, [aria-hidden="true"]')) continue
    for (const node of element.childNodes) {
      if (node.nodeType !== Node.TEXT_NODE || !node.textContent?.trim()) continue
      const range = document.createRange()
      range.selectNodeContents(node)
      for (const box of range.getClientRects()) texts.push({ text: node.textContent.trim(), box })
    }
  }
  const over = (a: DOMRect, b: DOMRect) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 5
  return texts.flatMap((a, index) => texts.slice(index + 1).filter((b) => a.text !== b.text && over(a.box, b.box)).map((b) => `${a.text} / ${b.text}`))
})

test('a press across the edge of a dialog keeps it open with what was typed; one on the backdrop closes it', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await open(page, 'pro')
  await page.locator('[data-account-part="name"]:visible').first().click()
  const dialog = page.locator('dialog[open]')
  const field = dialog.getByLabel('First name')
  await field.fill('Augusta')
  const typed = (await field.boundingBox())!
  const middle = typed.y + typed.height / 2
  const outside = (await dialog.locator('[data-account-dialog="name"]').boundingBox())!.x - 60

  // Selecting the name from its end to its start, and past it.
  await page.mouse.move(typed.x + 100, middle)
  await page.mouse.down()
  await page.mouse.move(outside, middle, { steps: 8 })
  await page.mouse.up()
  await expect(dialog).toBeVisible()
  await expect(field).toHaveValue('Augusta')

  await page.mouse.move(outside, middle)
  await page.mouse.down()
  await page.mouse.move(typed.x + 100, middle, { steps: 8 })
  await page.mouse.up()
  await expect(dialog).toBeVisible()
  await expect(field).toHaveValue('Augusta')

  await page.mouse.click(outside, middle)
  await expect(dialog).toHaveCount(0)
  await expect(page.locator('[data-account-part="name"]:visible').first()).toBeFocused()
})

test('no words of the plan are printed over others, whatever the plan’s name, the window and the size of the text', async ({ page }) => {
  for (const state of ['past-due', 'pro']) {
    await open(page, state)
    for (const name of state === 'past-due' ? ['Pro', 'Paid plan'] : ['Pro']) {
      if (name !== 'Pro') {
        // No sample account has lapsed on a plan with a longer name, and the notice beside it grows with it.
        await page.getByText('Pro is closed until billing is confirmed.', { exact: true }).evaluate((line) => { line.textContent = 'Your paid plan is closed until billing is confirmed.' })
        await page.locator('#plan h2 [data-plan]').evaluate((heading, text) => { heading.firstChild!.textContent = text }, name)
      }
      for (const [size, widths] of [[16, [320, 768, 1200, 1440]], [24, [390, 1920]], [32, [390, 768, 2560]]] as const) {
        await setTextSize(page, size)
        for (const width of widths) {
          await page.setViewportSize({ width, height: 900 })
          expect(await crossings(page, '#plan'), `${state}, ${name}, ${size} px text, ${width} px window`).toEqual([])
        }
      }
    }
  }
})

test('no address is printed under the verbs that change it, whatever its length and the size of the text', async ({ page }) => {
  for (const state of ['free', 'pro', 'long']) {
    await page.setViewportSize({ width: 390, height: 844 })
    await open(page, state, '/security')
    for (const size of [16, 32]) {
      await setTextSize(page, size)
      for (const width of [320, 390, 768, 1440]) {
        await page.setViewportSize({ width, height: 844 })
        await expect(page.locator('[data-account-part="email-change"]')).toBeVisible()
        expect(await crossings(page, '#security'), `${state}, ${size} px text, ${width} px window`).toEqual([])
      }
    }
  }
})

test('every link to a part of the page is on a phone’s screen, at twice the text too', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await open(page, 'pro')
  const links = page.getByRole('navigation', { name: 'Parts of the account' }).getByRole('link')
  await expect(links).toHaveCount(4)
  for (const size of [16, 32]) {
    await setTextSize(page, size)
    for (const width of [320, 390]) {
      await page.setViewportSize({ width, height: 844 })
      const boxes = await links.evaluateAll((all) => all.map((link) => link.getBoundingClientRect()).map(({ left, right, top }) => ({ left, right, top })))
      for (const { left, right } of boxes) {
        expect(left, `${size} px text, ${width} px`).toBeGreaterThanOrEqual(0)
        expect(right, `${size} px text, ${width} px`).toBeLessThanOrEqual(width)
      }
      // The four stand on one line at the usual size.
      if (size === 16) expect(new Set(boxes.map(({ top }) => top)).size, `${width} px`).toBe(1)
    }
  }
})

test('Change email puts a new address in the primary one’s place, and keeps the old one', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await open(page, 'free')
  const emails = page.getByRole('list', { name: 'Email addresses' }).getByRole('listitem')
  const change = page.locator('[data-account-part="email-change"]')
  await expect(emails).toHaveCount(1)
  await expect(change).toHaveCount(1)

  await change.click()
  const dialog = page.locator('dialog[open]')
  await expect(dialog.getByRole('heading', { name: 'Change your email' })).toBeVisible()
  await dialog.getByLabel('Email address').fill('ada.new@example.com')
  await dialog.getByRole('button', { name: 'Send code' }).click()
  await dialog.getByLabel('6-digit code').fill('424242')
  await dialog.getByRole('button', { name: 'Verify email' }).click()

  await expect(dialog).toHaveCount(0)
  await expect(change).toBeFocused()
  await expect(emails).toHaveCount(2)
  const now = emails.filter({ has: change })
  await expect(now).toContainText('ada.new@example.com')
  await expect(now).toContainText('Primary email changed')
  const before = emails.filter({ hasNot: change })
  await expect(before.getByRole('button', { name: /^Remove/ })).toBeVisible()

  // An address already verified needs no code, and the focus goes with the verb.
  await change.click()
  await dialog.getByLabel('Email address').fill((await before.locator('[class*="code"]').innerText()).replace(/\s/g, ''))
  await expect(dialog).toContainText('Already verified. No code needed.')
  await dialog.getByRole('button', { name: 'Make primary' }).click()
  await expect(dialog).toHaveCount(0)
  await expect(emails.filter({ has: change })).not.toContainText('ada.new@example.com')
  await emails.filter({ hasText: 'ada.new@example.com' }).getByRole('button', { name: /^Make primary/ }).click()
  await expect(emails.filter({ has: change })).toContainText('ada.new@example.com')
  await expect(change).toBeFocused()

  // The primary address itself is no change.
  await change.click()
  await dialog.getByLabel('Email address').fill('ada.new@example.com')
  await dialog.getByRole('button', { name: 'Send code' }).click()
  await expect(dialog).toContainText('This address is already on your account.')
})

test('an address that verified and was refused as primary asks for that alone, with no second code', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await open(page, 'free', '/security')
  const change = page.locator('[data-account-part="email-change"]')
  await change.click()
  const dialog = page.locator('dialog[open]')
  await dialog.getByLabel('Email address').fill('second-try@example.com')
  await dialog.getByRole('button', { name: 'Send code' }).click()
  await dialog.getByLabel('6-digit code').fill('424242')
  await dialog.getByRole('button', { name: 'Verify email' }).click()

  await expect(dialog.getByRole('heading', { name: 'Email verified' })).toBeVisible()
  await expect(dialog).toContainText('It didn’t go through. Try again.')
  await expect(dialog.getByLabel('6-digit code')).toHaveCount(0)
  await expect(dialog.getByRole('button', { name: 'Send again' })).toHaveCount(0)
  const again = dialog.getByRole('button', { name: 'Make primary' })
  await expect(again).toBeFocused()
  await expect(again).toHaveAccessibleDescription('It didn’t go through. Try again.')

  await again.click()
  await expect(dialog).toHaveCount(0)
  await expect(change).toBeFocused()
  await expect(page.getByRole('list', { name: 'Email addresses' }).getByRole('listitem').filter({ has: change })).toContainText('second-try@example.com')
})
