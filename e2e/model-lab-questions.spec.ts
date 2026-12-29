import { expect, test } from '@playwright/test'
import { QUESTION, TEST, openQuestion } from './support/question'

test('the list has every run, a filter asks the server, and no result stands in it', async ({ page }) => {
  await openQuestion(page, '/lab/runs')
  const rows = page.locator('[data-question-row]')
  await expect(rows).toHaveCount(8)
  await expect(rows.first()).not.toContainText(/in 100|%/)
  await expect(page.locator('[data-question-row="queued"] a').first()).toHaveAttribute('href', /\/lab\/runs\//)
  const asked = page.waitForRequest((r) => r.url().includes('/api/model-lab/question/questions?') && r.url().includes('type=yes_no'))
  await page.getByLabel('Kind').selectOption('yes_no')
  await asked
  // Money leaves for the same page with the columns that only those runs have, and one press comes back.
  await page.getByLabel('Kind').selectOption('money')
  await expect(page).toHaveURL(/\/lab\/runs\?kind=money$/)
  await expect(page.getByRole('columnheader', { name: 'Horizon' })).toBeVisible()
  await page.locator('[data-runs-filters]').getByRole('link', { name: /Money/ }).click()
  await expect(page).toHaveURL(/\/lab\/runs$/)
})

test('a person with no run is led to ask', async ({ page }) => {
  await openQuestion(page, '/lab/runs', 'questions.empty')
  await expect(page.locator('main').getByRole('link', { name: 'Ask a question' })).toHaveAttribute('href', '/lab/new')
})

test('one question: its tries, and another name by keyboard with the focus back on its button', async ({ page }) => {
  await openQuestion(page, `/lab/questions/${QUESTION}`)
  await expect(page.locator('[data-tries-table] tbody tr')).toHaveCount(2)
  await expect(page.locator('[data-tries-table]')).toContainText('92')
  const rename = page.getByRole('button', { name: 'Rename' })
  await expect(async () => {
    await rename.press('Enter')
    await expect(page.getByRole('textbox', { name: 'Name', exact: true })).toBeFocused({ timeout: 1000 })
  }).toPass()
  await page.getByRole('textbox', { name: 'Name', exact: true }).fill('Coffee and health shares')
  const sent = page.waitForRequest((r) => r.method() === 'PATCH')
  await page.keyboard.press('Enter')
  expect((await sent).postDataJSON()).toEqual({ title: 'Coffee and health shares' })
  await expect(rename).toBeFocused()
})

test('two answers stand side by side with what differs, and no difference is made up', async ({ page }) => {
  await openQuestion(page, `/lab/compare?answers=${TEST.link},${TEST.secondTry}`)
  await expect(page.getByRole('heading', { name: 'What differs' })).toBeVisible()
  await expect(page.locator('dl')).toContainText('taken from the month before')
  // Each side is named by what makes it different, never twice the same.
  await expect(page.getByRole('heading', { name: 'Coffee’s month: the same month' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Coffee’s month: the month before' })).toBeVisible()
  await expect(page.locator('main')).not.toContainText('no difference')
  await openQuestion(page, `/lab/compare?answers=${TEST.link}`)
  await expect(page.getByRole('heading', { name: 'Pick the second' })).toBeVisible()
})

for (const width of [320, 1440]) {
  test(`list, question and compare fit ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 })
    for (const path of ['/lab/runs', '/lab/runs?kind=money', `/lab/questions/${QUESTION}`, `/lab/compare?answers=${TEST.number},${TEST.apart}`]) {
      await openQuestion(page, path)
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), path).toBeLessThanOrEqual(0)
    }
  })
}

test('a question that was brought back by its id opens on its own page', async ({ page }) => {
  await openQuestion(page, `/lab/theses/${QUESTION}`)
  await expect(page).toHaveURL(new RegExp(`/lab/questions/${QUESTION}$`))
  await expect(page.locator('[data-question-page]')).toBeVisible()
})
