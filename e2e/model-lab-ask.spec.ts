import { expect, test, type Page, type Request } from './fixtures/test'
import { openQuestion, TEST } from './support/question'

/* The page to ask (pictures 01, 02, 09, 11, 12, 14 and the states that were not drawn), on the examples of the contract. */
const START = '/lab/new?start=rate_in_three_months'
const isAsk = (request: Request) => request.method() === 'POST' && request.url().endsWith('/question/ask')
const next = (page: Page) => page.waitForRequest(isAsk).then((request) => request.postDataJSON())
const ready = (page: Page) => expect(page.locator('[data-ask-page=question]')).toBeVisible()
/** The wide page has its own Run, a phone the one in the bar. */
const run = (page: Page) => page.getByRole('button', { name: 'Run', exact: true })
const overflow = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - innerWidth)

test('a change sends its move with the question as it came, and the draft stays in the tab', async ({ page }) => {
  const first = page.waitForResponse((response) => isAsk(response.request()))
  await openQuestion(page, START)
  const { question, from } = await (await first).json()
  await ready(page)
  // The address said where it began, and no more is written in it.
  await expect(page).toHaveURL(/\/lab\/new$/)

  let body = next(page)
  await page.getByRole('radio', { name: 'Do they move together?' }).click()
  expect(await body).toEqual({ question, from, dropped: [], typed: null, moves: [{ do: 'kind', kind: 'together' }] })

  body = next(page)
  await page.getByRole('radio', { name: 'A yes or no' }).click()
  expect((await body).moves).toEqual([{ do: 'answer', as: 'yes_no' }])

  await page.getByRole('button', { name: 'Prices in shops, US over 12 months, in this question' }).click()
  body = next(page)
  await page.getByRole('menuitemradio', { name: 'What it is compared with' }).click()
  expect((await body).moves).toEqual([{ do: 'role', line: 'inflation', role: 'compared_with' }])

  body = next(page)
  await page.reload()
  expect(await body).toEqual({ question, from, dropped: [], typed: null, moves: [] })
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Where will the US 10-year rate be in three months?')
})

test('a word of the sentence opens its choice, and the months kept apart change every count', async ({ page }) => {
  await openQuestion(page, START)
  await page.getByRole('button', { name: 'every month', exact: true }).click()
  await expect(page.locator('[data-ask-choice="2"]')).toHaveAttribute('data-open', 'true')
  await expect(page.locator('[data-ask-choice="2"] button').first()).toBeFocused()
  await page.locator('[data-ask-choice="7"]').getByRole('button', { name: 'Change' }).click()
  const body = next(page)
  await page.locator('[data-ask-choice="7"]').getByRole('radio', { name: '24 months' }).click()
  expect((await body).moves).toEqual([{ do: 'set', path: 'apart', value: '24 months' }])
  await expect(page.locator('[data-ask-choice="7"]')).toContainText('The newest 24 months stay out of the run, from Dec 29, 2020. The run judges 308 months, to Aug 2020. The final test can judge 21 today.')
  await expect(page.locator('[data-ask-known]')).toContainText('Final test, later')
  await expect(page.locator('[data-ask-choice="7"]').getByRole('radio', { name: '24 months' })).toBeFocused()

  // Two values are two tries, sent as one list.
  const learner = page.locator('[data-ask-choice="6"]')
  await learner.getByRole('button', { name: 'Change' }).click()
  await learner.getByRole('button', { name: 'Model: Try several' }).click()
  const tries = next(page)
  await learner.getByRole('button', { name: 'Trees, one after the other' }).click()
  expect((await tries).moves).toEqual([{ do: 'set', path: 'lines.said.learner', value: ['ridge', 'gbm'] }])
})

test('a refusal says its words once and keeps the question, and the next change sends the same one', async ({ page }) => {
  await openQuestion(page, START)
  await ready(page)
  let question: unknown = null
  await page.route('**/api/model-lab/question/ask', async (route) => {
    question = route.request().postDataJSON().question
    const answer = await (await route.fetch()).json()
    await route.fulfill({ json: { ...answer, question: null, refusal: { code: 'looks_ahead', where: null, line: null, by_move: 0 } } })
  }, { times: 1 })
  await page.getByRole('radio', { name: 'Does one move first?' }).click()
  await expect(page.getByText('That change would read a value before it was out.')).toHaveCount(1)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Where will the US 10-year rate be in three months?')
  await expect(page.getByRole('radio', { name: 'Can it be forecast?' })).toBeChecked()
  await expect(run(page)).toBeVisible()
  const body = next(page)
  await page.getByRole('radio', { name: 'What happens after?' }).click()
  expect((await body).question).toEqual(question)
})

test('a stop takes the place of Run, and says what can be done', async ({ page }) => {
  await openQuestion(page, START, 'ask.not-held')
  const stop = page.locator('[data-stop]')
  await expect(stop).toContainText('Storms: no measure of it on file.')
  await expect(run(page)).toHaveCount(0)
  await stop.getByRole('button', { name: 'Ask for this data' }).click()
  await expect(stop.getByText(/^You asked for it on /)).toBeVisible()
  const body = next(page)
  await stop.getByRole('button', { name: 'Run it without storms' }).click()
  expect((await body).moves).toEqual([{ do: 'drop_text', text: 'storms' }])
})

test('the count comes by itself, and a stop that it finds takes the place of Run', async ({ page }) => {
  await openQuestion(page, START, 'ask.forecast.counting')
  await expect(page.locator('[data-ask-known=counting]')).toContainText('Counting')
  await expect(run(page)).toBeVisible()
  await expect(page.locator('[data-ask-known=counted]')).toContainText('332')

  await openQuestion(page, START, 'ask.forecast.counting,count.stop')
  await expect(page.locator('[data-stop=too_few_cases]')).toContainText('Cases: 1. Needed: 2.')
  await expect(run(page)).toHaveCount(0)
})

test('one submission has one key: the same again after a failure, a new one for a new price', async ({ page }) => {
  await openQuestion(page, START)
  await ready(page)
  const seen: { key: string; cost: number }[] = []
  let at = 0
  await page.route('**/api/model-lab/question/runs', async (route) => {
    seen.push({ key: route.request().headers()['idempotency-key'], cost: route.request().postDataJSON().cost })
    at += 1
    if (at === 1) return route.abort()
    if (at === 2) return route.fulfill({ status: 409, json: { detail: { reason: 'price_not_confirmed', cost: 1.1 } } })
    return route.continue()
  })
  await run(page).click()
  await expect(page.getByText('It did not run')).toBeVisible()
  await run(page).click()
  await expect(page.getByText('The price changed. Look at the new one and press Run again.')).toBeVisible()
  await expect(page.locator('[data-ask-known]')).toContainText('1.1 coins')
  await run(page).click()
  await expect(page).toHaveURL(/\/lab\/runs\/[0-9a-f-]{36}$/)
  expect(seen.map(({ cost }) => cost)).toEqual([0.9, 0.9, 1.1])
  expect(seen[0].key).toBe(seen[1].key)
  expect(seen[2].key).not.toBe(seen[1].key)
  // The question went with the run: the page to ask opens empty again.
  await page.goto('/lab/new')
  await expect(page.locator('[data-ask-page=start]')).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Or begin with a question' })).toBeVisible()
})

test('a press whose answer was lost keeps its key when the page is read again, so one run is paid once', async ({ page }) => {
  await openQuestion(page, START)
  await ready(page)
  const keys: string[] = []
  await page.route('**/api/model-lab/question/runs', (route) => { keys.push(route.request().headers()['idempotency-key']); return keys.length === 1 ? route.abort() : route.continue() })
  await run(page).click()
  await expect(page.getByText('It did not run')).toBeVisible()
  await page.reload()
  await ready(page)
  await run(page).dblclick()
  await expect(page).toHaveURL(/\/lab\/runs\/[0-9a-f-]{36}$/)
  expect(keys).toEqual([keys[0], keys[0]])
  // Neither the question nor its key stays behind.
  expect(await page.evaluate(() => Object.keys(sessionStorage).filter((name) => name.startsWith('vesconte_lab_question')))).toEqual([])
})

test('an edit that is refused, or that did not arrive, keeps the words and the focus in the box', async ({ page }) => {
  await openQuestion(page, START)
  await ready(page)
  await page.getByRole('button', { name: 'Edit', exact: true }).click()
  const box = page.getByRole('combobox', { name: 'What do you want to know?' })
  await box.fill('Where will it be in a year?')
  await page.route('**/api/model-lab/question/ask', (route) => route.abort(), { times: 1 })
  await box.press('Enter')
  await expect(page.locator('[data-news]')).not.toBeEmpty()
  await expect(box).toHaveValue('Where will it be in a year?')
  await expect(box).toBeFocused()
  const body = next(page)
  await box.press('Enter')
  expect((await body).moves).toEqual([{ do: 'said', text: 'Where will it be in a year?' }])
  await expect(box).toHaveCount(0)
  await expect(page.getByRole('heading', { name: 'This will run' })).toBeFocused()
})

test('a first question that is refused stays in the box, with the focus', async ({ page }) => {
  await openQuestion(page, '/lab/new', 'ask.refused')
  const box = page.getByRole('combobox', { name: 'What do you want to know?' })
  await expect(async () => {
    await box.fill('Something of tomorrow')
    await box.press('Enter')
    await expect(page.locator('[data-news]')).toContainText('Nothing changed', { timeout: 1500 })
  }).toPass()
  await expect(box).toHaveValue('Something of tomorrow')
  await expect(box).toBeFocused()
})

test('test again shows what was and what is, the tries, and gives the change back', async ({ page }) => {
  await openQuestion(page, `/lab/new?from=${TEST.link}`)
  await expect(page.locator('del')).toHaveText('the same month')
  await expect(page.getByRole('row', { name: /^2 The month before Not run yet/ })).toBeVisible()
  const body = next(page)
  await page.getByRole('button', { name: 'Undo the change' }).click()
  expect((await body).moves).toEqual([{ do: 'set', path: 'lines.coffee_move.from', value: '-1 months' }, { do: 'set', path: 'lines.coffee_move.to', value: '+0 days' }])
})

test('on a phone the bar with Run hides nothing that has the focus, and leaves most of a small screen', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  await openQuestion(page, START)
  await ready(page)
  const bar = page.locator('[data-ask-dock]')
  await expect(bar.getByRole('button', { name: 'Run' })).toBeVisible()
  expect((await bar.boundingBox())!.height).toBeLessThan(568 * 0.45)
  await page.locator('[data-ask-page] h1').evaluate((title) => (title as HTMLElement).focus())
  for (let i = 0; i < 24; i++) {
    await page.keyboard.press('Tab')
    const under = await page.evaluate(() => {
      const at = document.activeElement, dock = document.querySelector('[data-ask-dock]')!
      if (!at || !at.closest('[data-ask-page]') || dock.contains(at)) return null
      const rect = at.getBoundingClientRect(), edge = dock.getBoundingClientRect().top
      return rect.bottom > edge + 1 && rect.height < edge ? `${at.textContent}: ${Math.round(rect.bottom - edge)} px under the bar` : null
    })
    expect(under).toBeNull()
  }
  await page.getByRole('button', { name: /more choices/ }).click()
  await expect(page.locator('[data-ask-choice]')).toHaveCount(8)
  await expect(page.locator('[data-ask-choice="8"]')).toBeVisible()
})

for (const [state, path] of [
  ['', '/lab/new'], ['', START], ['', `/lab/new?from=${TEST.link}`], ['', `/lab/new?from=${TEST.number}`],
  ['ask.typed', START], ['ask.refused', START], ['ask.money', START], ['ask.not-held', START], ['ask.forecast.counting', START], ['ask.forecast.not-counted', START], ['ask.forecast.months-kept-apart', START],
] as const) {
  test(`${state || path} opens with no error and no sideways scroll`, async ({ page }) => {
    const errors: string[] = []
    page.on('console', (message) => { if (message.type() === 'error' && !/clerk|ERR_|Failed to load/i.test(message.text())) errors.push(message.text()) })
    page.on('pageerror', (error) => { if (!/clerk/i.test(String(error))) errors.push(String(error)) })
    for (const width of [320, 1440]) {
      await page.setViewportSize({ width, height: 900 })
      await openQuestion(page, path, state)
      await expect(page.locator(`[data-ask-page=${path === '/lab/new' || state === 'ask.refused' ? 'start' : 'question'}]`)).toBeVisible()
      await expect(page.locator('[data-ask-page][aria-busy]')).toHaveCount(0)
      const all = page.getByRole('button', { name: /^See all \d/ })
      if (await all.count()) await all.click()
      expect(await overflow(page), `${width} px`).toBeLessThanOrEqual(0)
      await page.evaluate(() => sessionStorage.clear())
    }
    expect(errors).toEqual([])
  })
}

test('a question about money leads to its own page, and says that nothing comes along', async ({ page }) => {
  await openQuestion(page, START, 'ask.money')
  await expect(page.locator('[data-money]')).toContainText('Money still runs on its own page and only takes shares.')
  await expect(page.getByRole('link', { name: 'Open money page' })).toHaveAttribute('href', '/lab/new/money')
  await expect(run(page)).toHaveCount(0)
})

test('a session that ended says so over the page, and the question is still there', async ({ page }) => {
  await openQuestion(page, START)
  await ready(page)
  await page.route('**/api/model-lab/question/ask', (route) => route.fulfill({ status: 401, json: { error: 'unauthenticated' } }), { times: 1 })
  await page.getByRole('radio', { name: 'Do they move together?' }).click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await expect(page.locator('[data-ask-page=question]')).toHaveCount(1)
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toBeHidden()
  await expect(run(page)).toBeVisible()
  await page.reload()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Where will the US 10-year rate be in three months?')
})

test('a change pressed while another is on its way goes after it, once, on the question that came back', async ({ page }) => {
  await openQuestion(page, START)
  await ready(page)
  const sent: unknown[] = []
  let letGo = () => {}
  const held = new Promise<void>((resolve) => { letGo = resolve })
  await page.route('**/api/model-lab/question/ask', async (route) => {
    sent.push(route.request().postDataJSON().moves)
    if (sent.length === 1) await held
    await route.continue()
  })
  await page.getByRole('radio', { name: 'A yes or no' }).click()
  await expect.poll(() => sent.length).toBe(1)
  await page.getByRole('radio', { name: 'A yes or no' }).click()
  await page.getByRole('radio', { name: 'An order' }).click()
  letGo()
  await expect.poll(() => sent.length).toBe(2)
  await expect(page.locator('[data-ask-page][aria-busy]')).toHaveCount(0)
  expect(sent).toEqual([[{ do: 'answer', as: 'yes_no' }], [{ do: 'answer', as: 'order' }]])
})

test('a run that may not end in time says so beside Run and can still run, and its price says its sum', async ({ page }) => {
  await openQuestion(page, '/lab/new?from=d818efb4-64c0-5377-9b11-05ad0173f204', 'ask.forecast.may-not-end')
  const known = page.locator('[data-ask-known]')
  await expect(known).toContainText('2 tries x 2 coins + 1 try x 10 coins')
  await expect(known).toContainText('14 coins')
  await expect(known.locator('[data-may-not-end]')).toContainText('It may not end in time')
  const run = known.getByRole('button', { name: 'Run', exact: true })
  await expect(run).not.toHaveAttribute('aria-disabled', 'true')
})

test('one of our questions says that it is ours until the person writes the sentence, and its picture names the line that it draws', async ({ page }) => {
  await openQuestion(page, '/lab/new')
  const card = page.getByRole('listitem').filter({ has: page.getByRole('button', { name: 'What happens to the euro after its central bank moves its rate?' }) })
  await expect(card.locator('[data-line="0"]')).toHaveCount(1)
  await expect(card.locator('p').first()).toContainText('Dollars for one euro')
  const body = next(page)
  await card.getByRole('button').click()
  expect(await body).toEqual({ question: null, from: { starter: 'euro_after_its_rate' }, dropped: [], typed: null, moves: [{ do: 'starter', starter: 'euro_after_its_rate' }] })
})

test('a space at the edge of a part that can be pressed is drawn beside it', async ({ page }) => {
  await page.route('**/api/model-lab/question/ask', async (route) => {
    const ask = await (await route.fetch()).json()
    const part = (text: string, line: string | null) => ({ text, choice: null, line, change: null })
    await route.fulfill({ json: { ...ask, says: [[part('the change of ', 'slope'), part('the ECB deposit rate', 'inflation'), part(' over the day before', 'slope'), part('.', null)]] } })
  })
  await openQuestion(page, START)
  const says = page.locator('[aria-labelledby="ask-says"]')
  await expect(says).toContainText('the change of the ECB deposit rate over the day before.')
  const gaps = await says.getByRole('button').evaluateAll((all) => all.map((one) => one.getBoundingClientRect()).slice(0, 3).map(({ left, right }, i, rows) => (i ? left - rows[i - 1].right : 0) + 0 * right))
  expect(gaps[1]).toBeGreaterThan(2)
  expect(gaps[2]).toBeGreaterThan(2)
})
