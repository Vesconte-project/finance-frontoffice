import { expect, test, type Download, type Page } from './fixtures/test'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { openQuestion, RUN, TEST } from './support/question'

const example = (name: string) => JSON.parse(readFileSync(join(process.cwd(), 'lib/model-lab/fixtures/question', `${name}.json`), 'utf8'))
const at = (id: string) => `/lab/runs/${id}`

/** What the page says went wrong, without the sign-in service that a test has no way to reach. */
function watchErrors(page: Page): string[] {
  const errors: string[] = []
  page.on('console', (m) => { if (m.type() === 'error' && !/clerk|Failed to load resource|net::/i.test(m.text())) errors.push(m.text()) })
  page.on('pageerror', (e) => { if (!/clerk/i.test(String(e))) errors.push(String(e)) })
  return errors
}

const STATES: readonly (readonly [string, string, string, RegExp])[] = [
  ['a relation', at(TEST.link), '', /193 of 393 months/],
  ['a second try', at(TEST.secondTry), '', /Try 2\. Changed: coffee’s average price/],
  ['what happens after', at(TEST.after), '', /21 of 44 events/],
  ['a number', at(TEST.number), '', /This forecast says/],
  ['a yes or no', at(TEST.yesNo), '', /8 of 19 months/],
  ['months kept apart', at(TEST.apart), '', /The newest 24 months are kept apart/],
  ['the final test was run', at(TEST.apart), 'answer.number.final-test-run,final-test.after', /This forecast says/],
  ['several tries', at(TEST.several), '', /7 tries: coffee in the same month/],
  ['no data', at(TEST.notHeld), '', /No data for this/],
  ['no right', at(TEST.noRight), '', /No right to use it/],
  ['cannot be calculated', at(TEST.cannot), '', /It cannot be calculated/],
  ['an old run', at(TEST.oldRun), '', /The luck was not counted/],
  ['files removed', at(TEST.link), 'answer.files-expired', /removed on Feb 28, 2023/],
  ['a withdrawn source', at(TEST.number), 'answer.source-withdrawn', /Federal Reserve Board, Dec 27, 2022/],
  ['shared by another', at(TEST.apart), 'answer.shared-by-another', /Shared by another admin/],
  ['tries being counted', at(TEST.secondTry), 'answer.link.counting-tries', /Counting your earlier tries/],
  ['waiting', at(RUN), 'run.waiting', /3 runs before yours/],
  ['running', at(RUN), 'run.running', /12 of 28 years/],
  ['failed', at(RUN), 'run.failed', /It needed more memory/],
  ['ended in part', at('1511fa13-4422-550b-87e8-fb15f1a52e0f'), 'run.completed.in-part', /5 tries ran\. 2 did not run\./],
]

for (const [name, path, state, says] of STATES) {
  test(`${name}: opens at 1440 and 320 with no error and no sideways scroll`, async ({ page }) => {
    const errors = watchErrors(page)
    for (const width of [1440, 320]) {
      await page.setViewportSize({ width, height: 900 })
      await openQuestion(page, path, state)
      await expect(page.locator('main h1')).toHaveCount(1)
      await expect(page.locator('main').getByText(says).first()).toBeVisible()
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${width} px`).toBeLessThanOrEqual(0)
    }
    expect(errors).toEqual([])
  })
}

/** Every day in what the page was sent, in its HTML and in the data beside it. */
const daysIn = (text: string) => [...new Set(text.match(/\b20\d{2}-\d{2}-\d{2}\b/g) ?? [])]

test('months kept apart that were not opened are nowhere in what the page is sent', async ({ page }) => {
  const [answer, drawing, opened, after] = ['answer.number.months-kept-apart', 'drawing.number.months-kept-apart', 'drawing.final-test', 'final-test.after'].map(example)
  const cut: string = answer.final_test.from
  const sent: string[] = []
  page.on('response', async (response) => {
    if (/\/lab\/|\/api\/model-lab/.test(response.url()) && !/\/_next\//.test(response.url())) sent.push(await response.text().catch(() => ''))
  })
  await openQuestion(page, at(TEST.apart))
  await expect(page.locator('[data-answer="number"]')).toBeVisible()
  await page.waitForLoadState('networkidle')
  const all = [await page.content(), ...sent].join('\n').replaceAll('\\"', '"')

  // Two things may pass the cut: the level of the thing itself, and what it says now with the day of the run.
  const allowed = new Set<string>([...drawing.level.day, drawing.now.until, cut, answer.data.to, answer.at.slice(0, 10), answer.now.said.slice(0, 10), answer.now.until.slice(0, 10), answer.now.next, answer.now.newest.day, answer.final_test.price.pricing_version])
  expect(daysIn(all).filter((day) => day > cut && !allowed.has(day))).toEqual([])
  // What it said for a kept month, and how far off it was there, as numbers.
  const kept = (opened.said.on as string[]).flatMap((day, i) => (day > cut ? [opened.said.value[i], opened.said.change[i]] : []))
  expect(kept.length).toBeGreaterThan(20)
  const now = [answer.now.value, answer.now.change]
  // The miss of the simple answer there is 0.51, too short to look for alone; every other one is told by its digits.
  for (const value of [...kept, after.only_apart.miss, after.change.on_these]) if (!now.includes(value)) expect(new RegExp(`(?<![\\d.])${String(value).replace('.', '\\.')}(?!\\d)`).test(all), String(value)).toBe(false)
  // The line of what it said ends at the cut.
  expect((drawing.said.on as string[]).every((day) => day < cut)).toBe(true)
})

test('a run is stopped with one press, says so once, and the focus is on it', async ({ page }) => {
  await openQuestion(page, at(RUN), 'run.waiting')
  await page.getByRole('button', { name: 'Stop', exact: true }).click()
  const title = page.getByRole('heading', { name: 'The run ended early' }).first()
  await expect(title).toBeFocused()
  await expect(page.getByText('Charged 0 coins. All of it came back.')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Stop', exact: true })).toHaveCount(0)
  await expect(page.getByRole('status').filter({ hasText: 'The run ended early' })).toHaveCount(1)
})

test('FV-154: a run says how many are before it, where it is, why it ended, and what was charged', async ({ page }) => {
  const main = page.locator('main')
  await openQuestion(page, at(RUN), 'run.waiting')
  await expect(main).toContainText('3 runs before yours')
  await expect(page.getByRole('button', { name: 'Stop', exact: true })).toBeVisible()
  await openQuestion(page, at(RUN), 'run.running')
  await expect(page.locator('[data-step]')).toHaveText('12 of 28 years')
  await expect(page.getByRole('button', { name: 'Stop', exact: true })).toBeVisible()
  await openQuestion(page, at(RUN), 'run.failed')
  await expect(main).toContainText('It needed more memory')
  await expect(main).toContainText('Charged 0 coins. All of it came back.')
  await openQuestion(page, at('1511fa13-4422-550b-87e8-fb15f1a52e0f'), 'run.completed.in-part')
  await expect(main).toContainText('5 tries ran. 2 did not run.')
  await expect(main).toContainText('Charged 4.5 coins. The rest came back.')
})

test('when a run ends the page goes to its answer', async ({ page }) => {
  let ended = false
  await page.route(`**/api/model-lab/question/runs/${RUN}`, (route) => route.fulfill({ json: example(ended ? 'run.completed' : 'run.running') }))
  await openQuestion(page, at(RUN), 'run.running')
  await expect(page.locator('[data-step]')).toHaveText('12 of 28 years')
  ended = true
  await expect(page).toHaveURL(new RegExp(`${TEST.number}$`), { timeout: 15_000 })
})

test('keep, download, and a question that follows', async ({ page }) => {
  await openQuestion(page, at(TEST.number))
  await page.getByRole('button', { name: 'Keep', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Kept', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await page.getByRole('button', { name: 'More', exact: true }).click()
  await page.getByRole('menuitem', { name: 'Download' }).click()
  // The file comes through the site, and the browser writes it to disk. Its size is not known before, so its lines are said.
  const files = page.locator('[data-files]')
  await expect(files).toContainText('393 lines')
  await expect(files).toContainText('1 KB')
  // The tab of the link closes by itself once the file is saved.
  const coming = new Promise<Download>((saved) => { page.once('download', saved); page.context().once('page', (tab) => tab.once('download', saved)) })
  await files.getByRole('link', { name: 'Every case' }).click()
  const file = await coming
  expect(new URL(file.url()).pathname).toBe(`/api/model-lab/question/tests/${TEST.number}/files/cases.ndjson`)
  expect(file.suggestedFilename()).toBe('cases.ndjson')
  expect(await file.failure()).toBeNull()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('button', { name: 'More', exact: true })).toBeFocused()
  // The Ask page opens with the same move, and nothing of the question is in its address.
  const asked = page.waitForRequest((r) => r.method() === 'POST' && r.url().endsWith('/question/ask'))
  await page.getByRole('button', { name: 'Use this forecast inside another question' }).click()
  expect((await asked).postDataJSON()).toEqual({ question: null, from: { test_id: TEST.number, version: 1 }, dropped: [], typed: null, moves: [{ do: 'use_inside' }] })
  await expect(page).toHaveURL(/\/lab\/new$/)
})

test('a drawing that did not load is one block with a way to try again; the rest is whole', async ({ page }) => {
  // An answer that has a drawing, at an address whose drawing is not there.
  await openQuestion(page, at(TEST.oldRun), 'answer.number')
  const place = page.locator('[data-drawing]')
  await expect(place.getByRole('heading', { name: 'The drawing didn’t load' })).toBeVisible()
  await expect(place.getByRole('button', { name: 'Try again' })).toBeVisible()
  await expect(page.locator('[data-number]')).toHaveCount(5)
  await expect(page.locator('[data-parts] h3')).toHaveCount(9)
})

test('a forecast about more than one thing: a line for each thing, and no line joined through all of them', async ({ page }) => {
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 900 })
    await openQuestion(page, `/lab/runs/${TEST.number}`, 'answer.number.many-things,drawing.number.many-things')
    const card = page.locator('[data-answer]')
    await expect(card.locator('[data-big]')).toHaveText('3 things')
    const rows = card.locator('[data-now-of-many] tbody tr')
    await expect(rows).toHaveCount(3)
    await expect(rows.nth(1)).toContainText('German 10-year rate')
    // The level that this change starts from is not told: the change alone stands.
    await expect(rows.nth(2)).toContainText('Not known')
    await expect(rows.nth(2)).toContainText('−0.02 points')
    await expect(page.locator('[data-many-things]')).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0)
  }
})
