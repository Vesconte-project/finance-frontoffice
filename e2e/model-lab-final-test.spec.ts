import { expect, test } from '@playwright/test'
import { TEST, openQuestion, openQuestionState } from './support/question'

const PART = `/lab/runs/${TEST.apart}#part-final-test`
const final = '[data-final-test]'

test('before: the months kept, the price on the button, and one press is one final test', async ({ page }) => {
  await openQuestion(page, PART)
  await expect(page.locator(final)).toHaveAttribute('data-final-test', 'not_run')
  await expect(page.locator(final)).toContainText('24 months it has not been judged on')
  await expect(page.locator(final)).toContainText('The first look counts as 1.')
  const sent: { key: string; body: unknown }[] = []
  await page.route('**/final-test', async (route) => {
    if (route.request().method() !== 'POST') return route.fallback()
    sent.push({ key: route.request().headers()['idempotency-key'], body: route.request().postDataJSON() })
    return sent.length === 1 ? route.abort() : route.fallback()
  })
  const run = page.locator('[data-final-test-run]')
  await run.click()
  await expect(page.locator(`${final} [role="alert"]`)).toBeVisible()
  await run.click()
  await expect(page.locator(final)).toHaveAttribute('data-final-test', 'running')
  expect(sent).toHaveLength(2)
  expect(sent[1].key).toBe(sent[0].key)
  expect(sent[0].body).toEqual({ version: 1, cost: 0.9 })
})

test('a price that changed is shown and asked again', async ({ page }) => {
  await openQuestion(page, PART, 'error.price-changed')
  await page.locator('[data-final-test-run]').click()
  await expect(page.locator(`${final} [role="alert"]`)).toContainText('The price changed')
})

test('after: three results with their luck, and each month said and came', async ({ page }) => {
  await openQuestion(page, PART, 'answer.number.final-test-run,final-test.after')
  const part = page.locator(final)
  await expect(part).toContainText('0.76 points')
  await expect(part).toContainText('Luck alone does as well 84 times in 100, 1 look counted')
  await expect(part).toContainText('0.24 points further off')
  await expect(part.locator('figure')).toBeVisible()
  await expect(part).toContainText('The next look counts as 2.')
})

for (const [state, words] of [['failed', 'It is not a look'], ['stopped', 'Cases: 1. Needed: 2.'], ['running', 'The final test']] as const) {
  test(`${state}: it says so`, async ({ page }) => {
    await openQuestion(page, PART, `final-test.${state}`)
    await expect(page.locator(final)).toHaveAttribute('data-final-test', state)
    await expect(page.locator(final)).toContainText(words)
  })
}

test('one run with seven tries: each opens its own page', async ({ page }) => {
  await openQuestion(page, `/lab/runs/${TEST.several}`)
  const table = page.locator('[data-several-tries] table')
  await expect(table.locator('tbody tr')).toHaveCount(7)
  await expect(page.locator('[data-several-tries]')).toContainText('99 times in 100')
  await expect(table.getByRole('link').first()).toHaveAttribute('href', `/lab/runs/${TEST.several}?version=1`)
})

test('tries that end while the page is open come by themselves, with the luck of all', async ({ page }) => {
  await openQuestion(page, `/lab/runs/${TEST.several}`, 'answer.several-tries.running')
  const list = page.locator('[data-several-tries]')
  await expect(list).toContainText('3 of 7 tries are done')
  // The run ends: from here on every read has the finished list.
  await openQuestionState(page, '')
  await expect(list.locator('tbody tr')).toHaveCount(7)
  await expect(list).toContainText('99 times in 100')
  await expect(list).not.toContainText('tries are done')
})

test('stopped by keyboard: the focus goes to what came of it', async ({ page }) => {
  await openQuestion(page, PART, 'final-test.running')
  await page.getByRole('button', { name: 'Stop it' }).focus()
  await openQuestionState(page, 'final-test.stopped')
  await page.keyboard.press('Enter')
  await expect(page.locator(final)).toHaveAttribute('data-final-test', 'stopped')
  await expect(page.locator(`${final} > [role="status"]`)).toBeFocused()
})

test('on a phone the months said and came are all in view, in letters of 12 px', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await openQuestion(page, PART, 'answer.number.final-test-run,final-test.after')
  const drawing = page.locator(`${final} figure svg`).first()
  await expect(drawing).toBeVisible()
  const [scale, wide] = await drawing.evaluate((svg) => [(svg as SVGSVGElement).getScreenCTM()!.a, svg.getBoundingClientRect().right - innerWidth])
  expect(12 * scale).toBeGreaterThanOrEqual(11.5)
  expect(wide).toBeLessThan(0)
  await page.setViewportSize({ width: 320, height: 640 })
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0)
})

test('the luck comes after the result: the page reads again for a minute, then the reader asks for it', async ({ page }) => {
  let counted = false, reads = 0
  await page.clock.install()
  await page.route(/\/final-test(\?|$)/, async (route) => {
    if (route.request().method() !== 'GET') return route.fallback()
    reads += 1
    // What stood when it was asked: a read still on its way does not bring what came later.
    const ready = counted
    const response = await route.fetch()
    const body = await response.json()
    const waits = (part: object) => ({ ...part, separate: null, against: null, hardest: null, statement: null })
    return route.fulfill({ response, json: ready ? body : { ...body, only_apart: waits(body.only_apart), all: waits(body.all), change: null, counting: true } })
  })
  await openQuestion(page, PART, 'answer.number.final-test-run,final-test.after')
  const part = page.locator(final)
  await expect(part).toContainText('Its luck is not counted yet.')
  await expect(part).toContainText('0.76 points')
  await expect(part.locator('[data-luck-wait]')).toHaveAttribute('data-luck-wait', 'reading')
  await page.clock.fastForward(61_000)
  await expect(part).toContainText('The luck is not there yet.')
  const before = reads
  await page.clock.fastForward(30_000)
  expect(reads).toBe(before)
  counted = true
  await part.getByRole('button', { name: 'Read again' }).click()
  await page.clock.fastForward(3_000)
  await expect(part).toContainText('Luck alone does as well 84 times in 100')
  await expect(part.locator('[data-luck-wait]')).toHaveCount(0)
})
