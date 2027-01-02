import { expect, test, type Page } from './fixtures/test'
import { heightOf } from './fixtures/late-room'

/** Buying, renting and letting a home, on the Property tab of a country (e2e/fixtures/instrument-homes.mjs). */

const chapter = (page: Page, id: string) => page.locator(`[data-research-chapter="${id}"]`).filter({ visible: true })
const field = (page: Page, id: string, name: string) => chapter(page, id).getByRole('spinbutton', { name, exact: true })
const panel = (page: Page, id: string, title: string | RegExp) => chapter(page, id).locator('[data-instrument-panel]').filter({ has: page.getByRole('heading', { name: title }) })
const open = (page: Page, slug: string) => page.goto(`/countries/${slug}/property`)
/** Until the page answers to the reader: a press before that is lost. */
const ready = async (page: Page) => expect(async () => { await chapter(page, 'buying').getByRole('button', { name: 'More: Upkeep' }).click(); await expect(chapter(page, 'buying').getByRole('button', { name: 'Reset figures' })).toBeVisible({ timeout: 500 }); await chapter(page, 'buying').getByRole('button', { name: 'Reset figures' }).click() }).toPass()
/** The reader's rent, asked for where the past waits for it. */
const writeRent = async (page: Page, rent: string) => {
  const asked = panel(page, 'buying', /Bought in each year/)
  await asked.getByRole('button', { name: 'Add rent for the same home' }).click()
  await expect(asked.getByRole('spinbutton', { name: 'Rent for the same home' })).toBeFocused()
  await page.keyboard.type(rent)
  await page.keyboard.press('Enter')
}
const noSideways = async (page: Page) => expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0)

test('opens at the rent at which both have the same, and all follows the rent that the reader writes', async ({ page }) => {
  const seen: string[] = []
  page.on('pageerror', (error) => seen.push(error.message))
  await open(page, 'qa-homes')
  await ready(page)
  const today = panel(page, 'buying', 'Bought today'), past = panel(page, 'buying', /Bought in each year/)
  await expect(today).toContainText('Both have the same in year 10, at a rent of €788 a month')
  await expect(today).not.toContainText('Assumption')
  await expect(past.locator('[data-chart="past"]')).toHaveCount(0)
  // Sold later, the rent is another.
  await chapter(page, 'buying').getByRole('button', { name: 'More: Years in the home' }).click()
  await expect(today).toContainText(/Both have the same in year 11, at a rent of €(?!788)\d+ a month/)
  await writeRent(page, '867')
  await expect(today).toContainText('The owner has more from year 8')
  await expect(today).toContainText(/Rent at which both have the same, year 11.*€\d+ a month/)
  await expect(past).toContainText(/The owner had more after buying in \d+ of 32 years/)
  await expect(past).toContainText(/The ten years overlap: only 4 separate stretches since 1984\./)
  await expect(panel(page, 'letting', /Bought to let in each year/).locator('[data-instrument-chart], svg, [role="img"]').first()).toBeVisible()
  expect(seen).toEqual([])
})

test('a figure is changed with its buttons, the arrows or by writing it, and put back', async ({ page }) => {
  await open(page, 'qa-homes')
  await ready(page)
  await writeRent(page, '867')
  const rate = field(page, 'buying', 'Loan rate'), headline = panel(page, 'buying', 'Bought today'), reset = chapter(page, 'buying').getByRole('button', { name: 'Reset figures' })
  await expect(rate).toHaveAttribute('data-published', 'true')
  await expect(rate).toHaveValue('3.20%')
  const top = async () => (await chapter(page, 'letting').boundingBox())!.y + await page.evaluate(() => scrollY), before = await top()
  await chapter(page, 'buying').getByRole('button', { name: 'More: Loan rate' }).click()
  await expect(rate).toHaveValue('3.45%')
  await expect(rate).not.toHaveAttribute('data-published', 'true')
  await expect(chapter(page, 'buying')).toContainText('Your figure. Qa Bank, new and renegotiated home loans, Oct 2026: 3.20%')
  await expect(headline).toContainText(/The owner has more from year (9|1\d)/)
  // Nothing under it moves by more than a line of words as it is changed.
  expect(Math.abs(await top() - before)).toBeLessThan(48)
  await rate.focus()
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('Tab')
  await expect(rate).toHaveValue('3.20%')
  await rate.fill('12,5')
  await rate.press('Enter')
  await rate.blur()
  await expect(rate).toHaveValue('12.50%')
  await expect(headline).toContainText('The owner never has more in 30 years')
  // Half a year is none: the field shows the year that is worked out.
  const years = field(page, 'buying', 'Years in the home'), loan = field(page, 'buying', 'Length of the loan')
  await years.fill('7.6')
  await years.press('Enter')
  await expect(years).toHaveValue('8')
  await loan.fill('12.4')
  await loan.press('Enter')
  await expect(loan).toHaveValue('12 years')
  await rate.fill('words')
  await rate.blur()
  await expect(rate).toHaveValue('12.50%')
  await rate.fill('')
  await rate.blur()
  await expect(rate).toHaveValue('3.20%')
  await reset.focus()
  await page.keyboard.press('Enter')
  await expect(headline).toContainText('Both have the same in year 10')
  await expect(reset).toBeHidden()
  // The button is gone, and the keyboard goes on from the first figure under it.
  await expect(chapter(page, 'buying').locator('li button:enabled').first()).toBeFocused()
})

test('a year without a loan rate has an empty place that is pressed or reached with the arrows, and says why', async ({ page }) => {
  await open(page, 'qa-homes-anew')
  await ready(page)
  await writeRent(page, '867')
  const past = panel(page, 'buying', /Bought in each year/), bought = past.getByRole('slider', { name: /by year of buying$/ }), empty = bought.locator('[data-empty]')
  await expect(past).toContainText('No loan rate for 1995: not published for the whole year. No loan rate for 2005 and 2007: counted in another way from a month in each.')
  await expect(empty).toHaveCount(3)
  for (const width of [1440, 390, 320]) {
    await page.setViewportSize({ width, height: 900 })
    // As wide as the place of any other year, and between its neighbours.
    const [own, before] = await empty.nth(1).evaluate((place) => [place, place.previousElementSibling!].map((one) => one.getBoundingClientRect()).map(({ left, right, width }) => ({ left, right, width })))
    expect(own.width).toBeCloseTo(before.width, 1)
    expect(own.left).toBeCloseTo(before.right, 1)
    await noSideways(page)
  }
  await empty.nth(1).scrollIntoViewIfNeeded()
  await empty.nth(1).click()
  await expect(bought).toHaveAttribute('aria-valuenow', '2005')
  await expect(bought).toHaveAttribute('aria-valuetext', /^Bought in 2005: no loan rate, counted in another way/)
  await expect(past.getByRole('heading', { name: 'Bought in 2005' })).toBeVisible()
  await expect(past).toContainText('Counted in another way from a month in 2005.')
  await bought.focus()
  await page.keyboard.press('ArrowRight')
  await expect(bought).toHaveAttribute('aria-valuetext', /^Bought in 2006: the (owner|renter) had/)
  await page.keyboard.press('ArrowRight')
  await expect(bought).toHaveAttribute('aria-valuetext', /^Bought in 2007: no loan rate, counted in another way/)

  const let_ = panel(page, 'letting', /Bought to let in each year/), columns = let_.getByRole('slider', { name: /return on own money a year$/ })
  await expect(let_).toContainText('No loan rate for 2005 and 2007: counted in another way from a month in each.')
  await columns.focus()
  await page.keyboard.press('Home')
  for (let year = 1984; year < 2005; year++) await page.keyboard.press('ArrowRight')
  await expect(columns).toHaveAttribute('aria-valuetext', /^Bought in 2005, loan rates counted in another way: .*No loan rate.*%/)
})

test('the year sold is dragged or moved with the arrows, and a past year is pressed', async ({ page }) => {
  await open(page, 'qa-homes')
  await ready(page)
  await writeRent(page, '867')
  const sold = chapter(page, 'buying').getByRole('slider', { name: 'Year the home is sold' })
  await sold.focus()
  await page.keyboard.press('ArrowRight')
  await expect(sold).toHaveAttribute('aria-valuenow', '11')
  await expect(sold).toHaveAttribute('aria-valuetext', /^Year 11: owner €[\d,]+, renter €[\d,]+$/)
  await expect(field(page, 'buying', 'Years in the home')).toHaveValue('11')
  await page.keyboard.press('End')
  await expect(sold).toHaveAttribute('aria-valuenow', '30')
  await page.keyboard.press('Home')
  await expect(sold).toHaveAttribute('aria-valuenow', '1')
  const box = (await sold.locator('svg').boundingBox())!
  await page.mouse.move(box.x + box.width * 0.2, box.y + 40)
  await page.mouse.down()
  await page.mouse.move(box.x + box.width * 0.75, box.y + 40, { steps: 5 })
  await page.mouse.up()
  await expect(sold).toHaveAttribute('aria-valuenow', '15')

  const bought = chapter(page, 'buying').getByRole('slider', { name: /by year of buying$/ })
  await bought.focus()
  await page.keyboard.press('Home')
  await expect(chapter(page, 'buying')).toContainText('Bought in 1984')
  await expect(bought).toHaveAttribute('aria-valuetext', /^Bought in 1984: the (owner|renter) had \d+% of the price more/)
  // Every mark on the screen is said, and not only that of the year that is chosen.
  await expect(bought).toHaveAccessibleDescription(/^Years of inflation above 5%: \d{4}/)
  // The length is one for both chapters.
  await chapter(page, 'buying').getByRole('radio', { name: '20 years' }).click()
  await expect(chapter(page, 'buying').getByRole('heading', { name: 'Bought in each year, sold twenty years later' })).toBeVisible()
  await expect(chapter(page, 'letting').getByRole('heading', { name: 'Bought to let in each year, sold twenty years later' })).toBeVisible()
})

test('let by the room, and money in shares only with the return that the reader gives', async ({ page }) => {
  await open(page, 'qa-homes')
  await ready(page)
  const first = panel(page, 'letting', 'First year'), today = panel(page, 'buying', 'Bought today')
  await expect(first).toContainText('One empty month')
  await first.getByRole('radio', { name: 'By room' }).click()
  await expect(first).toContainText('1.5 empty months')
  await expect(field(page, 'letting', 'Rooms')).toBeVisible()
  await today.getByRole('radio', { name: 'Shares' }).click()
  await expect(today).toContainText(/Return on shares.*Until then, government bonds\./)
  // Until there is a return the figures are of bonds, and so is what is lit.
  await expect(today.getByRole('radio', { name: 'Government bonds' })).toBeChecked()
  await today.getByRole('button', { name: 'Add return on shares' }).click()
  await page.keyboard.type('6')
  await page.keyboard.press('Enter')
  await expect(field(page, 'buying', 'Return on money invested')).toHaveValue('6.00%')
  await expect(today.getByRole('radio', { name: 'Shares' })).toBeChecked()
})

test('a reset puts back what another choice hides too, and is there while anything of its chapter is changed', async ({ page }) => {
  await open(page, 'qa-homes')
  await ready(page)
  const first = panel(page, 'letting', 'First year'), today = panel(page, 'buying', 'Bought today'), reset = (id: string) => chapter(page, id).getByRole('button', { name: 'Reset figures' })
  await first.getByRole('radio', { name: 'By room' }).click()
  const rooms = field(page, 'letting', 'Rooms'), began = await rooms.inputValue()
  await rooms.fill('8')
  await rooms.press('Enter')
  await rooms.blur()
  await expect(rooms).toHaveValue('8')
  await first.getByRole('radio', { name: 'Whole home' }).click()
  await expect(rooms).toHaveCount(0)
  await reset('letting').click()
  await expect(reset('letting')).toBeHidden()
  await first.getByRole('radio', { name: 'By room' }).click()
  await expect(rooms).toHaveValue(began)
  // A return on shares is not on the page while the money is in the bonds.
  await today.getByRole('radio', { name: 'Shares' }).click()
  await today.getByRole('button', { name: 'Add return on shares' }).click()
  await page.keyboard.type('6')
  await page.keyboard.press('Enter')
  await today.getByRole('radio', { name: 'Government bonds' }).click()
  await expect(reset('buying')).toBeVisible()
  await reset('buying').click()
  await expect(reset('buying')).toBeHidden()
  await today.getByRole('radio', { name: 'Shares' }).click()
  await expect(today).toContainText(/Return on shares.*Until then, government bonds\./)
  // What was changed in the other chapter stays.
  await expect(first.getByRole('radio', { name: 'By room' })).toBeChecked()
})

test('without the difference invested there is no such rent, and the charts wait for the reader’s', async ({ page }) => {
  await open(page, 'qa-homes')
  await ready(page)
  await chapter(page, 'buying').getByRole('button', { name: 'Less: Renter invests the difference' }).click()
  const today = panel(page, 'buying', 'Bought today')
  await expect(today).toContainText('At no rent do both have the same.')
  await expect(chapter(page, 'buying').locator('[data-chart="today"]')).toHaveCount(0)
  await today.getByRole('button', { name: 'Add rent for the same home' }).click()
  await page.keyboard.type('900')
  await page.keyboard.press('Enter')
  await expect(chapter(page, 'buying').locator('[data-chart="today"]')).toHaveCount(1)
})

test('a country without rents, and one without a price or a loan rate, which works in percent', async ({ page }) => {
  await open(page, 'qa-homes-asked')
  for (const id of ['buying', 'letting']) await expect(panel(page, id, /in each year, sold ten years later/)).toContainText(/No rents for Qa Asked Homes.*Home prices from 1992/)
  await open(page, 'qa-homes-few')
  await ready(page)
  const today = panel(page, 'buying', 'Bought today'), buying = chapter(page, 'buying')
  await expect(today).toContainText('bought without a loan, in % of the price paid')
  await expect(today).toContainText('Both have the same in year 10, at a rent of 3.5% of the price a year')
  await buying.getByRole('button', { name: 'Add home price' }).click()
  await page.keyboard.type('200000')
  await page.keyboard.press('Enter')
  await expect(today).toContainText(/at a rent of €[\d,]+ a month/)
  await buying.getByRole('button', { name: 'Add loan rate' }).click()
  await page.keyboard.type('3')
  await page.keyboard.press('Enter')
  await expect(today).toContainText('Loan payment')
  await expect(today).not.toContainText('without a loan')
})

test('what is not answered is announced in its place, and a failure is no missing figure', async ({ page }) => {
  for (const slug of ['qa-homes-none', 'qa-homes-old']) {
    await open(page, slug)
    for (const id of ['buying', 'letting']) await expect(chapter(page, id).locator('[data-being-built="true"]'), `${slug} ${id}`).toHaveCount(1)
  }
  await open(page, 'qa-homes-down')
  for (const id of ['buying', 'letting']) {
    await expect(chapter(page, id)).toContainText('didn’t load')
    await expect(chapter(page, id).locator('[data-being-built="true"]')).toHaveCount(0)
  }
})

test('the first panel comes in the place kept for it', async ({ page }) => {
  await page.goto('/countries/qa-homes-late/property', { waitUntil: 'commit' })
  const kept = await heightOf(page, 'buying', true), came = await heightOf(page, 'buying', false)
  expect(Math.abs(came - kept)).toBeLessThan(80)
})

/** The rightmost edge of what a table writes, beyond the inside of its panel, and of a cell's words beyond the cell. */
const cutOff = (page: Page) => panel(page, 'buying', 'House, flat and room').evaluate((box) => {
  const table = [...box.querySelectorAll('table')].find((one) => one.getClientRects().length)!, style = getComputedStyle(table.parentElement!), inside = table.parentElement!.getBoundingClientRect().right - parseFloat(style.paddingRight)
  const words = [...table.querySelectorAll('th, td')].filter((cell) => !cell.querySelector('.sr-only')).map((cell) => { const range = document.createRange(); range.selectNodeContents(cell); return range.getBoundingClientRect().right - cell.getBoundingClientRect().right })
  return { homes: ['House', 'Flat', 'Room'].filter((name) => [...table.querySelectorAll('th')].some((head) => head.textContent!.startsWith(name))).length, past: Math.round(Math.max(table.getBoundingClientRect().right - inside, ...words)) }
})
for (const width of [320, 360, 390, 768, 1440]) test(`house, flat and room stay inside their panel at ${width}`, async ({ page }) => {
  await page.setViewportSize({ width, height: 900 })
  await open(page, 'qa-homes')
  await ready(page)
  const kinds = panel(page, 'buying', 'House, flat and room')
  await expect(kinds.locator('table').filter({ visible: true })).toContainText('Same in year 10')
  expect(await cutOff(page)).toEqual({ homes: 3, past: expect.any(Number) })
  expect((await cutOff(page)).past).toBeLessThanOrEqual(0)
  const price = field(page, 'buying', 'Home price')
  for (const dear of ['4500000', '45000000']) {
    await price.fill(dear)
    await price.press('Enter')
    await expect(kinds.locator('table').filter({ visible: true })).toContainText(dear === '4500000' ? '€4,500,000' : '€45,000,000')
    expect((await cutOff(page)).past, dear).toBeLessThanOrEqual(0)
  }
})

for (const width of [320, 360, 390]) test(`no name of a figure touches its buttons at ${width}`, async ({ page }) => {
  await page.setViewportSize({ width, height: 900 })
  await open(page, 'qa-homes')
  await ready(page)
  for (const [id, title] of [['buying', 'Effect of each figure'], ['letting', 'Effect on the return']]) {
    const near = await panel(page, id, title).locator('li:has([role="group"])').evaluateAll((rows) => rows.flatMap((row) => {
      const range = document.createRange()
      range.selectNodeContents(row.firstElementChild!)
      const words = range.getBoundingClientRect(), buttons = row.querySelector('[role="group"]')!.getBoundingClientRect()
      return words.right > buttons.left - 4 && words.bottom > buttons.top ? [row.textContent!.slice(0, 30)] : []
    }))
    expect(near, id).toEqual([])
  }
})

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true })
  test('nothing is wider than the screen, the buttons are as large as a finger, and a finger drags across', async ({ page }) => {
    await open(page, 'qa-homes')
    await ready(page)
    await writeRent(page, '867')
    await noSideways(page)
    for (const button of await chapter(page, 'buying').getByRole('button', { name: /^(More|Less): / }).all()) { const box = (await button.boundingBox())!; expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(44) }
    const sold = chapter(page, 'buying').getByRole('slider', { name: 'Year the home is sold' })
    await sold.scrollIntoViewIfNeeded()
    const box = (await sold.locator('svg').boundingBox())!, touch = await page.context().newCDPSession(page)
    const point = (part: number, down = 0) => [{ x: box.x + box.width * part, y: box.y + 60 + down }]
    await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: point(0.5) })
    for (const part of [0.55, 0.65, 0.75]) await touch.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: point(part) })
    await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    await expect(sold).toHaveAttribute('aria-valuenow', '15')
    await open(page, 'qa-homes-few')
    await expect(chapter(page, 'letting')).toContainText('Effect on the return')
    await noSideways(page)
  })
})
