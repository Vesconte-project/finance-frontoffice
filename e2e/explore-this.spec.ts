import { expect, test, type Page } from './fixtures/test'
import { openQuestion } from './support/question'

/*
 * "Explore this" on the page of a thing: the button in its band and its three questions at the end. The page is
 * written once for everybody, so the right to the Lab is asked for after it is drawn. The sign-in service is not
 * reached from here: a stand-in says who is reading, and the site's own routes answer from the examples.
 */
const READER = `
  const user = { id: 'user_reader', publicMetadata: {}, organizationMemberships: [], emailAddresses: [] }
  const session = { id: 'sess_reader', status: 'active', user, lastActiveToken: { jwt: { claims: { sub: user.id, sid: 'sess_reader' } } }, getToken: async () => 'token', touch: async () => {} }
  const client = { id: 'client', sessions: [session], signedInSessions: [session], lastActiveSessionId: session.id }
  const now = { user, session, client, organization: null }, nothing = () => {}
  window.Clerk = new Proxy({ __internal_lastEmittedResources: now, loaded: true, status: 'ready', version: '6', isSignedIn: true, telemetry: { record: () => {} }, user, session, client, organization: null,
    load: async () => {}, on: () => {}, off: () => {}, addListener: (tell) => { tell(now); return () => {} } },
    { get: (own, key) => (key in own || key === 'then' || typeof key === 'symbol' ? own[key] : nothing) })
`
const signIn = (page: Page) => page.route('**/npm/@clerk/**', (route) => (/clerk\.browser\.js$/.test(new URL(route.request().url()).pathname) ? route.fulfill({ contentType: 'application/javascript', body: READER }) : route.fulfill({ contentType: 'application/javascript', body: '' })))
const button = (page: Page) => page.locator('[data-explore-button]')
const block = (page: Page) => page.locator('[data-explore-block]')

test('a reader of the Lab gets the button and three questions, and one opens the page to ask with nothing in its address', async ({ page }) => {
  await signIn(page)
  await openQuestion(page, '/currencies/qa-mark')
  await expect(block(page).getByRole('listitem')).toHaveCount(3)
  await expect(button(page)).toHaveText('Explore this')
  const asked = page.waitForRequest((request) => request.method() === 'POST' && request.url().endsWith('/api/model-lab/question/ask'))
  await block(page).getByRole('button', { name: /^Ask this: What moves with it/ }).click()
  await expect(page).toHaveURL(/\/lab\/new$/)
  const body = (await asked).postDataJSON()
  expect(body.question).toBeNull()
  expect(body.from).toEqual({ starter: 'what_moves_with_it' })
  expect(body.moves).toEqual([{ do: 'starter', starter: 'what_moves_with_it', concept: 'government_bond_yield', thing: 'country:us', detail: { tenor: '10y' } }])
  await expect(page.locator('[data-ask-page=question]')).toBeVisible()
})

for (const [name, route] of [
  ['the Lab is closed to him', '**/api/navigation'],
  ['the Lab does not hold the thing', '**/api/model-lab/question/ask?*'],
] as const) {
  test(`nothing is drawn when ${name}`, async ({ page }) => {
    await signIn(page)
    await page.route(route, (asked) => (route.includes('navigation') ? asked.fulfill({ json: { links: [] } }) : asked.fulfill({ status: 422, json: { detail: { reason: 'no_such_measure' } } })))
    const answered = page.waitForResponse((response) => (route.includes('navigation') ? response.url().endsWith('/api/navigation') : response.url().includes('/question/ask?')))
    await openQuestion(page, '/currencies/qa-mark')
    await answered
    await expect(page.locator('h1')).toBeVisible()
    await expect(button(page)).toHaveCount(0)
    await expect(block(page)).toHaveCount(0)
    await expect(page.locator('main')).not.toContainText('Model Lab')
  })
}

test('a page that the Lab has no name for asks it nothing', async ({ page }) => {
  await signIn(page)
  const asked: string[] = []
  page.on('request', (request) => { if (request.url().includes('/question/ask')) asked.push(request.url()) })
  await openQuestion(page, '/credit/united-states')
  await expect(page.locator('h1')).toBeVisible()
  await page.waitForLoadState('networkidle').catch(() => undefined)
  expect(asked).toEqual([])
  await expect(button(page)).toHaveCount(0)
})

test('on a phone the questions fit and the band keeps its shape', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  await signIn(page)
  await openQuestion(page, '/currencies/qa-mark')
  await expect(block(page).getByRole('listitem')).toHaveCount(3)
  await expect(button(page)).toBeHidden()
  // The band has no room for it: it stands with the questions, and asks about this thing alone.
  const asked = page.waitForRequest((request) => request.method() === 'POST' && request.url().endsWith('/api/model-lab/question/ask'))
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0)
  await block(page).getByRole('button', { name: /^Explore this/ }).click()
  expect((await asked).postDataJSON().moves).toEqual([{ do: 'add', concept: 'government_bond_yield', thing: 'country:us', detail: { tenor: '10y' }, role: 'about' }])
})
