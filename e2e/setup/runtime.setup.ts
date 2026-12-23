import { mkdir, writeFile } from 'node:fs/promises'
import { dirname } from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import { CLERK_BROWSER, WITHOUT_CLERK_SECRET } from '../clerk-browser'

const clerkLoaded = (page: Page) => page.waitForFunction(() => Boolean((window as unknown as { Clerk?: { loaded?: boolean } }).Clerk?.loaded),
  undefined, { timeout: 10_000 })

/** Clerk's own script makes the browser known, on a page the middleware does not run on (`proxy.ts` matcher). */
async function meetClerk(page: Page) {
  await page.goto('/about', { waitUntil: 'domcontentloaded' })
  await clerkLoaded(page)
  const cookies = (await page.context().cookies()).filter(({ name }) => name.startsWith('__clerk_db_jwt') || name.startsWith('__client_uat'))
  expect(cookies.some(({ name }) => name.startsWith('__clerk_db_jwt')), 'Clerk must know this browser, or every page starts with failed handshakes').toBe(true)
  await mkdir(dirname(CLERK_BROWSER), { recursive: true })
  await writeFile(CLERK_BROWSER, JSON.stringify({ cookies, origins: [] }))
}

// A broken auth instance/redirect invalidates hundreds of downstream assertions.
// Exercise the real application and SDK once; never replace or bypass Clerk.
test('public application and Clerk are ready before UI assertions', async ({ page, baseURL }) => {
  if (WITHOUT_CLERK_SECRET) await meetClerk(page)
  const response = await page.goto('/', { waitUntil: 'domcontentloaded' })
  expect(new URL(page.url()).origin, 'QA must stay on the local app, not an auth error endpoint').toBe(new URL(baseURL!).origin)
  expect(response?.status(), 'QA homepage must return successful HTML before running UI tests').toBe(200)
  expect(response?.headers()['content-type']).toContain('text/html')
  await expect(page.locator('main')).toBeVisible()
  await clerkLoaded(page)
})
