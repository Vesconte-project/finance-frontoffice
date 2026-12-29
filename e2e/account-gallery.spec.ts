import { expect, test, type Locator, type Page } from '@playwright/test'

/*
 * The account page as `/qa/account/house` draws it, on made-up accounts and with no session: what a
 * unit test cannot see, a press across the edge of a dialog and text larger than usual. The page on a
 * real account is `account-page.spec.ts`.
 */

/** `part` is the address of one panel: a phone opens it and keeps the others folded. */
const gallery = (state: string, part = '') => `/qa/account/house${part}?state=${state}`

async function open(page: Page, state: string, part?: '/security' | '/connections') {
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
const crossings = (page: Page, panel: '#plan' | '#security' | '#connections') => page.locator(panel).evaluate((panel) => {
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

test('the AI panel keeps its words apart and on the page, whichever of its sides are open', async ({ page }) => {
  test.setTimeout(90_000)
  for (const state of ['ai-open', 'ai-apps', 'ai-chat', 'ai-tests', 'ai-doubt', 'ai-ended', 'ai-reload', 'free']) {
    await page.setViewportSize({ width: 390, height: 844 })
    await open(page, state, '/connections')
    for (const size of [16, 32]) {
      await setTextSize(page, size)
      for (const width of [320, 390, 768, 1024, 1440]) {
        await page.setViewportSize({ width, height: 844 })
        const where = `${state}, ${size} px text, ${width} px window`
        expect(await crossings(page, '#connections'), where).toEqual([])
        expect(await page.locator('#connections').evaluate((panel) => {
          const { left, right } = panel.getBoundingClientRect()
          return [...panel.querySelectorAll('p, h3, li span, button')].filter((element) => !element.closest('.sr-only') && element.getClientRects().length > 0)
            .filter((element) => element.getBoundingClientRect().right > right + 1 || element.getBoundingClientRect().left < left - 1).map((element) => element.textContent)
        }), where).toEqual([])
      }
    }
  }
})

test('the symbol stays inside its ring in every AI panel, whatever the order of the style files', async ({ page }) => {
  for (const state of ['free', 'ai-open']) {
    for (const width of [1440, 390]) {
      await page.setViewportSize({ width, height: 844 })
      await open(page, state, '/connections')
      const mark = page.locator('#connections [data-vesconte-mark]')
      const drawn = () => mark.evaluate((node) => {
        const [mark, ring] = [node, node.parentElement!].map((element) => element.getBoundingClientRect())
        return {
          image: getComputedStyle(node).backgroundImage,
          share: +(mark.width / ring.width).toFixed(2), square: Math.abs(mark.width - mark.height) < 0.5,
          centred: Math.hypot(mark.x + mark.width / 2 - ring.x - ring.width / 2, mark.y + mark.height / 2 - ring.y - ring.height / 2) < 1,
        }
      })
      await expect(mark).toBeVisible()
      const before = await drawn()
      expect(before, `${state}, ${width} px`).toMatchObject({ share: 0.45, square: true, centred: true })
      await page.evaluate(() => Promise.all([...document.querySelectorAll<HTMLLinkElement>('link[rel="stylesheet"]')].reverse().map((sheet) => new Promise((resolve) => {
        const last = sheet.cloneNode() as HTMLLinkElement
        last.onload = resolve
        document.head.append(last)
        sheet.remove()
      }))))
      expect(await drawn(), `${state}, ${width} px, the files in another order`).toEqual(before)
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

/* ---------- The end of the account ---------- */

const deletion = {
  row: (page: Page) => page.locator('#data [data-account-part="delete-account"]'),
  dialog: (page: Page) => page.locator('dialog[open]'),
  go: (page: Page) => page.locator('dialog[open]').getByRole('button', { name: 'Delete account' }),
}
const closing = (query: string) => `/qa/account/closing?${query}`
const sideways = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
/** Which part of a box the window shows. */
const inWindow = (page: Page, box: { x: number; y: number; width: number; height: number }) => {
  const { width, height } = page.viewportSize()!
  return box.x >= 0 && box.y >= 0 && box.x + box.width <= width && box.y + box.height <= height
}

test('deleting the account by keyboard: the question first, then what is not deleted, then the two answers', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await open(page, 'pro')
  const button = deletion.row(page)
  await expect(button).toHaveAccessibleName('Delete account')
  await button.focus()
  await page.keyboard.press('Enter')
  const dialog = deletion.dialog(page)
  await expect(dialog.getByRole('heading', { name: 'Delete your account' })).toBeFocused()
  // Named and explained as one: the question is read with what it does.
  await expect(dialog).toHaveAccessibleName('Delete your account')
  const focused = () => page.evaluate(() => (document.activeElement?.getAttribute('aria-label') ?? document.activeElement?.textContent ?? '').trim())
  const order: string[] = []
  // The way out stands before the question, as in every dialog, and the answers after it.
  for (const press of ['Shift+Tab', 'Tab', 'Tab', 'Tab']) {
    await page.keyboard.press(press)
    order.push(await focused())
  }
  expect(order).toEqual(['Close', 'What is not deleted', 'Delete account', 'Cancel'])

  await expect(dialog.getByText('Backups', { exact: true })).toBeHidden()
  await dialog.locator('summary').press('Enter')
  await expect(dialog.locator('dt')).toHaveText(['Our team', 'This request', 'Emails and logs', 'Backups', 'This browser'])
  await expect(dialog.getByText('Backups', { exact: true })).toBeVisible()

  await page.keyboard.press('Escape')
  await expect(dialog).toHaveCount(0)
  await expect(button).toBeFocused()
  await expect(page).toHaveURL(/\/qa\/account\/house/)
})

test('the dialog names what the Model Lab holds only to an account it is open to', async ({ page }) => {
  // Free and Pro cannot reach the Lab. When the plan did not load nobody knows, so everything is named.
  for (const [state, lab] of [['free', false], ['pro', false], ['internal', true], ['plan-failed', true]] as const) {
    await open(page, state)
    await deletion.row(page).click()
    const dialog = deletion.dialog(page)
    await expect(dialog.getByText('For 30 days you can sign in and keep it.'), state).toBeVisible()
    await expect(dialog.getByText('a model still running stops for good'), state).toHaveCount(lab ? 1 : 0)
    await dialog.locator('summary').click()
    await expect(dialog.locator('dt'), state).toHaveCount(lab ? 7 : 5)
    await expect(dialog.getByText(/\bmodels?\b/i), state).toHaveCount(lab ? 2 : 0)
    await page.keyboard.press('Escape')
  }
})

test('a double tap on the row opens the question and does not answer it', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  await open(page, 'pro')
  const middle = async (part: Locator) => { const { x, y, width, height } = (await part.boundingBox())!; return { x: x + width / 2, y: y + height / 2 } }
  await deletion.row(page).click()
  await deletion.go(page).click({ trial: true })
  const answer = await middle(deletion.go(page))
  await page.keyboard.press('Escape')
  // The page scrolled so that the row stands where the dialog will draw the answer.
  await page.evaluate((by) => window.scrollBy({ top: by, behavior: 'instant' }), (await middle(deletion.row(page))).y - answer.y)
  const row = await middle(deletion.row(page))
  expect(Math.abs(row.y - answer.y)).toBeLessThan(4)
  await page.mouse.click(row.x, row.y)
  await page.mouse.click(row.x, row.y)
  await expect(deletion.dialog(page)).toBeVisible()
  // Longer than the sample takes to answer: an ask would have left for the closed account's page.
  await page.waitForTimeout(1_500)
  await expect(page).toHaveURL(/\/qa\/account\/house/)
  await expect(deletion.go(page)).toBeVisible()
  await deletion.go(page).click()
  await expect(page).toHaveURL(/\/qa\/account\/closing/)
})

test('pressed twice it is asked once, and the page of the closed account takes over', async ({ page }) => {
  await open(page, 'pro')
  await deletion.row(page).click()
  await deletion.go(page).dblclick()
  // Asked: neither answer can be given again, and the button says what is happening.
  const busy = deletion.dialog(page).locator('button[type="submit"]')
  await expect(busy).toHaveText('Closing')
  await expect(deletion.dialog(page).getByRole('button', { name: 'Cancel' })).toHaveAttribute('aria-disabled', 'true')
  await expect(page).toHaveURL(/\/qa\/account\/closing\?state=waiting$/)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Your account is closed')
})

for (const [fail, line, support, again] of [
  ['team', 'Another administrator has to remove your access to our internal tools first.', false, false],
  ['organization', 'Some of your work belongs to an organization’s account', true, false],
  ['billing', 'You have billing records with us', true, false],
  ['locked', 'Our team locked your account', true, false],
  ['five', 'You asked five times today, so try again tomorrow.', false, false],
  ['unknown', 'The answer didn’t arrive, so it may have gone through.', false, false],
  ['limited', 'Too many tries', false, true],
  ['1', 'It didn’t go through. Try again.', false, true],
] as const) {
  test(`a refusal is said in the dialog, and what would only be refused again is gone: ${fail}`, async ({ page }) => {
    await page.goto(`${gallery('pro')}&fail=${fail}`, { waitUntil: 'load' })
    await deletion.row(page).click()
    await deletion.go(page).click()
    const said = deletion.dialog(page).locator('[data-account-said-here]')
    await expect(said).toContainText(line)
    await expect(said.getByRole('link')).toHaveCount(support ? 1 : 0)
    // The email carries the account's number, as the page's own requests do.
    if (support) await expect(said.getByRole('link')).toHaveAttribute('href', /^mailto:[^?]+\?subject=Delete/)
    await expect(deletion.go(page)).toHaveCount(again ? 1 : 0)
    const out = deletion.dialog(page).locator('form').getByRole('button', { name: again ? 'Cancel' : 'Close', exact: true })
    await expect(out).toBeVisible()
    // The button that was pressed is gone, so the focus stands on the one that is left.
    if (!again) await expect(out).toBeFocused()
    await expect(page).toHaveURL(/\/qa\/account\/house/)
  })
}

test('closing the identity check says nothing and leaves the dialog as it was', async ({ page }) => {
  await page.goto(`${gallery('pro')}&fail=cancelled`, { waitUntil: 'load' })
  await deletion.row(page).click()
  await deletion.go(page).click()
  await expect(deletion.dialog(page).locator('button[type="submit"]')).toHaveText('Closing')
  await expect(deletion.go(page)).toBeVisible()
  await expect(deletion.dialog(page).locator('[data-account-said-here]')).toBeEmpty()
})

test('a refusal that comes after the dialog was closed opens it again with its reason', async ({ page }) => {
  await page.goto(`${gallery('pro')}&fail=team`, { waitUntil: 'load' })
  await deletion.row(page).click()
  await deletion.go(page).click()
  await page.keyboard.press('Escape')
  await expect(deletion.dialog(page)).toHaveCount(0)
  // Closing the dialog did not stop it, so the row says that it is under way.
  await expect(deletion.row(page)).toHaveAttribute('aria-busy', 'true')
  await expect(deletion.dialog(page).locator('[data-account-said-here]')).toContainText('Another administrator')
  await expect(deletion.row(page)).not.toHaveAttribute('aria-busy')
})

test('until the backend deletes accounts the reader writes to support, and a failed read says so', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await open(page, 'delete-by-email')
  const data = page.locator('#data')
  await expect(deletion.row(page)).toHaveCount(0)
  await expect(data.getByRole('link', { name: 'Request deletion' })).toHaveAttribute('href', /^mailto:/)
  // One line for both requests.
  await expect(data.getByText(/^Opens an email to /)).toHaveCount(1)

  await open(page, 'delete-failed')
  await expect(deletion.row(page)).toHaveCount(0)
  await expect(data.getByText('Not loaded')).toBeVisible()
  await data.getByRole('button', { name: 'Try again' }).click()
  await expect(deletion.row(page)).toBeVisible()
  await expect(data.getByText(/^Opens an email to /)).toHaveCount(1)
})

test('the closed account says until when, and one press keeps it', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto(closing('state=waiting'), { waitUntil: 'load' })
  const title = page.getByRole('heading', { level: 1 })
  await expect(title).toHaveText('Your account is closed')
  await expect(page.locator('main time')).toHaveText(/^[A-Z][a-z]{2} \d{1,2}, \d{4}, \d{2}:\d{2} UTC\.$/)
  await page.getByRole('button', { name: 'Keep my account' }).dblclick()
  await expect(title).toHaveText('Your account is back')
  await expect(title).toBeFocused()
  await expect(page.locator('main time')).toHaveCount(0)
  await page.getByRole('link', { name: 'Open my account' }).click()
  await expect(page).toHaveURL(/\/qa\/account\/house/)
})

test('an account that cannot be kept says why, and a failed press can be repeated from where it was', async ({ page }) => {
  const keep = page.getByRole('button', { name: 'Keep my account' })
  for (const [fail, line] of [['1', 'It didn’t go through. Try again.'], ['unknown', 'The answer didn’t arrive, so it may have gone through. Reload this page to see.']]) {
    await page.goto(closing(`state=waiting&fail=${fail}`), { waitUntil: 'load' })
    await keep.focus()
    await page.keyboard.press('Enter')
    await expect(page.locator('main [data-account-said-here]')).toHaveText(line)
    await expect(keep).toBeFocused()
  }

  for (const [fail, words] of [['erasing', 'Deleting your account'], ['locked', 'Your account is locked']] as const) {
    await page.goto(closing(`state=waiting&fail=${fail}`), { waitUntil: 'load' })
    await keep.click()
    const title = page.getByRole('heading', { level: 1 })
    await expect(title).toHaveText(words)
    await expect(title).toBeFocused()
    await expect(keep).toHaveCount(0)
    await expect(page.locator('main').getByRole('button', { name: 'Sign out' })).toBeVisible()
  }
})

test('past its date the page names none, and the account can still be kept', async ({ page }) => {
  await page.goto(closing('state=due'), { waitUntil: 'load' })
  await expect(page.getByText('It can be deleted at any moment.')).toBeVisible()
  await expect(page.locator('main time')).toHaveCount(0)
  await page.getByRole('button', { name: 'Keep my account' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Your account is back')
})

test('the closed account fits every window and twice the text, and its controls every thumb', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  for (const state of ['waiting', 'due', 'erasing', 'locked', 'switching', 'failed']) {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto(closing(`state=${state}`), { waitUntil: 'load' })
    await expect(page.locator('main')).toBeVisible()
    for (const size of [16, 28, 32]) {
      await setTextSize(page, size)
      for (const width of [320, 360, 390, 768, 1440]) {
        await page.setViewportSize({ width, height: 844 })
        const at = `${state}, ${size} px text, ${width} px window`
        expect(await sideways(page), at).toBeLessThanOrEqual(0)
        // The page hides what runs over its edge, so the date is measured against the panel that holds it.
        const over = await page.locator('main time').evaluateAll((dates) => dates.map((date) => date.getBoundingClientRect().right - date.closest('p')!.getBoundingClientRect().right))
        for (const by of over) expect(by, `${at}: the date`).toBeLessThanOrEqual(0.5)
      }
    }
    await setTextSize(page, 16)
    await page.setViewportSize({ width: 390, height: 844 })
    for (const control of await page.locator('[data-account-closing] :is(button, a[href]:not(p a))').all()) {
      expect((await control.boundingBox())!.height, state).toBeGreaterThanOrEqual(44)
    }
  }
})

test('the question is on screen when its dialog opens, folded or not, at every size', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  for (const [width, height, size] of [[320, 568, 16], [320, 568, 32], [390, 844, 16], [768, 1024, 16], [1440, 900, 32]] as const) {
    const at = `${width}x${height}, ${size} px text`
    await page.setViewportSize({ width, height })
    await page.goto(gallery('pro'), { waitUntil: 'load' })
    await setTextSize(page, size)
    expect(await sideways(page), at).toBeLessThanOrEqual(0)
    await deletion.row(page).click()
    const dialog = deletion.dialog(page)
    const title = dialog.getByRole('heading', { name: 'Delete your account' })
    await expect(title).toBeFocused()
    expect(inWindow(page, (await title.boundingBox())!), `${at}: the title`).toBe(true)
    await dialog.locator('summary').click()
    // Whatever does not fit is reached by scrolling the dialog down, never sideways.
    expect(await dialog.evaluate((box) => [box, ...box.querySelectorAll('*')].filter((each) => each.scrollWidth - each.clientWidth > 1 && getComputedStyle(each).overflowX !== 'visible' && !each.classList.contains('sr-only')).length), at).toBe(0)
    await deletion.go(page).scrollIntoViewIfNeeded()
    const answer = (await deletion.go(page).boundingBox())!
    expect(inWindow(page, answer), `${at}: the answer`).toBe(true)
    // The ✕ is the shared dialog's own.
    if (width < 768) for (const control of await dialog.locator('form button, summary').all()) expect((await control.boundingBox())!.height, at).toBeGreaterThanOrEqual(44)
    await page.keyboard.press('Escape')
  }
})
