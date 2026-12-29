import { expect, test } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { drawn, inHundred } from '../lib/model-lab/question/numbers'
import { PARTS, PART_WORDS } from '../lib/model-lab/question/words'
import { openQuestion, openQuestionState, TEST } from './support/question'

const example = (name: string) => JSON.parse(readFileSync(join(process.cwd(), 'lib/model-lab/fixtures/question', `${name}.json`), 'utf8'))
const part = (id: (typeof PARTS)[number]) => `#part-${id} button`

test('from one of the five numbers to its part and back, by keyboard', async ({ page }) => {
  await openQuestion(page, `/lab/runs/${TEST.link}`)
  await expect(page.locator('[data-parts] [aria-expanded="true"]')).toHaveCount(0)
  const last = page.locator('[data-number="one-case"] a')
  await last.focus()
  await page.keyboard.press('Enter')
  await expect(page.locator(part('cases'))).toBeFocused()
  await expect(page.locator(part('cases'))).toBeInViewport()
  await expect(page).toHaveURL(/#part-cases$/)
  await expect(page.locator('[data-every-case] tbody tr')).toHaveCount(25)
  await page.keyboard.press('Tab')
  await expect(page.locator('[data-back]')).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(last).toBeFocused()
  await expect(last).toBeInViewport()
})

test('another version, opened from this one, reads its own cases from the first', async ({ page }) => {
  await openQuestion(page, `/lab/runs/${TEST.number}#part-cases`)
  await expect(page.locator('[data-every-case] tbody tr').first()).toBeVisible()
  const older = page.waitForRequest((request) => /\/cases\?.*cursor=/.test(request.url()))
  await page.locator('[data-every-case]').getByRole('button', { name: 'Older' }).click()
  await older
  await expect(page.locator('[data-every-case] table[aria-busy]')).toHaveCount(0)
  // The examples have one version of each run: another answer at the same address stands for the second.
  await openQuestionState(page, 'answer.yes-no')
  const asked = page.waitForRequest((request) => request.url().includes('/cases?'))
  await page.evaluate((id) => (window as unknown as { next: { router: { push: (href: string) => void } } }).next.router.push(`/lab/runs/${id}?version=2#part-cases`), TEST.number)
  expect((await asked).url()).not.toContain('cursor')
})

test('one part is open at a time, and its address opens it again', async ({ page }) => {
  await openQuestion(page, `/lab/runs/${TEST.number}`)
  for (const id of PARTS) {
    await page.locator(part(id)).click()
    await expect(page.locator('[data-parts] h3 [aria-expanded="true"]')).toHaveCount(1)
    await expect(page.locator(`[data-part="${id}"]`)).not.toBeEmpty()
  }
  await page.locator(part('compared-with')).click()
  await expect(page.locator('[data-part="compared-with"] tbody tr').first()).toContainText('No change')
  await page.reload()
  await expect(page.locator('[data-part="compared-with"]')).toBeVisible()
  await expect(page.locator(part('compared-with'))).toBeInViewport()
  await page.locator(part('compared-with')).click()
  await expect(page).toHaveURL(new RegExp(`${TEST.number}$`))
})

test('every number of the five comes from the answer', async ({ page }) => {
  for (const [id, name] of [[TEST.link, 'answer.link'], [TEST.after, 'answer.after'], [TEST.number, 'answer.number'], [TEST.yesNo, 'answer.yes-no']] as const) {
    const [s] = example(name).trust.statements
    await openQuestion(page, `/lab/runs/${id}`)
    const five = page.locator('[data-five-numbers]').first()
    const number = (which: string) => five.locator(`[data-number="${which}"]`).first()
    await expect(number('luck')).toContainText(`${inHundred(s.luck.counted_in_100)} times in 100`)
    const places = s.unit === 'points of chance' ? 0 : s.unit === 'percent' ? 1 : undefined
    await expect(number('range')).toContainText(`${drawn(s.range.counted.low, s.unit, { signed: true, places })}${s.unit === 'percent' ? '%' : ''} to ${drawn(s.range.counted.high, s.unit, { signed: true, places })}`)
    await expect(number('next')).toContainText(s.next.state === 'measured' ? `${s.next.held_in_100} or ${s.next.held_when_nothing_in_100}` : 'Not measured yet')
    if (s.cases_missing.state === 'no_gain') await expect(number('cases')).toContainText('Not calculated')
    else await expect(number('cases')).toContainText(s.cases_missing.smallest_seen ? `a link of ${drawn(s.cases_missing.smallest_seen, 'link')}` : 'over 100 years')
    await expect(number('one-case')).toContainText(drawn(s.unit === 'link' || s.unit === 'percent' ? s.one_case.without_it : Math.abs(s.one_case.without_it), s.unit))
  }
})

test('on a phone the final test stands alone and the other eight open with one press', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await openQuestion(page, `/lab/runs/${TEST.apart}`)
  await expect(page.locator('[data-parts] h3:visible')).toHaveCount(1)
  await expect(page.locator(part('final-test'))).toContainText('24 months kept apart, not opened')
  await page.getByRole('button', { name: /^8 more parts/ }).click()
  await expect(page.locator('[data-parts] h3:visible')).toHaveCount(9)
  await expect(page.getByRole('button', { name: new RegExp(`^${PART_WORDS.technical}`) })).toBeVisible()
})

test('the cases are read a page at a time, and a failed read has its own way back', async ({ page }) => {
  let fails = true
  await page.route('**/api/model-lab/question/tests/*/cases*', (route) => (fails ? route.fulfill({ status: 502, json: { error: 'upstream' } }) : route.fallback()))
  await openQuestion(page, `/lab/runs/${TEST.link}#part-cases`)
  await expect(page.getByText('The cases didn’t load')).toBeVisible()
  fails = false
  await page.locator('[data-every-case]').getByRole('button', { name: 'Try again' }).click()
  await expect(page.locator('[data-every-case]').getByRole('status')).toHaveText('1 to 25 of 393')
  await page.getByRole('button', { name: 'Older' }).click()
  await expect(page.locator('[data-every-case]').getByRole('status')).toHaveText('26 to 50 of 393')
})
