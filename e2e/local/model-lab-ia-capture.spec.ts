import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import { clerk, clerkSetup } from '@clerk/testing/playwright'
import { createClerkClient } from '@clerk/backend'
import { fixtureId } from '../../lib/model-lab/fixtures/random'

/*
 * Captures for the Model Lab IA shell's contact sheet (F1.1): the Lab home, a thesis,
 * a single run, a set run, admin review, the alerts inbox, and the path from the
 * opened account menu into the Lab and into Alerts, before (CAPTURE_PHASE=before,
 * the /models routes) and after. Opt-in: it creates one Clerk Development user and
 * deletes it at the end. Synthetic fixtures only (MODEL_LAB_FIXTURES=true).
 */
const phase = process.env.CAPTURE_PHASE === 'before' ? 'before' : 'after'
const out = join(process.env.CAPTURE_DIR || 'test-results/model-lab-ia-capture', phase)
const before = phase === 'before'
const LAB = before ? '/models' : '/lab'
const ALERTS = before ? '/models/alerts' : '/alerts'
const REVIEW = before ? '/models/admin' : '/lab/review'
const THESIS = `${LAB}/theses/${fixtureId('thesis:quiet')}`
const SET = `${before ? '/models/tests' : '/lab/runs'}/${fixtureId('results:set-1')}`
const SINGLE = `${before ? '/models/tests' : '/lab/runs'}/${fixtureId('test:one-2')}`
const secretKey = process.env.CLERK_SECRET_KEY ?? ''
const email = `vesconte-lab-ia-${Date.now()}+clerk_test@example.com`
let userId: string | null = null
const words: Record<string, number> = {}

const VIEWS = [
  { name: '1440-light', width: 1440, height: 900, scheme: 'light' },
  { name: '1440-dark', width: 1440, height: 900, scheme: 'dark' },
  { name: '390-light', width: 390, height: 844, scheme: 'light' },
  { name: '320-light', width: 320, height: 568, scheme: 'light' },
] as const

test.describe.configure({ mode: 'serial' })
test.setTimeout(540_000)
test.use({ navigationTimeout: 30_000, actionTimeout: 20_000 })

test.beforeAll(async () => {
  expect(secretKey.startsWith('sk_test_'), 'a Clerk Development secret key').toBe(true)
  await clerkSetup()
  const user = await createClerkClient({ secretKey }).users.createUser({ emailAddress: [email], skipPasswordRequirement: true })
  userId = user.id
  mkdirSync(out, { recursive: true })
})

test.afterAll(async () => {
  if (userId) await createClerkClient({ secretKey }).users.deleteUser(userId)
  writeFileSync(join(out, 'words.json'), JSON.stringify(words, null, 2))
})

async function preview(page: Page, state: string, depth: string) {
  const url = new URL(process.env.PLAYWRIGHT_BASE_URL || 'http://localhost:3200').origin
  await page.context().addCookies([
    { name: 'model_lab_preview', value: encodeURIComponent(state), url },
    { name: 'model_lab_depth', value: depth, url },
  ])
}

async function shot(page: Page, name: string, full = true) {
  await page.waitForLoadState('networkidle').catch(() => undefined)
  await page.waitForTimeout(400)
  await page.screenshot({ path: join(out, `${name}.png`), fullPage: full })
  words[name] = await page.evaluate(() => (document.querySelector('main')?.innerText ?? document.body.innerText).split(/\s+/).filter(Boolean).length)
}

/** Follows a destination of the opened account menu; falls back to its address if the click does not navigate. */
async function follow(page: Page, name: RegExp, url: RegExp) {
  const link = page.locator('#site-header-menu').getByRole('link', { name }).first()
  const href = await link.getAttribute('href')
  await link.click()
  await page.waitForURL(url, { timeout: 15_000 }).catch(async () => { if (href) await page.goto(href) })
}

async function openAccountMenu(page: Page) {
  const trigger = page.locator('.site-header').getByRole('button', { name: /^Account menu for / })
  await expect(trigger).toBeVisible({ timeout: 30_000 })
  await trigger.click()
  await expect(page.locator('#site-header-menu')).toHaveAttribute('aria-hidden', 'false')
  await page.waitForTimeout(700)
}

test('captures', async ({ page }) => {
  await page.goto('/faq')
  await clerk.signIn({ page, emailAddress: email })
  for (const v of VIEWS) {
    await page.emulateMedia({ colorScheme: v.scheme, reducedMotion: 'reduce' })
    await page.setViewportSize({ width: v.width, height: v.height })
    // The path: the account menu opened over the Lab home, then each destination it opens.
    await preview(page, 'role=investor', 'advanced')
    await page.goto(LAB)
    await openAccountMenu(page)
    await shot(page, `path-1-account-menu-${v.name}`, false)
    await follow(page, /Model Lab/, new RegExp(`${LAB}$`))
    await shot(page, `path-2-lab-home-${v.name}`)
    await openAccountMenu(page)
    await follow(page, /Alerts/, /alerts/)
    await shot(page, `path-3-alerts-${v.name}`)
    // The objects.
    await page.goto(THESIS)
    await shot(page, `thesis-${v.name}`)
    await page.goto(SINGLE)
    await shot(page, `run-single-${v.name}`)
    await page.goto(SET)
    await shot(page, `run-set-${v.name}`)
    await preview(page, 'role=admin', 'lab')
    await page.goto(REVIEW)
    await shot(page, `review-${v.name}`)
  }
})
