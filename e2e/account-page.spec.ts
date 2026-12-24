import { expect, test, type Page } from '@playwright/test'
import { clerk, clerkSetup } from '@clerk/testing/playwright'
import { createClerkClient } from '@clerk/backend'
import { randomBytes } from 'node:crypto'

/**
 * The account page lives behind sign-in. A signed-out request for any of its
 * addresses, one that Clerk's own profile used included, is turned away before
 * the page renders: no account, no plan read.
 */
for (const path of ['/account', '/account/security', '/account/connections', '/account/plan', '/account/billing', '/account/closing', '/account/nothing']) {
  test(`signed out, ${path} sends the reader to sign in`, async ({ request }) => {
    const response = await request.get(path, { maxRedirects: 0 })
    expect([302, 303, 307, 308]).toContain(response.status())
    const location = response.headers()['location'] ?? ''
    expect(location).not.toBe('')
    expect(new URL(location, 'http://localhost').pathname).not.toMatch(/^\/account/)
  })
}

test('a visitor who passed by sign-in and turned back is never asked about an account', async ({ page }) => {
  const asked: string[] = []
  page.on('request', (request) => { if (new URL(request.url()).pathname.startsWith('/api/platform')) asked.push(request.url()) })
  await page.goto('/sign-in')
  await expect.poll(() => page.evaluate(() => window.sessionStorage.length)).toBeGreaterThan(0)
  await page.goto('/markets', { waitUntil: 'load' })
  await expect(page.locator('main')).toBeVisible()
  expect(asked).toEqual([])
})

/*
 * Signed in, with a synthetic `+clerk_test` user created on the Clerk
 * Development instance for this run and deleted after it. Opt-in: CI holds
 * Development keys, and a run that creates (and, if cancelled, leaves) a Clerk
 * user each time is not wanted there. Run with E2E_ACCOUNT_SIGNED_IN=1 and
 * Development keys; Production keys are never accepted. Deleting the account also
 * needs E2E_PLATFORM=1: without it the site asks the backend about no account.
 *
 * It names the page by its parts (`components/account/parts`), never by its layout, so
 * redrawing the page changes nothing here.
 */
const publishableKey = process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY?.trim() ?? ''
const secretKey = process.env.CLERK_SECRET_KEY?.trim() ?? ''
const developmentKeys = publishableKey.startsWith('pk_test_') && secretKey.startsWith('sk_test_')
const signedInEnabled = process.env.E2E_ACCOUNT_SIGNED_IN === '1' && developmentKeys

test.describe('signed in', () => {
  test.skip(!signedInEnabled, 'Opt-in: E2E_ACCOUNT_SIGNED_IN=1 with Clerk Development keys')
  test.describe.configure({ mode: 'serial' })

  const email = `vesconte-account-${Date.now()}-${randomBytes(3).toString('hex')}+clerk_test@example.com`
  let userId: string | null = null

  test.beforeAll(async () => {
    await clerkSetup({ publishableKey, secretKey })
    const api = createClerkClient({ secretKey })
    const user = await api.users.createUser({ emailAddress: [email], firstName: 'Ada', lastName: 'Marlow', skipPasswordRequirement: true })
    userId = user.id
  })

  test.afterAll(async () => {
    if (userId) await createClerkClient({ secretKey }).users.deleteUser(userId)
  })

  async function signIn(page: Page) {
    await page.goto('/')
    await clerk.signIn({ page, emailAddress: email })
  }

  /** The page once Clerk has said who is reading. */
  async function open(page: Page, path = '/account') {
    await page.goto(path)
    await account(page).waitFor({ timeout: 30_000 })
  }
  const account = (page: Page) => page.locator('[data-account-root] [data-account-version]')
  /** What the fixture backend says about deleting the account (e2e/fixtures/removals.mjs). `off` is where it starts. */
  async function removals(state: string) {
    const response = await fetch(`http://127.0.0.1:${process.env.E2E_BACKEND_STUB_PORT || 3101}/__qa/removals?state=${state}`, { method: 'POST' })
    expect(response.status).toBe(200)
  }
  const part = (page: Page, name: string) => page.locator(`[data-account-part="${name}"]:visible`).first()
  const dialog = (page: Page, name: string) => page.locator(`dialog[open] [data-account-dialog="${name}"]`)

  test('Manage account in the header menu opens /account', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await signIn(page)
    await page.goto('/markets')
    await page.locator('button[aria-label^="Account menu"]').first().click()
    await page.getByRole('link', { name: 'Manage account' }).click()
    await expect(page).toHaveURL(/\/account$/)
    await expect(account(page)).toBeVisible({ timeout: 30_000 })
  })

  test('Manage account in the phone ticker menu opens /account', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await signIn(page)
    await page.goto('/stocks/QAS')
    await page.locator('[data-ticker-chrome="ready"]').getByRole('button', { name: 'Menu' }).click()
    await page.getByRole('dialog', { name: 'Menu' }).getByRole('link', { name: 'Manage account' }).click()
    await expect(page).toHaveURL(/\/account$/)
  })

  test('every address answers, the ones of Clerk’s profile move, and the rest is not found', async ({ page }) => {
    await signIn(page)
    for (const path of ['/account', '/account/security', '/account/connections', '/account/plan']) {
      const response = await page.goto(path)
      expect(response?.status(), path).toBe(200)
      await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/)
    }
    for (const [old, now] of [['/account/billing', '/account/plan'], ['/account/billing/plans', '/account/plan'], ['/account/api-keys', '/account/connections']]) {
      await page.goto(old)
      expect(new URL(page.url()).pathname, old).toBe(now)
    }
    expect((await page.goto('/account/nothing'))?.status()).toBe(404)
  })

  test('the page is out of click capture and session replay from the first byte, with one heading and no Clerk profile', async ({ page }) => {
    await signIn(page)
    const html = await (await page.request.get('/account')).text()
    expect(html).toMatch(/<div class="ph-no-capture" data-account-root="" data-analytics-ignore="">/)
    expect(html).not.toContain(email)
    await open(page)
    await expect(page.locator('.ph-no-capture[data-account-root][data-analytics-ignore]')).toHaveCount(1)
    await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1)
    await expect(page.locator('[class*="cl-userProfile"], [class*="cl-profileSection"]')).toHaveCount(0)
  })

  test('a name is saved to Clerk and drawn', async ({ page }) => {
    await signIn(page)
    await open(page)
    await part(page, 'name').click()
    const form = dialog(page, 'name')
    await form.getByLabel('First name').fill('Grace')
    await form.getByRole('button', { name: 'Save name' }).click()
    await expect(form).toHaveCount(0)
    await expect(account(page).getByText('Grace Marlow').first()).toBeVisible()
    if (!userId) throw new Error('No reader was created')
    expect((await createClerkClient({ secretKey }).users.getUser(userId)).firstName).toBe('Grace')
  })

  test('going from one section to another keeps the page and a half-typed form', async ({ page }) => {
    await signIn(page)
    await open(page)
    await part(page, 'name').click()
    const first = dialog(page, 'name').getByLabel('First name')
    await first.fill('Half typed')
    const move = (path: string) => page.evaluate((to) => (window as unknown as { next: { router: { push(path: string): void } } }).next.router.push(to), path)
    await move('/account/plan')
    await expect(page).toHaveURL(/\/account\/plan$/)
    await expect(first).toHaveValue('Half typed')
    await page.goBack()
    await expect(page).toHaveURL(/\/account$/)
    await expect(first).toHaveValue('Half typed')
  })

  test('a Free plan says what Pro opens, and offers no Lab balance', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await signIn(page)
    await open(page, '/account/plan')
    await expect(account(page).getByText('Your plan didn’t load')).toHaveCount(0)
    await expect(account(page).getByRole('link', { name: 'See plans' }).first()).toHaveAttribute('href', '/pricing')
    await expect(page.locator('[data-account-allowance]')).toHaveCount(0)
  })

  // Clerk's self-serve delete left a paid plan billing and the account's data (founder FV-21), so
  // while the backend does not delete accounts the page asks support instead.
  test('while the backend deletes no account no control does, and Request deletion emails support', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await signIn(page)
    for (const path of ['/account', '/account/security', '/account/connections', '/account/plan']) {
      await open(page, path)
      await expect(page.getByRole('button', { name: /delet/i })).toHaveCount(0)
    }
    await open(page)
    const link = account(page).getByRole('link', { name: /Request deletion/ }).first()
    const href = new URL((await link.getAttribute('href')) ?? '')
    expect(href.protocol).toBe('mailto:')
    expect(href.pathname).toBe('support@vesconte.com')
    expect(href.searchParams.get('subject')).toBe(`Delete my Vesconte account (${userId})`)
    expect(href.searchParams.get('body')).toBe(`Account ID: ${userId}`)
  })

  test('deleting the account closes it, every page of the reader leads to the way back, and keeping it opens it again', async ({ page }) => {
    test.skip(process.env.E2E_PLATFORM !== '1', 'Needs E2E_PLATFORM=1')
    test.setTimeout(180_000)
    await page.setViewportSize({ width: 1440, height: 900 })
    await signIn(page)
    await removals('open')
    try {
      await open(page)
      await part(page, 'delete-account').click()
      await dialog(page, 'delete-account').getByRole('button', { name: 'Delete account' }).click()
      await expect(page).toHaveURL(/\/account\/closing$/, { timeout: 30_000 })
      const title = page.getByRole('heading', { level: 1 })
      await expect(title).toHaveText('Your account is closed')
      for (const path of ['/account', '/dashboard/watchlist', '/dashboard/research']) {
        await page.goto(path)
        await expect(page, path).toHaveURL(/\/account\/closing$/)
      }
      // The market stays open, as to a visitor, and is left once: on the way in from sign-in.
      for (const path of ['/markets', '/stocks/QAS']) {
        await page.goto(path)
        await expect(page.locator('main')).toBeVisible()
        expect(new URL(page.url()).pathname, path).toBe(path)
      }
      await page.evaluate(() => window.sessionStorage.setItem('vesconte:after-sign-in', '1'))
      await page.goto('/picks/long-term')
      await expect(page).toHaveURL(/\/account\/closing$/, { timeout: 30_000 })
      await page.goBack()
      await expect(page).toHaveURL(/\/picks\/long-term$/)

      await page.goto('/account/closing')
      await part(page, 'keep-account').click()
      await expect(title).toHaveText('Your account is back')
      await page.goto('/account/closing')
      await expect(page).toHaveURL(/\/account$/)
      await expect(part(page, 'delete-account')).toBeVisible({ timeout: 30_000 })
    } finally {
      await removals('off')
    }
  })

  for (const viewport of [{ width: 390, height: 844 }, { width: 1440, height: 900 }]) {
    test(`at ${viewport.width}px no section is wider than the screen`, async ({ page }) => {
      await page.setViewportSize(viewport)
      await signIn(page)
      for (const path of ['/account', '/account/security', '/account/connections', '/account/plan']) {
        await open(page, path)
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
        expect(overflow, path).toBeLessThanOrEqual(0)
      }
    })
  }

  // Last: it ends the session this run signed in with.
  test('Sign out is on the account page, and ends the session', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await signIn(page)
    await open(page)
    await part(page, 'sign-out').click()
    await expect(page).toHaveURL(/\/$/, { timeout: 20_000 })
    await expect(page.locator('.site-header').getByRole('link', { name: /Join|Create free account/ }).first()).toBeVisible({ timeout: 15_000 })
  })
})
