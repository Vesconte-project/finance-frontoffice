import { expect, test, type Page } from '@playwright/test'
import { becomes, signInComes } from './fixtures/sign-in'

/** The sign-in starts by itself, a moment after the page is there. The reader, who did nothing, loses nothing of what they read. */

test.afterEach(({ page }) => page.unrouteAll({ behavior: 'ignoreErrors' }))

/** From the moment a text is first seen: how often it was away at a frame, and whether the sign-in has started. */
async function watch(page: Page, text: string) {
  await page.addInitScript((words) => {
    const kept = window as unknown as { __seen: boolean; __away: number }
    kept.__seen = false
    kept.__away = 0
    const look = () => {
      const there = document.body?.innerText.toLowerCase().includes(words.toLowerCase()) ?? false
      if (there) kept.__seen = true
      else if (kept.__seen) kept.__away += 1
      requestAnimationFrame(look)
    }
    requestAnimationFrame(look)
  }, text)
}
/** Whether the text was seen, and at how many frames since then it was away. */
const seen = (page: Page) => page.evaluate(() => { const { __seen, __away } = window as unknown as { __seen: boolean; __away: number }; return { seen: __seen, away: __away } })
const started = (page: Page) => expect.poll(() => page.evaluate(() => (window as unknown as { Clerk?: { loaded: boolean } }).Clerk?.loaded ?? false), { message: 'the sign-in has started', timeout: 15_000 }).toBe(true)

/** Holds the script files that have a text in them, as on a slow line, until told. */
async function held(page: Page, text: string) {
  let go = () => {}, asked = 0
  const come = new Promise<void>((done) => { go = done })
  await page.route(/\/_next\/static\/chunks\/.*\.js/, async (route) => {
    const answer = await route.fetch({ maxRetries: 2 })
    if ((await answer.text()).includes(text)) { asked += 1; await come }
    return route.fulfill({ response: answer })
  })
  return { go, asked: () => asked }
}

/** A page, a text of the part that is waited for, and what the file of that part has in it. */
const PAGES = [
  ['/yields/qa-land/curve', 'Break-even yield rise', 'Break-even yield rise'],
  ['/commodities/qa-oil', 'Change by period', 'Change by period'],
  ['/indices/qa-followed', 'Returns by period', '"data-table":"falls"'],
  ['/stocks/QAFLC/holdings', 'Largest holdings', 'Largest holdings'],
  ['/stocks/QAS', 'Quick Read', 'Quick Read'],
] as const

for (const signedIn of [false, true]) for (const [path, text, inFile] of PAGES) test(`${path} keeps what it shows when the sign-in starts before the code of its tab, ${signedIn ? 'signed in' : 'signed out'}`, async ({ page }) => {
  await signInComes(page, { signedIn })
  await watch(page, text)
  const file = await held(page, inFile)
  await page.goto(path, { waitUntil: 'commit' })
  await started(page)
  await page.waitForTimeout(2_000)
  expect(file.asked(), 'the file that is held').toBeGreaterThan(0)
  expect(await seen(page)).toEqual({ seen: true, away: 0 })
  file.go()
  await page.waitForTimeout(1_000)
  expect(await seen(page)).toEqual({ seen: true, away: 0 })
})

test('a page keeps what it shows when the sign-in does not come, nor the code of its tab', async ({ page }) => {
  test.setTimeout(60_000)
  await page.route(/clerk\.browser\.js/, (route) => route.abort())
  const [path, text, inFile] = PAGES[0]
  await watch(page, text)
  const file = await held(page, inFile)
  await page.goto(path, { waitUntil: 'commit' })
  // It is asked for until its own limit, and then says that it failed.
  await expect.poll(() => page.evaluate(() => document.querySelector('script[data-clerk-js-script]') === null), { timeout: 30_000 }).toBe(true)
  await page.waitForTimeout(18_000)
  expect(file.asked()).toBeGreaterThan(0)
  expect(await seen(page)).toEqual({ seen: true, away: 0 })
})

test('who the reader is shows at once, also while a part of the page never comes', async ({ page }) => {
  await signInComes(page, { signedIn: true })
  const [path, text, inFile] = PAGES[0], header = page.locator('.site-header')
  await watch(page, text)
  await held(page, inFile)
  await page.goto(path, { waitUntil: 'commit' })
  const account = (name: string) => header.getByRole('button', { name: `Account menu for ${name}@qa.invalid` }), join = header.getByRole('link', { name: 'Join', exact: true })
  await expect(account('qa')).toBeVisible()
  // In the time of a few frames, and not once the part is here.
  await becomes(page, 'other')
  await expect(account('other')).toBeVisible({ timeout: 500 })
  await expect(account('qa')).toHaveCount(0)
  await becomes(page, null)
  await expect(join).toBeVisible({ timeout: 500 })
  await expect(page.getByText('@qa.invalid')).toHaveCount(0)
  await expect(account('other')).toHaveCount(0)
  expect(await seen(page)).toEqual({ seen: true, away: 0 })
})
