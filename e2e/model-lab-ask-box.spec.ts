import { expect, test, type Page } from './fixtures/test'
import { openQuestion } from './support/question'

/* The box to ask in and the open list of things (pictures 01 and 11), by the keyboard. */
const box = (page: Page) => page.getByRole('combobox', { name: 'What do you want to know?' })
const sent = (page: Page) => page.waitForRequest((request) => request.method() === 'POST' && request.url().endsWith('/question/ask')).then((request) => request.postDataJSON())

test('Enter asks the sentence as it was written; nothing is marked by itself', async ({ page }) => {
  await openQuestion(page, '/lab/new')
  await box(page).fill('price of coffee and the US 10-year rate')
  await expect(page.getByRole('option')).toHaveCount(7)
  await expect(page.getByRole('option', { selected: true })).toHaveCount(0)
  const body = sent(page)
  await box(page).press('Enter')
  expect(await body).toMatchObject({ question: null, from: null, dropped: [], typed: 'price of coffee and the US 10-year rate', moves: [] })
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('price of coffee and the US 10-year rate')
  await expect(page.getByText('Pick a kind of question to see what will run.')).toBeVisible()
})

for (const width of [320, 1440]) {
  test(`the button asks the sentence too, with the list open, at ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 })
    await openQuestion(page, '/lab/new')
    const ask = page.locator('[data-question-box]').getByRole('button', { name: 'Ask', exact: true })
    await expect(ask).toHaveAttribute('aria-disabled', 'true')
    await box(page).fill('price of coffee and the US 10-year rate')
    await expect(page.getByRole('option')).toHaveCount(7)
    const body = sent(page)
    await ask.click()
    expect(await body).toMatchObject({ typed: 'price of coffee and the US 10-year rate', moves: [] })
  })
}

test('an arrow marks one, Escape closes the list and keeps the words, Enter picks what is marked', async ({ page }) => {
  await openQuestion(page, '/lab/new')
  await box(page).fill('co')
  await expect(page.getByRole('option')).toHaveCount(7)
  await box(page).press('ArrowDown')
  await box(page).press('ArrowDown')
  const marked = page.getByRole('option', { selected: true })
  await expect(marked).toContainText('Cocoa')
  await expect(box(page)).toHaveAttribute('aria-activedescendant', (await marked.getAttribute('id'))!)
  await box(page).press('Escape')
  await expect(page.getByRole('option')).toHaveCount(0)
  await expect(box(page)).toHaveValue('co')
  await expect(box(page)).toBeFocused()
  await box(page).press('ArrowUp')
  await expect(page.getByRole('option')).toHaveCount(7)
  await box(page).press('ArrowDown')
  const body = sent(page)
  await box(page).press('Enter')
  expect((await body).moves).toEqual([{ do: 'add', concept: 'commodity_price_month', thing: 'commodity:coffee', detail: {}, role: 'about' }])
})

test('the whole list opens in place, and its rows add in the role of the row it was opened from', async ({ page }) => {
  await openQuestion(page, '/lab/new')
  const everything = page.getByRole('button', { name: 'See everything we have' })
  await everything.click()
  const find = page.getByRole('combobox', { name: /^Add a thing/ })
  await expect(find).toBeFocused()
  await expect(page.getByRole('option')).toHaveCount(7)
  await find.press('Escape')
  await expect(find).toHaveCount(0)
  await expect(everything).toBeFocused()

  await openQuestion(page, '/lab/new?start=rate_in_three_months')
  await page.getByRole('button', { name: 'Add a thing' }).click()
  await expect(page.getByRole('option')).toHaveCount(7)
  await find.press('ArrowDown')
  const body = sent(page)
  await find.press('Enter')
  expect((await body).moves[0]).toMatchObject({ do: 'add', thing: 'commodity:coffee', role: 'reads' })
  await expect(page.getByRole('button', { name: 'Add a thing' })).toBeFocused()
})
