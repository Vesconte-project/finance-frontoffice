import { expect, test, type Page } from '@playwright/test'
import { clerk, clerkSetup } from '@clerk/testing/playwright'
import { createClerkClient } from '@clerk/backend'
import { randomBytes } from 'node:crypto'

/**
 * The account page lives behind sign-in. A signed-out request for any of its
 * sections is turned away before the page renders: no profile frame, no plan
 * read.
 */
for (const path of ['/account', '/account/security', '/account/plan']) {
  test(`signed out, ${path} sends the reader to sign in`, async ({ request }) => {
    const response = await request.get(path, { maxRedirects: 0 })
    expect([302, 303, 307, 308]).toContain(response.status())
    const location = response.headers()['location'] ?? ''
    expect(location).not.toBe('')
    expect(new URL(location, 'http://localhost').pathname).not.toMatch(/^\/account/)
  })
}

/*
 * Signed in, with a synthetic `+clerk_test` user created on the Clerk
 * Development instance for this run and deleted after it. Opt-in: CI holds
 * Development keys, and a run that creates (and, if cancelled, leaves) a Clerk
 * user each time is not wanted there. Run with E2E_ACCOUNT_SIGNED_IN=1 and
 * Development keys; Production keys are never accepted.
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

  test('Manage account in the header menu opens /account', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await signIn(page)
    await page.goto('/markets')
    await page.locator('button[aria-label^="Account menu"]').first().click()
    await page.getByRole('link', { name: 'Manage account' }).click()
    await expect(page).toHaveURL(/\/account$/)
    await expect(page.getByRole('heading', { name: 'Account', exact: true })).toHaveCount(1)
  })

  test('Sign out is on the account page, and ends the session', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await signIn(page)
    await page.goto('/account')
    await page.locator('[data-account-sign-out]').click()
    await expect(page).toHaveURL(/\/$/)
    await expect(page.locator('.site-header').getByRole('link', { name: /Join|Create free account/ }).first()).toBeVisible({ timeout: 15_000 })
  })

  test('Manage account in the phone ticker menu opens /account', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await signIn(page)
    await page.goto('/stocks/QAS')
    await page.locator('[data-ticker-chrome="ready"]').getByRole('button', { name: 'Menu' }).click()
    await page.getByRole('dialog', { name: 'Menu' }).getByRole('link', { name: 'Manage account' }).click()
    await expect(page).toHaveURL(/\/account$/)
  })

  test('a Free plan page invites to Pro with one point per gated row', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await signIn(page)
    await page.goto('/account/plan')
    const invite = page.locator('[data-account-invite] [data-prompt-panel]')
    await expect(invite).toHaveAttribute('data-status', 'invite')
    await expect(invite.locator('[data-prompt-visual]')).toBeVisible()
    await expect(invite.locator('li')).toHaveText(['AI research', 'Model Lab runs', 'Picks in rank order', 'Spreadsheet export'].map((label) => new RegExp(label)))
    await expect(invite.getByRole('link', { name: 'See plans' })).toHaveAttribute('href', '/pricing')

    // The invite has no sentence of its own: the points say what Pro opens.
    await expect(invite.locator('[data-prompt-description]')).toHaveCount(0)
    // The Model Lab is one of Pro's points here, so its balance is not shown to a Free account.
    await expect(page.locator('[data-account-allowance]')).toHaveCount(0)
  })

  // Founder FV-21, 2026-12-01: Clerk's self-serve delete left a paid plan billing
  // and the account's data, so Security asks support instead.
  test("Security has no Clerk delete control, and Request deletion emails support", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await signIn(page)
    await page.goto('/account/security')
    await page.locator('.cl-userProfile-root').first().waitFor()
    await page.locator('.cl-profileSection__password, .cl-profileSection__activeDevices').first().waitFor()

    await expect(page.locator('.cl-profileSection__danger')).toBeHidden()
    await expect(page.locator('.cl-profileSectionPrimaryButton__danger')).toBeHidden()
    await expect(page.getByRole('button', { name: /delete account/i })).toHaveCount(0)

    const row = page.locator('[data-account-deletion]')
    await expect(row.getByRole('heading', { name: 'Delete account' })).toBeVisible()
    const link = row.getByRole('link', { name: 'Request deletion' })
    await expect(link).toBeVisible()
    await expect(link).toHaveAccessibleDescription(/support@vesconte\.com/)
    const href = new URL((await link.getAttribute('href')) ?? '')
    expect(href.protocol).toBe('mailto:')
    expect(href.pathname).toBe('support@vesconte.com')
    expect(href.searchParams.get('subject')).toBe(`Delete my Vesconte account (${userId})`)
    expect(href.searchParams.get('body')).toBe(`Account ID: ${userId}`)

    // Only on Security: Profile and Plan keep their own content.
    await page.goto('/account')
    await page.locator('.cl-userProfile-root').first().waitFor()
    await expect(page.locator('[data-account-deletion]')).toHaveCount(0)
  })

  for (const viewport of [{ width: 390, height: 844 }, { width: 1440, height: 900 }]) {
    test(`at ${viewport.width}px one Account heading and our own section row`, async ({ page }) => {
      await page.setViewportSize(viewport)
      await signIn(page)
      await page.goto('/account')
      await page.locator('.cl-userProfile-root').first().waitFor()
      await expect(page.getByRole('heading', { name: 'Account', exact: true })).toHaveCount(1)

      const sections = page.getByRole('navigation', { name: 'Account sections' })
      await expect(sections.getByRole('link')).toHaveText(['Profile', 'Security', 'Plan'])
      await expect(sections.getByRole('link', { name: 'Profile' })).toHaveAttribute('aria-current', 'page')
      // Clerk's own rail and phone menu row are not drawn.
      await expect(page.locator('.cl-navbar')).toBeHidden()
      await expect(page.locator('.cl-navbarMobileMenuRow')).toBeHidden()
      // The photo and name show once, in the identity band; the Profile row keeps its action.
      await expect(page.locator('.cl-userPreview')).toBeHidden()
      await expect(page.locator('.cl-profileSectionPrimaryButton__profile')).toBeVisible()

      await sections.getByRole('link', { name: 'Security' }).click()
      await expect(page).toHaveURL(/\/account\/security$/)
      await expect(sections.getByRole('link', { name: 'Security' })).toHaveAttribute('aria-current', 'page')

      await sections.getByRole('link', { name: 'Plan' }).click()
      await expect(page).toHaveURL(/\/account\/plan$/)
      await expect(page.getByRole('heading', { name: 'Plan', exact: true })).toBeVisible()

      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
      expect(overflow).toBeLessThanOrEqual(0)
    })
  }
})
