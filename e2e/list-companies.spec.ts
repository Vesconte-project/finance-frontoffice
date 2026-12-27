import { expect, test, type Locator, type Page } from '@playwright/test'
import { companyTickersFixture } from './fixtures/companies.mjs'
import {
  ANSWER, THREE, TWO, PHONE, DESK, figure, remove, direction, weight, count, title, rows, company, symbols, button, open, build, orderOf, crowded,
  sideways, uncovered, type Direction, type Pick,
} from './fixtures/companies-page'

/*
 * The list of companies of /companies: where it stops, what a press on it does, and every width.
 * Apart from companies.spec.ts because each page draws about 640 companies, and CI gives the
 * tests of one shard ten minutes.
 */

test.describe('a press that ends the typing also does its own job', () => {
  /** Each press is held across the moment the typed number would be read by itself. */
  const PRESSES: Record<string, { at: (page: Page) => Locator; done: (page: Page) => Promise<void> }> = {
    Save: { at: (page) => button(page, 'Save'), done: async (page) => { await expect(button(page, 'Saved')).toBeVisible() } },
    Clear: { at: (page) => button(page, 'Clear'), done: async (page) => { await expect(button(page, 'Undo')).toBeVisible() } },
    'a company': { at: (page) => rows(page).nth(3).locator('[data-row]'), done: async (page) => { await expect(page.locator('[data-company][data-open]')).toHaveCount(1) } },
    'a direction': { at: (page) => direction(page, 'Net margin', 'Lower'), done: async (page) => { await expect(direction(page, 'Net margin', 'Lower')).toBeChecked() } },
    'a plus': { at: (page) => figure(page, 'Market cap'), done: async (page) => { await expect(remove(page, 'Market cap')).toBeVisible() } },
    'a minus': { at: (page) => remove(page, 'P/E'), done: async (page) => { await expect(remove(page, 'P/E')).toHaveCount(0) } },
    'the missing companies': { at: (page) => page.getByRole('link', { name: /missing a figure/ }), done: async (page) => { await expect(page.locator('#missing')).toBeInViewport() } },
  }

  test('on a computer', async ({ page }) => {
    // Seven presses, each from a page loaded again.
    test.slow()
    await open(page, { still: false })
    await build(page, TWO)
    const kept = await page.evaluate(() => window.sessionStorage.getItem('vesconte:companies-work')!)
    // A page keeps its work as it is left, so each load puts back the one to start from.
    await page.addInitScript((work) => window.sessionStorage.setItem('vesconte:companies-work', work), kept)
    const wanted = orderOf([['netMargin', 1, 1], ['priceToEarnings', -1, 90]]).slice(0, 3)
    for (const [name, { at, done }] of Object.entries(PRESSES)) {
      await test.step(name, async () => {
        await page.reload()
        await expect(count(page)).toHaveText(/^\d+ companies$/)
        await weight(page, 'Net margin').fill('1')
        await weight(page, 'P/E').click()
        await page.keyboard.press('ControlOrMeta+a')
        await page.keyboard.type('90')
        const box = (await at(page).boundingBox())!
        await page.mouse.move(box.x + Math.min(box.width / 2, 300), box.y + box.height / 2)
        await page.waitForTimeout(620)
        await page.mouse.down()
        await page.waitForTimeout(160)
        await page.mouse.up()
        await done(page)
        // The number typed counts too, where the same two figures still make the order.
        if (['Save', 'a company', 'a plus', 'the missing companies'].includes(name)) expect(await symbols(page, 3)).toEqual(wanted)
      })
    }
  })

  test('on a phone, the button that opens the list', async ({ page }) => {
    await open(page, { viewport: PHONE })
    await build(page, TWO)
    await weight(page, 'P/E').fill('90')
    await page.waitForTimeout(40)
    await page.getByRole('button', { name: /^Show \d+ companies$/ }).click()
    await expect(button(page, 'Edit')).toBeVisible()
    expect(await symbols(page, 3)).toEqual(orderOf([['netMargin', 1, 5], ['priceToEarnings', -1, 90]]).slice(0, 3))
  })
})

test('after a choice the list waits for the pointer, and a moving row keeps its press', async ({ page }) => {
  await open(page, { still: false })
  // The plus of a figure on the line of names is where a row or another plus may stand next.
  await build(page, [['Net margin', 'Higher']])
  await figure(page, 'Dividend yield').dblclick({ delay: 20 })
  await expect(page.getByRole('button', { name: /^Remove / })).toHaveCount(2)
  await expect(page.locator('[data-company][data-open]')).toHaveCount(0)

  await remove(page, 'Dividend yield').click()
  await direction(page, 'Net margin', 'Lower').click()
  const pressed = await rows(page).nth(6).evaluate((item) => {
    const box = item.getBoundingClientRect()
    return { x: box.left + 260, y: box.top + box.height / 2 }
  })
  await page.mouse.move(pressed.x, pressed.y)
  await page.mouse.down()
  const under = await page.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.closest('[data-company]')?.getAttribute('data-company'), pressed)
  await page.waitForTimeout(250)
  await page.mouse.up()
  await expect(page.locator('[data-company][data-open]')).toHaveAttribute('data-company', under!)
})

test('when the order changes the page stays where it is, and a first order starts at position 1', async ({ page }) => {
  await open(page)
  await build(page, THREE)
  await page.evaluate(() => window.scrollTo(0, 3000))
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(2900)
  const [before, order] = [await page.evaluate(() => window.scrollY), await symbols(page)]
  await direction(page, 'P/E', 'Higher').click()
  expect(await symbols(page)).not.toEqual(order)
  await page.waitForTimeout(150)
  expect(Math.abs(await page.evaluate(() => window.scrollY) - before)).toBeLessThanOrEqual(1)

  await page.evaluate(() => window.scrollTo(0, 0))
  await button(page, 'Clear').click()
  await figure(page, 'Net margin').click()
  await page.evaluate(() => window.scrollTo(0, 240))
  await direction(page, 'Net margin', 'Higher').click()
  await expect(rows(page).first().getByText('01', { exact: true })).toBeInViewport({ ratio: 1 })
})

test('a letter that is a mark of the style sheets is still a place in the list', async ({ page }) => {
  const [first, ...others] = ANSWER.companies
  const quoted = { ...first!, name: `"${first!.name}"` }
  await page.route('**/api/companies/figures', (route) => route.fulfill({ json: { ...ANSWER, companies: [quoted, ...others] } }))
  await open(page, { viewport: { width: 820, height: 900 } })
  await page.evaluate(() => window.scrollTo(0, 3000))
  await page.getByRole('combobox', { name: 'Go to letter' }).selectOption('"')
  await expect(company(page, quoted.symbol).getByRole('button')).toBeFocused()
  await expect(company(page, quoted.symbol).locator('[data-row]')).toBeInViewport()
})

test('the site’s search finds a company in the list, by its other listing too, and opens it there', async ({ page }) => {
  const second = ANSWER.companies.find(({ otherSymbols }, index) => index > 200 && otherSymbols.length > 0)!
  await page.route('**/api/tickers/index', (route) => route.fulfill({ json: { items: [
    ...companyTickersFixture(),
    { id: second.otherSymbols[0], kind: 'company', name: `${second.name} Second Listing`, exchange: 'CPH', hasSignals: false },
    { id: 'QZFAR', kind: 'company', name: 'Far Company', exchange: 'NASDAQ', hasSignals: false },
  ] } }))
  await open(page)
  const search = page.locator('.site-header').getByRole('combobox')
  const find = async (words: string, symbol: string) => {
    await search.click()
    await search.fill(words)
    await page.getByRole('option').filter({ hasText: symbol }).first().click()
  }
  const target = ANSWER.companies[400]!
  await find(target.name, target.symbol)
  await expect(company(page, target.symbol)).toHaveAttribute('data-open', '')
  await expect(async () => expect(await uncovered(company(page, target.symbol).locator('[data-row]'))).toBe(true)).toPass()
  await expect(page).toHaveURL('/companies')

  await find('Second Listing', second.otherSymbols[0]!)
  await expect(company(page, second.symbol)).toHaveAttribute('data-open', '')
  await expect(company(page, second.symbol).locator('[data-row]')).toBeInViewport()
  await expect(page.locator('[data-company][data-open]')).toHaveCount(1)

  // One that is not in the list opens its page, as everywhere else.
  await find('Far Company', 'QZFAR')
  await expect(page).toHaveURL('/stocks/QZFAR')
})

test.describe('on a phone', () => {
  test.use({ viewport: PHONE, isMobile: true, hasTouch: true, deviceScaleFactor: 2 })

  test('the site’s header has its ground as soon as the page moves under it', async ({ page }) => {
    await open(page, { viewport: PHONE })
    const ground = () => page.locator('.site-header__row').evaluate((row) => getComputedStyle(row, '::before').backgroundColor)
    expect(await ground()).toBe('rgba(0, 0, 0, 0)')
    await page.evaluate(() => window.scrollTo(0, 8))
    await expect.poll(ground).not.toBe('rgba(0, 0, 0, 0)')
    await page.evaluate(() => window.scrollTo(0, 0))
    await expect.poll(ground).toBe('rgba(0, 0, 0, 0)')
  })

  for (const width of [390, 320]) {
    test(`at ${width} px a letter, a search and the missing companies stop under the heading`, async ({ page }) => {
      // Three searches and a ranking of five figures.
      test.slow()
      await page.route('**/api/tickers/index', (route) => route.fulfill({ json: { items: companyTickersFixture() } }))
      await open(page, { viewport: { width, height: 844 }, still: false })
      // Smooth scrolling learns the height of the list a moment after it is drawn.
      await page.waitForTimeout(400)
      const seen = async (part: Locator, what: string) => {
        await expect(part, what).toBeInViewport()
        await page.waitForTimeout(500)
        const gap = await part.evaluate((element) => element.getBoundingClientRect().top - document.querySelector('[data-list-heading]')!.getBoundingClientRect().bottom)
        expect(gap, `${what} is clear of the heading`).toBeGreaterThanOrEqual(0)
        expect(gap, `${what} is just under the heading`).toBeLessThan(80)
      }
      const find = async (symbol: string) => {
        // The site's header leaves on the way down.
        await page.evaluate(() => window.scrollTo(0, 0))
        await page.locator('.site-header__search-trigger').tap()
        await page.locator('.site-header').getByRole('combobox').filter({ visible: true }).fill(symbol)
        await page.getByRole('option').filter({ hasText: symbol }).first().tap()
        await expect(company(page, symbol)).toHaveAttribute('data-open', '')
        await seen(company(page, symbol).locator('[data-row]'), `${symbol} from the search`)
      }
      for (const letter of ['M', 'C']) {
        await page.getByRole('combobox', { name: 'Go to letter' }).selectOption(letter)
        await seen(page.locator(`[data-letter="${letter}"] [data-row]`), `the letter ${letter}`)
      }
      await find(ANSWER.companies[400]!.symbol)

      const five: Pick[] = [...THREE, ['Dividend yield', 'Higher', 2], ['Payout ratio', 'Lower', 1]]
      await page.evaluate(() => window.scrollTo(0, 0))
      await build(page, five)
      await page.getByRole('button', { name: /^Show \d+ companies$/ }).tap()
      const order = await symbols(page, Infinity)
      await find(order[200]!)
      await find(ANSWER.companies.find(({ symbol }) => !order.includes(symbol))!.symbol)
      await page.evaluate(() => window.scrollTo(0, 0))
      await page.getByRole('link', { name: /missing a figure/ }).tap()
      await seen(page.locator('#missing small'), 'the missing companies')
    })
  }

  test('the figures fold away, the heading stays, and every control answers to 44 px', async ({ page }) => {
    await open(page, { viewport: PHONE })
    for (const name of ['Net margin', 'P/E']) await figure(page, name).tap()
    await expect(page.getByText('Profit ÷ sales').filter({ visible: true })).toHaveCount(1)
    await direction(page, 'Net margin', 'Higher').tap()
    await expect(page.getByText('Your order updates as you choose.'), 'the other figure has no direction yet').toBeVisible()
    await direction(page, 'P/E', 'Lower').tap()
    await weight(page, 'Net margin').fill('5')
    await weight(page, 'P/E').fill('3')
    await weight(page, 'P/E').press('Enter')
    // A press 21 px from the middle, up or down, still lands on the control.
    const small = await page.evaluate(() => {
      const stage = document.querySelector('[data-companies-stage]')!
      const controls = [...stage.querySelectorAll<HTMLElement>('button, input, select, [role="radio"], summary')]
      return controls.flatMap((control) => {
        control.scrollIntoView({ block: 'center', behavior: 'instant' })
        const box = control.getBoundingClientRect()
        if (box.width === 0 || control.closest('[data-company]')) return []
        const middle = { x: box.left + box.width / 2, y: box.top + box.height / 2 }
        const missed = [-21, 21].some((off) => {
          const hit = document.elementFromPoint(middle.x, middle.y + off)
          return !hit || !(control.contains(hit) || hit.closest('label')?.contains(control))
        })
        return missed ? [control.getAttribute('aria-label') ?? control.textContent] : []
      })
    })
    expect(small).toEqual([])

    await page.getByRole('button', { name: '451 companies' }).tap()
    await expect(figure(page, 'Market cap')).toHaveCount(0)
    await expect(title(page)).toBeInViewport()
    await expect(page.getByText('Higher first')).toBeVisible()
    await page.evaluate(() => window.scrollTo(0, 2400))
    await expect(page.locator('[data-columns]').getByText('Net margin')).toBeInViewport()
    expect(await sideways(page)).toBe(0)
    await page.evaluate(() => window.scrollTo(0, 0))
    await button(page, 'Edit').tap()
    await expect(figure(page, 'Market cap')).toBeVisible()
  })
})

test('beside the site’s header, scrolled a little, Save and a plus answer to the press', async ({ page }) => {
  // Eight places on the page, and the header settles at each.
  test.slow()
  await open(page)
  await build(page, THREE)
  const scrollTo = async (top: number) => {
    await page.evaluate((to) => window.scrollTo(0, to), top)
    await expect.poll(() => page.evaluate(() => Math.round(window.scrollY))).toBe(top)
    // The header takes its plate, and folds it, in a third of a second.
    await page.waitForTimeout(400)
  }
  const pressAt = async (target: Locator) => {
    const box = (await target.boundingBox())!
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
  }
  let next: Direction = 'Higher'
  for (const width of [1440, 1280]) {
    await page.setViewportSize({ width, height: 1000 })
    for (const top of [36, 60, 80]) {
      await direction(page, 'P/E', next).click()
      next = next === 'Higher' ? 'Lower' : 'Higher'
      await scrollTo(top)
      await pressAt(page.getByRole('button', { name: /^(Save|Replace saved)$/ }))
      await expect(button(page, 'Saved'), `Save at ${width}, scrolled ${top}`).toBeVisible()
    }
    await scrollTo(90)
    await pressAt(figure(page, 'Dividend yield'))
    await expect(remove(page, 'Dividend yield'), `a plus at ${width}`).toBeVisible()
    await remove(page, 'Dividend yield').click()
  }
  await page.locator('.site-header').getByRole('combobox').click()
  await expect(page.locator('.site-header').getByRole('combobox'), 'the header still answers').toBeFocused()
  await page.locator('.site-header .site-nav__trigger').first().click()
  await expect(page.locator('.site-header .site-nav__trigger').first()).toHaveAttribute('aria-expanded', 'true')
})

test('a long name is read whole once the company is open', async ({ page }) => {
  const long = ANSWER.companies.reduce((one, other) => (other.name.length > one.name.length ? other : one))
  await open(page)
  for (const state of ['A to Z', 'in an order']) {
    if (state !== 'A to Z') await build(page, TWO)
    const row = company(page, long.symbol)
    if ((await row.getAttribute('data-open')) === null) await row.getByRole('button').first().click()
    for (const width of [1440, 1200, 820, 390, 320]) {
      await page.setViewportSize({ width, height: 900 })
      const name = row.getByRole('button', { name: long.name }).locator('span').first()
      await expect.poll(() => name.evaluate((words) => words.scrollWidth - words.clientWidth), `${state} at ${width}`).toBeLessThanOrEqual(0)
      expect(await sideways(page), `${state} at ${width}`).toBe(0)
    }
    await page.setViewportSize(DESK)
  }
})

test('a dividend of zero is said in words that stay in their column', async ({ page }) => {
  test.slow()
  await open(page)
  /** What the words and the numbers of the first rows have outside their column. */
  const outside = () => rows(page).evaluateAll((items) => items.slice(0, 8).flatMap((item) => [...item.querySelectorAll('[data-values] > span')].flatMap((cell) => {
    const { left, right } = cell.getBoundingClientRect()
    const words = document.createRange()
    words.selectNodeContents(cell.lastElementChild!.lastChild!)
    return [...words.getClientRects()].filter((line) => line.left < left - 1 || line.right > right + 1).map(() => cell.textContent)
  })))
  const check = async (figures: string) => {
    await expect(rows(page).first()).toContainText('No dividend in the last year')
    for (const width of [320, 390, 768, 1200, 1440]) {
      await page.setViewportSize({ width, height: 900 })
      await expect.poll(outside, `${figures} at ${width}`).toEqual([])
      expect(await sideways(page), `${figures} at ${width}`).toBe(0)
    }
    await page.setViewportSize(DESK)
  }
  await build(page, [['Dividend yield', 'Lower']])
  await check('one figure')
  await build(page, [['P/E', 'Lower', 1], ['Net margin', 'Higher', 1]])
  await weight(page, 'Dividend yield').fill('5')
  await weight(page, 'Dividend yield').press('Enter')
  await check('three figures')
  await build(page, [['Payout ratio', 'Lower', 1], ['Market cap', 'Higher', 1]])
  await check('five figures')
})

test('no width scrolls sideways, blank, ordered or with a company open', async ({ page }) => {
  // Eight widths, twice: 30 seconds on a slow runner.
  test.slow()
  await open(page)
  const widths = [320, 390, 700, 820, 1199, 1200, 1440, 1920]
  const check = async (state: string) => {
    for (const width of widths) {
      await page.setViewportSize({ width, height: 900 })
      await expect.poll(() => sideways(page), `${state} at ${width}`).toBe(0)
      await expect.poll(() => crowded(page), `${state} at ${width}`).toEqual([])
    }
    await page.setViewportSize(DESK)
  }
  await check('blank')
  await build(page, [...THREE, ['Dividend yield', 'Higher', 2], ['Payout ratio', 'Lower', 1]])
  await rows(page).nth(2).getByRole('button').first().click()
  await check('five figures and a company open')
})
