import { readFileSync } from 'node:fs'
import { expect, test, type BrowserContext, type Page } from './fixtures/test'
import { readyMessage } from '../components/assistant/frame/protocol'
import { ASSISTANT_COPY } from '../lib/assistant-copy'
import { WITHOUT_FIGURES } from '../lib/instruments/without-figures'
import { DESTINATIONS, placeOn } from '../lib/page-map'
import { destinationHref } from '../lib/destinations'
import { searchHref } from '../lib/search/href'
import { normalizeTickerIndexPayload } from '../lib/ticker-search'
import { openFeatures } from './fixtures/features'
import { FRAME } from './fixtures/frame'
import { KEY, connectAI, openRouter, type Turn } from './fixtures/openrouter'
import { quiet } from './fixtures/quiet'
import { signIn, signInAs } from './fixtures/signed-in'

/*
 * The assistant of a company page as a reader uses it. A reader to whom it is closed gets a page
 * that carries nothing of it; the rest runs with it open to the account.
 */
/** The tools the frame has, and an answer of the backend about prices. */
const OFFERED = JSON.parse(readFileSync('components/assistant/frame/tools.json', 'utf8')) as { name: string; description: string; inputSchema: object }[]
const PRICES = JSON.parse(readFileSync('tests/fixtures/ai-tools/company_prices.json', 'utf8'))
const LAB_TOOLS = ['prepare_lab_test', 'lab_vocabulary']
const STUB = `http://127.0.0.1:${process.env.E2E_BACKEND_STUB_PORT || 3101}`

const NAME = 'Go to a section or ask'

const panel = (page: Page) => page.locator('[data-assistant-panel]')
const bar = (page: Page) => page.locator('[data-assistant-bar]')
const launch = (page: Page) => page.getByRole('button', { name: NAME, exact: true })
const field = (page: Page) => page.getByRole('combobox', { name: NAME })
const place = (page: Page) => panel(page).locator('[data-assistant-place]')
const frameOf = (page: Page) => page.frameLocator('[data-assistant-panel] iframe')

/** Holds a tab's content back until it is let go. */
async function holdTab(page: Page, tab: string) {
  let release = () => {}
  const held = new Promise<void>((resolve) => { release = resolve })
  await page.route((url) => url.pathname === `/stocks/QAS/${tab}`, async (route) => { await held; return route.continue().catch(() => {}) })
  return () => release()
}

/** Keeps the company's content on its way, whatever page is opened, until it is let go. */
async function holdContent(page: Page) {
  await page.evaluate(() => {
    const mark = document.createElement('i')
    mark.dataset.tickerResearchLoading = 'held'
    document.querySelector('[data-arrival-part="content"]')!.append(mark)
  })
  return () => page.evaluate(() => document.querySelector('[data-ticker-research-loading="held"]')!.remove())
}
/** The place asked for is on its way: goes past the ten seconds the page waits for it. The clock is installed before the page opens. */
async function pastTheWait(page: Page, name: string) {
  await expect(place(page)).toContainText(name)
  await page.clock.fastForward(10_000)
}
const scrollOnPage = async (page: Page, by: number) => { await page.mouse.move(400, 400); await page.mouse.wheel(0, by) }

/** A phone's keyboard, as the page sees one: it covers the foot of the visual viewport. */
async function keyboard(page: Page, height: number) {
  await page.evaluate((covered) => {
    const view = window.visualViewport!
    Object.defineProperty(view, 'height', { configurable: true, get: () => window.innerHeight - covered })
    view.dispatchEvent(new Event('resize'))
  }, height)
}

/** The marked option, the field and nothing of either under the keyboard or outside the panel. */
async function choiceIsInView(page: Page, covered: number) {
  await expect.poll(() => page.evaluate((keys) => {
    const last = window.innerHeight - keys
    const field = document.querySelector('[data-assistant-panel] input')!.getBoundingClientRect()
    const list = document.querySelector('[data-assistant-panel] [role=listbox]')!.getBoundingClientRect()
    const option = document.querySelector('[role=option][aria-selected=true]')!.getBoundingClientRect()
    const onTop = document.elementFromPoint(option.left + option.width / 2, option.top + option.height / 2)
    return {
      field: field.top >= 0 && field.bottom <= last,
      option: option.top >= list.top - 1 && option.bottom <= list.bottom + 1 && Boolean(onTop?.closest('[role=option][aria-selected=true]')),
      listOnField: field.top - list.bottom >= 0 && field.top - list.bottom <= 28,
    }
  }, covered)).toEqual({ field: true, option: true, listOnField: true })
}

async function openPanel(page: Page, path = '/stocks/QAS') {
  await page.goto(path)
  await quiet(page)
  await launch(page).click()
  await expect(field(page)).toBeFocused()
}

for (const path of ['/stocks/QAS', '/calendar']) test(`closed, ${path} carries nothing of the assistant`, async ({ page }) => {
  const scripts: Promise<string>[] = []
  page.on('response', (response) => { if (/\.(js|css)(\?|$)/.test(response.url())) scripts.push(response.text().catch(() => '')) })
  const response = await page.goto(path)
  await quiet(page)
  const sent = [await response!.text(), ...(await Promise.all(scripts))].join('\n')
  expect(sent.length).toBeGreaterThan(100_000)
  for (const mark of ['data-assistant-panel', 'assistant-frame', FRAME, 'assistant-parts', 'Questions need your own AI']) expect(sent).not.toContain(mark)
  await expect(page.locator('[data-assistant]')).toHaveCount(0)
  await expect(page.getByRole('link', { name: 'AI Research' })).toHaveCount(path === '/calendar' ? 0 : 1)
})

test.describe('finding a part', () => {
  test.beforeEach(({ context, baseURL }) => openFeatures(context, baseURL))

  test('a fund found in the search keeps the panel, with the places of a fund, and Back brings those of the company', async ({ page }) => {
    await openPanel(page)
    await page.keyboard.press('ControlOrMeta+k')
    await page.keyboard.type('qaflc')
    await expect(page.locator('.site-header').getByRole('option').first()).toContainText('QAFLC')
    await page.keyboard.press('Enter')
    await expect(page).toHaveURL(/\/funds\/QAFLC$/)
    await expect(page.locator('[data-instrument-page="fund"]')).toBeVisible()
    const go = panel(page).getByRole('list', { name: 'Go to' }).getByRole('button')
    await expect(go).toHaveText(['Price', 'Technicals', 'Holdings', 'Exposure', 'Distributions'])
    await page.goBack()
    await expect(page.locator('[data-ticker-chrome="ready"]')).toBeVisible()
    await expect(go.first()).toHaveText('Revenue')
  })

  test('the page of the companies has its whole width and nothing of the panel, and Back to the company brings the star again', async ({ page, context }) => {
    await signIn(context)
    const shape = () => page.evaluate(() => ({
      page: document.body.clientWidth,
      parts: ['[data-companies-stage]', '[data-list]', '[data-list] ol > li'].map((part) => {
        const { left, width } = document.querySelector(part)!.getBoundingClientRect()
        return [part, left, width]
      }),
    }))
    const heading = page.locator('[data-list-heading] h2')
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto('/companies')
    await expect(heading).toHaveText(/ companies, A to Z$/)
    const own = await shape()
    expect(own.page).toBe(1440)
    await expect(page.locator('[data-assistant]')).toHaveCount(0)

    await openPanel(page)
    await expect.poll(() => page.evaluate(() => document.body.clientWidth)).toBeLessThan(1440)
    await page.locator('.site-header').getByRole('button', { name: 'Today' }).click()
    await page.locator('#site-header-menu').getByRole('link', { name: 'Companies', exact: true }).click()
    await expect(page).toHaveURL('/companies')
    await expect(heading).toHaveText(/ companies, A to Z$/)
    await expect(panel(page)).toBeHidden()
    await expect(launch(page)).toBeHidden()
    await expect(page.locator('html')).not.toHaveAttribute('data-page-room')
    expect(await shape()).toEqual(own)

    await page.goBack()
    await expect(page.locator('[data-ticker-chrome="ready"]')).toBeVisible()
    await expect(launch(page)).toBeVisible()
    await expect(panel(page)).toBeHidden()
  })

  test('the places to go to never name another page', async ({ page }) => {
    await openPanel(page)
    for (const text of ['QAFLC', 'Qa Large Companies ETF', 'Portugal']) {
      await field(page).fill(text)
      await expect(field(page)).toHaveValue(text)
      await expect(panel(page).getByRole('option').filter({ hasText: /QAFLC|Large Companies|Portugal|Example/ })).toHaveCount(0)
    }
  })

  // The headings with other words than the list of places, and the places that have nothing to show of these two.
  const HEADINGS: Record<string, string> = {
    'equity overview.price': 'Quick Read', 'equity rankings.standings': 'Where QAS stands', 'equity relationships.related-companies': 'Related companies',
    'equity methodology.relationships': 'Relationships',
    'fund overview.price': 'Growth', 'fund fundamentals.portfolio': 'About the fund', 'fund financials.fund-financials': 'About the fund', 'fund valuation.multiples': 'Price to earnings',
    'fund fundamentals.exposure': 'Exposure per $100', 'fund business.exposure': 'Exposure per $100', 'fund events.timeline': 'Payout dates', 'fund relationships.related-companies': 'Related companies', 'fund business.what-it-holds': 'All holdings', 'fund business.distributions-risk': 'Risk',
  }
  const BEING_ADDED = 'not on Vesconte yet'
  const NOT_HERE = 'not on this page'
  const NOTHING: Record<string, string> = {
    'equity relationships.related-companies': BEING_ADDED,
    // The made-up answers have none of these of this fund: a block that it does not have is not on its page.
    'fund valuation.multiples': NOT_HERE, 'fund events.timeline': NOT_HERE, 'fund events.documents': NOT_HERE,
    'fund relationships.related-companies': BEING_ADDED,
  }
  for (const figures of ['open', 'closed']) for (const [kind, ticker] of [['equity', 'QAS'], ['fund', 'QAFLC']] as const) {
    test(`with the companies’ figures ${figures}, every place of ${kind === 'fund' ? 'a fund' : 'a company'} is on its tab, by its name`, async ({ page, context, baseURL }) => {
      test.setTimeout(240_000)
      await page.emulateMedia({ reducedMotion: 'reduce' })
      await context.addCookies([{ name: 'model_lab_preview', value: encodeURIComponent(`access=${figures};qa=open`), url: baseURL! }])
      await openPanel(page, `${kind === 'fund' ? '/funds' : '/stocks'}/${ticker}`)
      await expect(page.locator('[data-company-figures]')).toHaveCount(figures === 'open' && kind === 'equity' ? 1 : 0)
      await expect(page.locator('[data-overview-grade]')).toHaveCount(figures === 'closed' && kind === 'equity' ? 1 : 0)
      for (const destination of DESTINATIONS.filter(({ kinds }) => (kinds as readonly string[]).includes(kind))) {
        const { id, label } = destination, { chapter } = placeOn(destination, kind), [path] = destinationHref(ticker, destination, kind).split('#'), nothing = NOTHING[`${kind} ${id}`]
        await field(page).fill(label)
        await page.getByRole('option').filter({ hasText: label }).first().click()
        await expect(place(page), id).toContainText(nothing ? `${label}: ${nothing}` : `Showing ${label}`, { timeout: 30_000 })
        await expect(page, id).toHaveURL((url) => url.pathname === path)
        if (nothing === NOT_HERE) continue
        // The first block of a tab has its title inside its panel.
        await expect(page.locator(`#${chapter}-label`).or(page.locator(`div#${chapter} h2`)).first(), id).toHaveText(HEADINGS[`${kind} ${id}`] ?? label)
        await expect(page.locator(`#${chapter}`), id).toBeInViewport()
      }
    })
  }

  test('a name and Enter go there, the heading takes the focus and Back returns', async ({ page }) => {
    await openPanel(page)
    await page.evaluate(() => window.scrollTo(0, 300))
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(300)
    await field(page).fill('margin')
    await expect(page.getByRole('option').first()).toHaveAttribute('aria-selected', 'true')
    await expect(page.getByRole('option').first()).toContainText('Operating margin')
    await field(page).press('Enter')
    await expect(page).toHaveURL(/\/stocks\/QAS\/fundamentals#operating-margin$/)
    await expect(page.locator('#operating-margin-label')).toBeFocused()
    await expect(page.locator('#operating-margin-label')).toBeInViewport()
    // The mark says where it is: the heading has no ring as well, until the reader comes back to it.
    await expect(page.locator('[data-place-mark]')).toHaveCount(1)
    await expect(page.locator('#operating-margin-label')).toHaveCSS('outline-style', 'none')
    await expect(place(page)).toHaveText(/^Showing Operating margin/)
    await panel(page).getByRole('button', { name: 'Back', exact: true }).click()
    await expect(page).toHaveURL(/\/stocks\/QAS$/)
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(300)
    await expect(field(page)).toBeFocused()
    await expect(place(page)).toHaveCount(0)
    await expect(page.getByRole('status').filter({ hasText: 'Back where you were' })).toHaveCount(1)
  })

  test('the mark goes with what explains it when the window grows', async ({ page }) => {
    await page.setViewportSize({ width: 844, height: 900 })
    await openPanel(page, '/stocks/QAS/fundamentals')
    await field(page).fill('dividends')
    await field(page).press('Enter')
    await expect(bar(page)).toBeVisible()
    await expect(page.locator('[data-place-mark]')).toHaveCount(1)
    await page.setViewportSize({ width: 1300, height: 900 })
    await expect(launch(page)).toBeVisible()
    await expect(page.locator('[data-place-mark]')).toHaveCount(0)
  })

  test('the keyboard alone moves through the list; Esc clears, then closes', async ({ page }) => {
    await page.goto('/stocks/QAS')
    await quiet(page)
    await launch(page).focus()
    await page.keyboard.press('Enter')
    await expect(field(page)).toBeFocused()
    await page.keyboard.type('price')
    await page.keyboard.press('ArrowDown')
    await expect(page.getByRole('option').nth(1)).toHaveAttribute('aria-selected', 'true')
    await expect(field(page)).toHaveAttribute('aria-activedescendant', (await page.getByRole('option').nth(1).getAttribute('id'))!)
    await page.keyboard.press('Escape')
    await expect(field(page)).toHaveValue('')
    await page.keyboard.press('Escape')
    await expect(panel(page)).toBeHidden()
    await expect(launch(page)).toBeFocused()
  })

  test('on a phone a jump leaves a bar of at most 64 px, with the place, Back and open', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await openPanel(page)
    await field(page).fill('multiples')
    await page.getByRole('option').first().click()
    await expect(page).toHaveURL(/\/valuation#multiples$/)
    await expect(bar(page)).toBeVisible()
    await expect(panel(page)).toBeHidden()
    expect((await bar(page).boundingBox())!.height).toBeLessThanOrEqual(64)
    await expect(page.locator('#multiples-label')).toBeFocused()
    await bar(page).getByRole('button', { name: /Multiples over time/ }).click()
    await expect(field(page)).toBeFocused()
    await expect(bar(page)).toBeHidden()
    await panel(page).getByRole('button', { name: 'Back', exact: true }).click()
    await expect(page).toHaveURL(/\/stocks\/QAS$/)
  })

  test('a slow page is named from the press, and Back is there once it came', async ({ page }) => {
    const release = await holdTab(page, 'fundamentals')
    await openPanel(page)
    await field(page).fill('margin')
    await field(page).press('Enter')
    await expect(place(page)).toHaveText('Opening Operating margin')
    await page.mouse.move(400, 400)
    await page.mouse.wheel(0, 200)
    await page.waitForTimeout(300)
    await expect(page).toHaveURL(/\/stocks\/QAS$/)
    release()
    await expect(page).toHaveURL(/\/fundamentals#operating-margin$/)
    await expect(place(page)).toHaveText(/^Showing Operating margin/)
    await place(page).getByRole('button', { name: 'Back', exact: true }).click()
    await expect(page).toHaveURL(/\/stocks\/QAS$/)
  })

  test('a page that never comes gives the words back and says so', async ({ page }) => {
    await page.clock.install()
    await holdTab(page, 'fundamentals')
    await openPanel(page)
    await field(page).fill('margin')
    await field(page).press('Enter')
    await expect(field(page)).toHaveValue('')
    await pastTheWait(page, 'Operating margin')
    await expect(panel(page).getByRole('alert').filter({ hasText: 'Operating margin did not open.' })).toBeVisible()
    await expect(field(page)).toHaveValue('margin')
    await expect(place(page)).toHaveCount(0)
  })

  for (const moved of [false, true]) test(`a page that comes late takes its message and the words back${moved ? ', and stays at its top once the reader scrolled' : ''}`, async ({ page }) => {
    await page.clock.install()
    const release = await holdTab(page, 'fundamentals')
    await openPanel(page)
    await field(page).fill('margin')
    await field(page).press('Enter')
    await pastTheWait(page, 'Operating margin')
    const message = panel(page).getByRole('alert').filter({ hasText: 'did not open' })
    await expect(message).toBeVisible()
    await expect(field(page)).toHaveValue('margin')
    if (moved) {
      await scrollOnPage(page, 200)
      await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(200)
    }
    release()
    await expect(page).toHaveURL(/\/fundamentals#operating-margin$/)
    await expect(message).toHaveCount(0)
    await expect(field(page)).toHaveValue('')
    await expect(place(page)).toContainText('Showing Operating margin')
    if (moved) {
      await expect(page.locator('#operating-margin-label')).toBeAttached()
      await page.waitForTimeout(1000)
      expect(await page.evaluate(() => window.scrollY)).toBe(0)
    } else await expect(page.locator('#operating-margin-label')).toBeFocused()
  })

  for (const [from, moved] of [['/stocks/QAS', false], ['/stocks/QAS', true], ['/stocks/QAS/fundamentals', false], ['/stocks/QAS/fundamentals', true]] as const) {
    test(`a section that comes late corrects what was said, from ${from}${moved ? ' after a scroll' : ''}`, async ({ page }) => {
      await page.clock.install()
      await openPanel(page, from)
      const release = await holdContent(page)
      await field(page).fill('dividends')
      await field(page).press('Enter')
      await expect(page).toHaveURL(/\/stocks\/QAS\/fundamentals/)
      await pastTheWait(page, 'Dividends')
      const said = panel(page).getByText(/not loaded|Dividends did not open/)
      await expect(said).toBeVisible()
      const top = () => page.evaluate(() => window.scrollY)
      if (moved) {
        await scrollOnPage(page, 100)
        await expect.poll(top).toBe(100)
      }
      await release()
      await expect(said).toHaveCount(0)
      await expect(field(page)).toHaveValue('')
      if (moved) {
        await page.waitForTimeout(500)
        expect(await top()).toBe(100)
      } else {
        await expect(page.locator('#dividends-label')).toBeFocused()
        await expect(page.locator('#dividends-label')).toBeInViewport()
        await expect(page).toHaveURL(/\/fundamentals#dividends$/)
        await expect(place(page)).toContainText('Showing Dividends')
      }
    })
  }

  test('words written after a place was late stay', async ({ page }) => {
    await page.clock.install()
    await openPanel(page, '/stocks/QAS/fundamentals')
    const release = await holdContent(page)
    await field(page).fill('dividends')
    await field(page).press('Enter')
    await pastTheWait(page, 'Dividends')
    await expect(panel(page).getByRole('alert').filter({ hasText: 'did not open' })).toBeVisible()
    await page.keyboard.type(' and cash')
    await release()
    await expect(page).toHaveURL(/#dividends$/)
    await expect(field(page)).toHaveValue('dividends and cash')
    await expect(field(page)).toBeFocused()
  })

  test('before the kind of the page is known, every section is found', async ({ page }) => {
    await openPanel(page, '/stocks/QALIMIT')
    await field(page).fill('operating margin')
    await expect(page.getByRole('option', { selected: true })).toContainText('Operating margin')
    await field(page).press('Enter')
    await expect(page).toHaveURL(/\/stocks\/QALIMIT\/fundamentals#operating-margin$/)
  })

  test('a section the open page does not have says so', async ({ page }) => {
    await openPanel(page, '/stocks/QAS/fundamentals')
    await page.evaluate(() => { document.getElementById('dividends')!.id = 'elsewhere' })
    await field(page).fill('dividends')
    await field(page).press('Enter')
    await expect(place(page)).toHaveText('Dividends: not on this page')
    await expect(panel(page).getByRole('alert').filter({ hasText: 'did not open' })).toHaveCount(0)
    await expect(field(page)).toHaveValue('')
  })

  test('in forced colours the marked option and the send button can be seen', async ({ page }) => {
    await page.emulateMedia({ forcedColors: 'active' })
    await openPanel(page)
    expect(await field(page).evaluate((node) => getComputedStyle(node.parentElement!).outlineStyle)).toBe('solid')
    await field(page).fill('price')
    const look = (selector: string) => panel(page).locator(selector).first().evaluate((node) => {
      const { outlineStyle, borderTopWidth } = getComputedStyle(node)
      return [outlineStyle, borderTopWidth]
    })
    expect(await look('[role=option][aria-selected=true]')).toEqual(['solid', '0px'])
    expect(await look('[role=option][aria-selected=false]')).toEqual(['none', '0px'])
    expect((await look('button[aria-label="Go to"]'))[1]).toBe('1px')
  })

  test('the browser’s Back leaves the place', async ({ page }) => {
    await openPanel(page, '/stocks/QAS/fundamentals')
    for (const name of ['operating margin', 'revenue']) {
      await field(page).fill(name)
      await field(page).press('Enter')
      await expect(place(page)).toContainText(new RegExp(name, 'i'))
      await expect(place(page).getByRole('button', { name: 'Back', exact: true })).toBeVisible()
    }
    await expect(page).toHaveURL(/#revenue$/)
    const top = () => page.evaluate(() => Math.round(window.scrollY))
    const revenue = await top()
    await page.goBack()
    await expect(page).toHaveURL(/#operating-margin$/)
    await expect(place(page)).toHaveCount(0)
    await expect(page.locator('#operating-margin-label')).toBeInViewport()
    expect(await top()).toBeGreaterThan(revenue + 200)
    await page.goBack()
    await expect(page).toHaveURL(/fundamentals$/)
    await expect.poll(top).toBe(0)
  })

  test('a second jump into a tab already opened at another place arrives, with its address, its focus and Back', async ({ page }) => {
    await openPanel(page)
    const back = place(page).getByRole('button', { name: 'Back', exact: true })
    for (const [name, chapter] of [['margins', 'operating-margin'], ['cash and debt', 'cash-and-debt'], ['revenue', 'revenue']]) {
      await field(page).fill(name)
      await field(page).press('Enter')
      await expect(page).toHaveURL(new RegExp(`/stocks/QAS/fundamentals#${chapter}$`))
      await expect(page.locator(`#${chapter}-label`)).toBeFocused()
      await expect(page.locator(`#${chapter}-label`)).toBeInViewport()
      expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(0)
      // The panel's Back once, the browser's the next time.
      if (name === 'margins') await back.click()
      else await page.goBack()
      await expect(page).toHaveURL(/\/stocks\/QAS$/)
    }
  })

  test('with little height left, the list and the field stay in view', async ({ page }) => {
    for (const [width, height, covered] of [[390, 844, 336], [320, 568, 253], [844, 390, 200], [320, 256, 0]]) {
      await page.setViewportSize({ width, height })
      await openPanel(page)
      await keyboard(page, covered)
      await field(page).fill('price')
      const options = await page.getByRole('option').count()
      expect(options).toBeGreaterThan(2)
      for (let step = 0; step < options; step += 1) {
        await choiceIsInView(page, covered)
        await field(page).press('ArrowDown')
      }
      await field(page).fill('')
      await expect(panel(page).getByRole('button', { name: 'Close' })).toBeInViewport()
      // The sheet takes all of what is left.
      if (height - covered < 420) await expect.poll(async () => (await panel(page).boundingBox())!.y).toBe(0)
    }
  })

  test('on a wide window the page makes room for the panel, and takes it back', async ({ page }) => {
    const room = page.locator('html[data-page-room]')
    await page.setViewportSize({ width: 1440, height: 900 })
    await openPanel(page)
    await expect(room).toHaveCount(1)
    await expect.poll(() => panel(page).boundingBox()).toEqual({ x: 1050, y: 0, width: 390, height: 900 })
    await expect.poll(async () => { const main = (await page.locator('main').first().boundingBox())!; return main.x + main.width }).toBeLessThanOrEqual(1050)
    await expect(page.locator('[data-assistant-scrim]')).toBeHidden()

    // Narrower, the same panel is a sheet and the page has its width back.
    await page.setViewportSize({ width: 1100, height: 900 })
    await expect(room).toHaveCount(0)
    await expect(panel(page)).toBeVisible()
    await page.setViewportSize({ width: 1440, height: 900 })
    await expect(room).toHaveCount(1)

    await panel(page).getByRole('button', { name: 'Close' }).click()
    await expect(room).toHaveCount(0)
    await expect(panel(page)).toBeHidden()
    await expect(launch(page)).toBeFocused()

    await launch(page).click()
    await expect(room).toHaveCount(1)
    await page.evaluate(() => (window as unknown as { next: { router: { push: (href: string) => void } } }).next.router.push('/calendar'))
    await expect(page).toHaveURL(/\/calendar$/)
    await expect(room).toHaveCount(0)
  })

  test('the last year of a chart stands clear of the one before when the page makes room', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto('/stocks/QAS/fundamentals')
    const year = (text: RegExp) => page.locator('#revenue').getByText(text).filter({ visible: true }).first()
    await expect(year(/^2026/)).toHaveText('2026 so far', { useInnerText: true })
    await openPanel(page, '/stocks/QAS/fundamentals')
    for (const width of [1440, 1280, 1240, 1200]) {
      await page.setViewportSize({ width, height: 900 })
      await expect.poll(async () => {
        const [before, last] = [(await year(/^2025$/).boundingBox())!, (await year(/^2026/).boundingBox())!]
        return last.x - before.x - before.width
      }, { message: `${width}` }).toBeGreaterThanOrEqual(12)
    }
  })

  test('an amount stays in one line with its sign when the page makes room', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await openPanel(page, '/stocks/QAS/fundamentals')
    const lines = await page.locator('[data-cash-parts] dd').evaluateAll((values) => values.map((value) => {
      const range = document.createRange()
      range.selectNodeContents(value)
      return new Set([...range.getClientRects()].map(({ top }) => Math.round(top))).size
    }))
    expect(lines.length).toBeGreaterThan(3)
    expect(Math.max(...lines)).toBe(1)
  })

  test('Escape closes a header menu first, and the header stays', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await openPanel(page, '/stocks/QAS/fundamentals')
    const headerTop = () => page.locator('.site-header').evaluate((header) => Math.round(header.getBoundingClientRect().top))
    const open = page.locator('html.has-header-menu')
    await page.getByRole('button', { name: 'Today' }).click()
    await expect(open).toHaveCount(1)
    await page.keyboard.press('Escape')
    await expect(open).toHaveCount(0)
    await expect(panel(page)).toBeVisible()
    await page.waitForTimeout(600)
    expect(await headerTop()).toBe(0)

    // The page takes its room back under an open menu.
    await page.getByRole('button', { name: 'Today' }).click()
    await expect(open).toHaveCount(1)
    await page.waitForTimeout(600)
    await panel(page).getByRole('button', { name: 'Close' }).click()
    await expect(panel(page)).toBeHidden()
    await page.waitForTimeout(1000)
    expect(await headerTop()).toBe(0)
  })

  test('pressing the star or Close moves the page and the panel together', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto('/stocks/QAS/fundamentals')
    await quiet(page)
    const moving = () => page.evaluate(() => {
      const names = document.getAnimations().map(({ effect }) => (effect as KeyframeEffect | null)?.pseudoElement ?? '')
      return { panel: names.some((name) => name.includes('(page-room-column)')), page: names.filter((name) => /-group\(page-room-\d/.test(name)).length > 4,
        // What stands at the end of a line moves on its own, not in one picture with the line.
        ends: ['Statement periods', 'Listings and currency'].map((name) => document.querySelector(`[aria-label^="${name}"]`)?.closest('[style*=view-transition-name]')?.clientWidth ?? 0).every((width) => width > 0 && width < 300) }
    })
    for (const press of [launch(page), panel(page).getByRole('button', { name: 'Close' })]) {
      await press.click({ noWaitAfter: true })
      await expect.poll(moving, { intervals: [20] }).toEqual({ panel: true, page: true, ends: true })
      await expect.poll(moving).toEqual({ panel: false, page: false, ends: false })
    }
    await expect(panel(page)).toBeHidden()
    await expect(launch(page)).toBeFocused()
  })

  test('a fund is offered its filings only when it has some', async ({ page }) => {
    const offered = panel(page).getByRole('button', { name: 'Filings', exact: true })
    await openPanel(page, '/funds/QAFILED')
    await expect(offered).toBeVisible()
    await offered.click()
    await expect(page).toHaveURL(/\/funds\/QAFILED#documents$/)
    await expect(place(page)).toContainText('Showing Filings and documents', { timeout: 30_000 })
    await openPanel(page, '/funds/QAFNL')
    const technicals = panel(page).getByRole('button', { name: 'Technicals', exact: true })
    await expect(technicals).toBeVisible()
    await expect(offered).toHaveCount(0)
    await field(page).fill('exposure')
    await page.keyboard.press('Enter')
    await expect(page).toHaveURL(/\/funds\/QAFNL\/exposure#exposure$/)
  })

  test('the start offers places, which go there and give way to others, and questions', async ({ page }) => {
    await openPanel(page, '/stocks/QAS/fundamentals')
    const go = panel(page).getByRole('list', { name: 'Go to' })
    await expect(go.getByRole('button')).toHaveText(['Margins', 'Debt', 'Dividends', 'Valuation', 'Filings'])
    await go.getByRole('button', { name: 'Debt' }).click()
    await expect(page).toHaveURL(/\/fundamentals#cash-and-debt$/)
    await expect(place(page)).toContainText('Showing Cash and debt')
    await expect(go.getByRole('button')).toHaveText(['Margins', 'Dividends', 'Valuation', 'Filings', 'Buybacks'])
  })

  test('signed out, a question leads to one step, and is back in the field after it', async ({ page }) => {
    await openPanel(page, '/stocks/QAS/fundamentals')
    const ask = panel(page).getByRole('button', { name: 'Is growth slowing down?' })
    await ask.click()
    const step = panel(page).locator('[data-assistant-sign-in]')
    await expect(step.getByRole('heading', { name: 'Sign in to ask' })).toBeVisible()
    await expect(field(page)).toBeHidden()
    await expect(step.getByRole('link', { name: 'Sign in' })).toBeFocused()
    await panel(page).getByRole('button', { name: 'Back to the panel' }).click()
    await expect(field(page)).toHaveValue('Is growth slowing down?')
    await expect(field(page)).toBeFocused()
    await field(page).fill('')
    await ask.click()
    const back = new URL((await step.getByRole('link', { name: 'Sign in' }).getAttribute('href'))!, 'http://localhost').searchParams.get('redirect_url')!
    await page.route('**/sign-in**', (route) => route.fulfill({ body: 'signed in here', contentType: 'text/html' }))
    await step.getByRole('link', { name: 'Sign in' }).click()
    await expect(page).toHaveURL(/sign-in/)
    // The question is in this tab alone, not in the address.
    expect(page.url()).not.toContain('growth')
    await page.goto(back)
    await expect(panel(page)).toBeVisible()
    await expect(field(page)).toHaveValue('Is growth slowing down?')
    await page.goto(back)
    await expect(panel(page)).toBeVisible()
    await expect(field(page)).toHaveValue('')
  })

  test('signed out, a question of the reader’s own leads to the same step, and is back in the field after it', async ({ page }) => {
    await openPanel(page)
    const own = 'Did it do well last year?'
    await field(page).fill(own)
    await expect(panel(page).getByText('No section has that name.')).toHaveCount(0)
    await expect(page.getByRole('option', { selected: true })).toContainText('Ask your AI')
    await field(page).press('Enter')
    const step = panel(page).locator('[data-assistant-sign-in]')
    await expect(step.getByRole('heading', { name: 'Sign in to ask' })).toBeVisible()
    await panel(page).getByRole('button', { name: 'Back to the panel' }).click()
    await expect(field(page)).toHaveValue(own)
    await page.route('**/sign-in**', (route) => route.fulfill({ body: 'signed in here', contentType: 'text/html' }))
    // The link under the field keeps what is written too, sent or not.
    for (const text of [own, 'And its cash now?']) {
      await field(page).fill(text)
      const link = panel(page).getByRole('link', { name: 'Sign in' })
      const back = new URL((await link.getAttribute('href'))!, 'http://localhost').searchParams.get('redirect_url')!
      await link.click()
      await expect(page).toHaveURL(/sign-in/)
      await page.goto(back)
      await expect(field(page)).toHaveValue(text)
    }
  })

  test('opening and closing leave the header as it was, and the next scroll starts from the place kept', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto('/stocks/QAS/fundamentals')
    await quiet(page)
    await scrollOnPage(page, 2600)
    await page.waitForTimeout(800)
    await scrollOnPage(page, -300)
    await page.waitForTimeout(800)
    const header = () => page.locator('.site-header').evaluate((node) => Math.round(node.getBoundingClientRect().top))
    expect(await header()).toBe(0)
    for (const press of [() => launch(page).click(), () => panel(page).getByRole('button', { name: 'Close' }).click()]) {
      await press()
      await page.waitForTimeout(1200)
      expect(await header()).toBe(0)
      const kept = await page.evaluate(() => window.scrollY)
      await scrollOnPage(page, -40)
      await page.waitForTimeout(700)
      expect(Math.abs(await page.evaluate(() => window.scrollY) - kept)).toBeLessThan(80)
    }
  })

  test('a long company name gives way to its ticker in a narrow field', async ({ page }) => {
    await page.setViewportSize({ width: 900, height: 900 })
    await openPanel(page, '/stocks/QAM')
    await expect(field(page)).toHaveAttribute('placeholder', /^Ask about Quality Assurance Micro/)
    await page.setViewportSize({ width: 320, height: 640 })
    await expect(field(page)).toHaveAttribute('placeholder', 'Ask about QAM')
  })

  test('a sheet that has the page keeps the focus; one beside the page never covers it', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto('/stocks/QAS/fundamentals')
    // The header keeps its own closed menus out of reach.
    const quiet = page.locator('[inert]:not([data-assistant] *)')
    await expect(page.getByRole('button', { name: NAME })).toBeVisible()
    const before = await quiet.count()
    await openPanel(page, '/stocks/QAS/fundamentals')
    const sheet = page.getByRole('dialog', { name: NAME })
    await expect(sheet).toBeVisible()
    const within = () => page.evaluate(() => document.activeElement === document.body || Boolean(document.activeElement?.closest('[data-assistant]')))
    for (let press = 0; press < 14; press += 1) {
      await page.keyboard.press('Tab')
      expect(await within()).toBe(true)
    }
    await field(page).fill('dividends')
    await field(page).press('Enter')
    await expect(bar(page)).toBeVisible()
    await expect(quiet).toHaveCount(before)
    await bar(page).getByRole('button').first().click()
    await expect(panel(page)).toBeVisible()
    await expect(sheet).toHaveCount(0)
    await page.locator('#dividends-label').evaluate((heading) => heading.focus({ preventScroll: true }))
    for (let press = 0; press < 12; press += 1) {
      await page.keyboard.press('Tab')
      await page.waitForTimeout(100)
      const hidden = await page.evaluate(() => {
        const focused = document.activeElement!
        if (focused.closest('[data-assistant]') || focused === document.body) return false
        return focused.getBoundingClientRect().bottom > document.querySelector('[data-assistant-panel]')!.getBoundingClientRect().top
      })
      expect(hidden).toBe(false)
    }
  })

  test('a sheet closes when it is pulled far down or its shade is pressed, and goes back after a short pull', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await openPanel(page)
    const settled = async () => { await expect.poll(async () => Math.round((await panel(page).boundingBox())!.y)).toBe(287); return 287 }
    const pull = async (by: number) => {
      const top = await settled()
      await page.mouse.move(195, top + 10)
      await page.mouse.down()
      await page.mouse.move(195, top + 10 + by, { steps: 4 })
      expect(Math.round((await panel(page).boundingBox())!.y)).toBe(top + by)
      // Held still, so that only the distance counts.
      await page.waitForTimeout(200)
      await page.mouse.up()
    }
    await pull(60)
    await settled()
    // A finger that starts on a button presses that button, and pulls nothing.
    const close = (await panel(page).getByRole('button', { name: 'Close' }).boundingBox())!
    await page.mouse.move(close.x + 20, close.y + 20)
    await page.mouse.down()
    await page.mouse.move(close.x - 60, close.y + 260, { steps: 4 })
    await settled()
    await page.mouse.up()
    await settled()
    await pull(250)
    await expect(panel(page)).toBeHidden()
    await launch(page).click()
    await settled()
    await page.mouse.click(195, 150)
    await expect(panel(page)).toBeHidden()
    await expect(launch(page)).toBeFocused()
  })

  test('the place on view is marked while the panel is open', async ({ page }) => {
    await openPanel(page, '/stocks/QAS/fundamentals')
    const mark = page.locator('[data-place-mark]')
    await field(page).fill('dividends')
    await field(page).press('Enter')
    await expect(place(page)).toContainText('Showing Dividends')
    await expect(mark).toHaveCount(1)
    await panel(page).getByRole('button', { name: 'Close' }).click()
    await expect(mark).toHaveCount(0)
  })

  test('a long tab name leaves the close button in reach on a small phone', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 568 })
    await openPanel(page, '/stocks/QAM/ownership')
    await expect(panel(page)).toContainText('Ownership & Capital')
    await expect(panel(page).getByRole('button', { name: 'Close' })).toBeInViewport({ ratio: 1 })
  })

  test('a text that is too long is kept whole and said to be too long', async ({ page }) => {
    await openPanel(page)
    await field(page).fill('margin '.repeat(200))
    await expect(field(page)).toHaveValue('margin '.repeat(200))
    await expect(panel(page).getByRole('alert').filter({ hasText: 'Too long.' })).toBeVisible()
    await expect(page.getByRole('option')).toHaveCount(0)
  })

  test('its button stands over the cards from the first frame of the movement, both ways', async ({ page }) => {
    const moving = () => page.evaluate(() => document.getAnimations().filter(({ effect }) => (effect as KeyframeEffect).pseudoElement?.startsWith('::view-transition')).length)
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto('/stocks/QAS/ownership')
    await quiet(page)
    await page.evaluate(() => window.scrollTo({ top: 300, behavior: 'instant' }))
    const star = page.locator('[data-assistant] > button')
    for (const press of [star, panel(page).getByRole('button', { name: 'Close' })]) {
      await press.click()
      await expect.poll(moving, { intervals: [20] }).toBeGreaterThan(4)
      expect(await star.evaluate(({ style: { viewTransitionName: name } }) => [
        document.getAnimations().some(({ effect }) => (effect as KeyframeEffect).pseudoElement?.endsWith(`(${name})`)),
        getComputedStyle(document.documentElement, `::view-transition-group(${name})`).zIndex,
      ])).toEqual([true, '1'])
      await expect.poll(moving).toBe(0)
    }
  })

  test('beside the panel the list of the search is as wide as its names need', async ({ page }) => {
    await page.setViewportSize({ width: 1200, height: 800 })
    await openPanel(page)
    const search = page.locator('[data-site-header-row] input').first()
    await search.click()
    await search.pressSequentially('qa')
    const row = page.locator('[data-site-header-row]').getByRole('option').first()
    await expect(row).toBeVisible()
    expect((await row.boundingBox())!.width).toBeGreaterThanOrEqual(300)
    expect(await page.locator('[data-site-header-row] .ticker-search__name').evaluateAll((names) => names.filter((name) => name.scrollWidth > name.clientWidth + 1).length)).toBe(0)
  })

  test('it leaves the page to the search, the menu and the end of the page', async ({ page }) => {
    await page.goto('/stocks/QAS')
    await quiet(page)
    await expect(launch(page)).toBeVisible()
    await page.locator('[data-site-header-row] input').first().click()
    await expect(page.locator('html')).toHaveClass(/has-header-menu/)
    await expect(page.locator('[data-assistant] > button')).toBeHidden()
    await page.keyboard.press('Escape')
    await page.locator('html').click({ position: { x: 5, y: 700 } })
    await expect(launch(page)).toBeVisible()

    const lastRowIsClear = async () => {
      await page.evaluate(() => window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' }))
      await expect.poll(() => page.evaluate(() => {
        const footer = document.querySelector('.site-footer')!.getBoundingClientRect()
        return document.querySelector('[data-assistant] > button')!.getBoundingClientRect().top - footer.bottom
      })).toBeGreaterThanOrEqual(0)
    }
    await lastRowIsClear()
    await page.setViewportSize({ width: 390, height: 844 })
    await lastRowIsClear()
    for (const name of ['Search by name or code', 'Menu']) {
      await page.locator('[data-ticker-mobile-controls]').getByRole('button', { name }).click()
      await expect(page.locator('dialog[open]')).toHaveCount(1)
      await expect(page.locator('[data-assistant] > button')).toBeHidden()
      await page.keyboard.press('Escape')
      await expect(launch(page)).toBeVisible()
    }
    await page.goto('/')
    await expect(page.locator('[data-assistant]')).toHaveCount(0)
  })

  test('the pages being built, and an indicator, have no star and their whole width', async ({ page }) => {
    test.setTimeout(240_000)
    await page.setViewportSize({ width: 1440, height: 900 })
    const beingBuilt = normalizeTickerIndexPayload({ items: WITHOUT_FIGURES }, null)!.items.map((item) => searchHref({ item }))
    expect(beingBuilt.length).toBeGreaterThan(9)
    await openPanel(page)
    await expect.poll(() => page.evaluate(() => document.body.clientWidth)).toBeLessThan(1440)
    for (const href of [...beingBuilt, '/economy/qa-prices', '/economy/qa-year/releases', '/countries']) {
      await page.evaluate((to) => (window as unknown as { next: { router: { push: (href: string) => void } } }).next.router.push(to), href)
      await expect(page).toHaveURL(new RegExp(`${href}$`), { timeout: 30_000 })
      await expect(page.locator(href === '/countries' ? 'h1' : '[data-instrument-page]').first(), href).toBeVisible()
      await expect(page.locator('[data-assistant] > button'), href).toBeHidden()
      await expect(panel(page), href).toBeHidden()
      expect(await page.evaluate(() => document.body.clientWidth), href).toBe(1440)
    }
    for (const href of ['/commodities/qa-oil', '/indices/sp-500']) {
      await page.goto(href)
      await expect(page.locator('[data-instrument-page]')).toBeVisible()
      await quiet(page)
      await expect(page.locator('[data-assistant], [data-assistant-panel]'), href).toHaveCount(0)
    }
  })

  test('released, the AI Research address opens the overview with the assistant, and its tab is gone', async ({ page, context, baseURL }) => {
    await openFeatures(context, baseURL, 'released')
    await page.goto('/stocks/QAS/ai-research?currency=EUR')
    await expect(panel(page)).toBeVisible()
    await expect(page).toHaveURL(/\/stocks\/QAS\?currency=EUR$/)
    await expect(field(page)).toBeFocused()
    await expect(page.getByRole('link', { name: 'AI Research' })).toHaveCount(0)
    await expect(page.locator('#price')).toBeVisible()
  })

  test('open to some accounts, they have the assistant and the AI Research tab', async ({ page }) => {
    await openPanel(page, '/stocks/QAS/ai-research')
    await expect(page).toHaveURL(/\/stocks\/QAS\/ai-research$/)
    await expect(page.getByRole('link', { name: 'AI Research' })).toHaveCount(1)
  })

  test('the star comes once and stays, and a page the reader has it closed on takes it away', async ({ page, context, baseURL }) => {
    await page.addInitScript(() => {
      const seen: boolean[] = []
      Object.assign(window, { stars: seen })
      new MutationObserver(() => {
        const star = document.querySelector('[data-assistant] > button') !== null
        if (star !== (seen.at(-1) ?? false)) seen.push(star)
      }).observe(document, { childList: true, subtree: true })
    })
    const stars = () => page.evaluate(() => (window as unknown as { stars: boolean[] }).stars)
    const push = (href: string) => page.evaluate((to) => (window as unknown as { next: { router: { push: (href: string) => void } } }).next.router.push(to), href)
    await page.goto('/stocks/QAS')
    await expect(launch(page)).toBeVisible()
    await quiet(page)
    await push('/stocks/QAM/valuation')
    await expect(page).toHaveURL(/QAM\/valuation$/)
    await quiet(page)
    expect(await stars()).toEqual([true])
    await openFeatures(context, baseURL, 'closed')
    await push('/stocks/QAL')
    await expect(page.locator('[data-assistant]')).toHaveCount(0)
    expect(await stars()).toEqual([true, false])
  })

  test('signed out, it finds parts, reads no tools and offers to sign in', async ({ page }) => {
    const reads: string[] = []
    page.on('request', (request) => { if (request.url().startsWith(FRAME) || /\/ai\/|openrouter/.test(request.url())) reads.push(request.url()) })
    await openPanel(page)
    await field(page).fill('Why did its debt rise?')
    await expect(page.getByRole('option').first()).toContainText('Cash and debt')
    await expect(panel(page).getByRole('link', { name: 'Sign in' })).toHaveAttribute('href', '/sign-in?redirect_url=%2Fstocks%2FQAS%3Fassistant%3Dopen')
    await expect(panel(page).getByText('Sign in to ask with your own AI.')).toBeVisible()
    await expect(panel(page).locator('iframe')).toHaveCount(0)
    expect(reads).toEqual([])
    await page.goto('/stocks/QAS?currency=EUR')
    await quiet(page)
    await launch(page).click()
    await field(page).fill('multiples')
    await field(page).press('Enter')
    await expect(page).toHaveURL(/\/valuation\?currency=EUR#multiples$/)
    await expect(panel(page).getByRole('link', { name: 'Sign in' })).toHaveAttribute('href',
      `/sign-in?redirect_url=${encodeURIComponent('/stocks/QAS/valuation?currency=EUR&assistant=open#multiples')}`)
  })
})

test.describe('asking', () => {
  test.beforeEach(({ context, baseURL }) => openFeatures(context, baseURL))
  const brief: Turn = { calls: [['company_brief', { ticker: 'QAS' }]] }
  /** As long as an answer gets, so that two of them do not fit a phone. */
  const LONG: Turn = { text: Array.from({ length: 3 }, () => `${'One more part of a long answer about the company, '.repeat(5)}and so on.\n\n`) }

  /** A signed-in reader, their tools from the fixture backend and their model from made-up turns. */
  async function setUp(page: Page, context: BrowserContext, turns: Turn[]) {
    await signIn(context)
    const reads: string[] = []
    await context.route('**/api/platform/ai/**', async (route) => {
      const path = new URL(route.request().url()).pathname.replace('/api/platform', '/v1')
      reads.push(path)
      const answer = await fetch(`${STUB}${path}`, { method: route.request().method(), body: route.request().postData(), headers: { 'content-type': 'application/json', authorization: 'Bearer fixture' } })
      return route.fulfill({ status: answer.status, contentType: 'application/json', body: await answer.text() })
    })
    const provider = await openRouter(context, turns)
    return { reads, provider }
  }
  async function connect(page: Page, beforeLogin = () => {}) {
    await panel(page).getByRole('button', { name: 'Connect', exact: true }).click()
    await expect(frameOf(page).getByRole('button', { name: 'Connect OpenRouter' })).toBeVisible()
    beforeLogin()
    await connectAI(page.context(), frameOf(page))
    await expect(panel(page).getByText('Your AI. Not advice.')).toBeVisible()
    await expect(field(page)).toBeFocused()
  }
  /** Connects the first time; from then on the panel opens connected. */
  const connected = async (page: Page, first: boolean) => { if (first) await connect(page); else await expect(panel(page).getByRole('button', { name: 'Settings' })).toBeVisible() }
  /** What the browser keeps of the connection. */
  const kept = (page: Page) => page.evaluate(() => localStorage.getItem('vesconte:assistant-connection'))
  const ask = async (page: Page, text: string) => { await field(page).fill(text); await field(page).press('Enter') }
  const alert = (page: Page, text: string) => panel(page).getByRole('alert').filter({ hasText: text })
  const stop = (page: Page) => panel(page).getByRole('button', { name: 'Stop' })
  /** Holds one AI route of the page until it is let go. */
  async function hold(context: BrowserContext, path: string) {
    let release = () => {}
    let asked = 0
    const held = new Promise<void>((resolve) => { release = resolve })
    await context.route(`**/api/platform/ai/${path}`, async (route) => { asked += 1; await held; return route.fallback() })
    return { release: () => release(), asked: () => asked }
  }
  /** The next answer of an AI route is this refusal. */
  const refuse = (context: BrowserContext, path: string, status: number, code: string, times = 1) => context.route(`**/api/platform/ai/${path}`, (route) =>
    route.fulfill({ status, contentType: 'application/json', body: JSON.stringify({ detail: { code, reference: 'fixture-1' } }) }), { times })
  /** The answer and the frame that holds it, marked so that a new one would show. */
  const markFrame = (page: Page) => page.locator('iframe').evaluate((node) => { (node as HTMLElement).dataset.mark = 'first' })
  const sameFrame = (page: Page) => expect(page.locator('iframe[data-mark="first"]')).toHaveCount(1)

  test('a question gets an answer with its facts, and a place never calls the model', async ({ page, context }) => {
    const { reads, provider } = await setUp(page, context, [brief, { text: ['Yes. Revenue was [[f1]].'] }])
    await openPanel(page)
    expect(reads).toEqual([])
    await expect(page.locator('iframe')).toHaveCount(0)
    await connect(page, () => expect(reads).toEqual([]))
    await expect.poll(() => reads).toEqual(['/v1/ai/tools'])

    await ask(page, 'margin')
    await expect(page).toHaveURL(/#operating-margin$/)
    expect(provider.turns()).toBe(0)

    await field(page).fill('why did margins fall last year?')
    await expect(page.getByRole('option', { selected: true })).toContainText('Ask your AI')
    await field(page).press('Enter')
    await expect(frameOf(page).locator('.fact')).toHaveText('$391B')
    await expect(frameOf(page).locator('.rows li')).toHaveText('Revenue FY2025$391B')
    await expect(page).toHaveURL(/#operating-margin$/)
    expect(provider.turns()).toBe(2)
    expect(reads).toEqual(['/v1/ai/tools', '/v1/ai/tools/company_brief'])
    const sent = JSON.parse(provider.seen.find(({ path }) => path.endsWith('/chat/completions'))!.body)
    expect(sent.tools.map((tool: { function: { name: string } }) => tool.function.name)).toEqual(['search_companies', 'company_brief', 'company_financials', 'company_filings', ...LAB_TOOLS, 'go_to'])
    expect(sent.messages[0].content).toContain('Company: "Qa Short Inc."\nTicker: "QAS"\nTab: "fundamentals"')
  })

  test('a price of a data provider is written whole and names its source, once the tool is turned on', async ({ page, context }) => {
    await setUp(page, context, [{ calls: [['company_prices', { ticker: 'AAPL' }]] }, { text: ['It closed at [[f1]], a change of [[f2]] from December 29, 2025 to December 29, 2026.'] }])
    await context.route('**/api/platform/ai/tools', (route) => route.fulfill({ json: { version: 'fixture', tools: OFFERED.map(({ name, description, inputSchema }) => ({ name, title: name, description, inputSchema })) } }))
    await context.route('**/api/platform/ai/tools/company_prices', (route) => route.fulfill({ json: PRICES }))
    await openPanel(page)
    await connect(page)
    await ask(page, 'What did it do in a year?')
    const frame = frameOf(page)
    await expect(frame.locator('.fact')).toHaveText(['$263.30', '14.4%'])
    await expect(frame.locator('.rows li')).toHaveText(['AAPL Last close Dec 29, 2026$263.30', 'AAPL Change of the close Dec 29, 2025 to Dec 29, 2026+14.4%'])
    await expect(frame.locator('.answer')).toContainText('from December 29, 2025 to December 29, 2026.')
    await expect(frame.locator('.rows li .row').first()).toHaveAttribute('title', 'Data provider')
    await expect(frame.locator('.rows li .row').last()).toHaveAttribute('title', 'Calculated. Vesconte, from provider data')
  })

  test('the AI moves the page, says so, and leaves the focus in the field', async ({ page, context }) => {
    await setUp(page, context, [{ calls: [['go_to', { destination: 'valuation.multiples' }], ['company_brief', { ticker: 'QAS' }]] }, { text: ['Revenue was [[f1]].'] }])
    await openPanel(page)
    await connect(page)
    await ask(page, 'Is it expensive?')
    await expect(page).toHaveURL(/\/valuation#multiples$/)
    await expect(page.getByRole('status').filter({ hasText: 'Moved to Valuation › Multiples over time' })).toHaveCount(1)
    await expect(frameOf(page).locator('.fact')).toBeVisible()
    await expect(field(page)).toBeFocused()
    await panel(page).getByRole('button', { name: 'Back', exact: true }).click()
    await expect(page).toHaveURL(/\/stocks\/QAS$/)
  })

  test('the AI moves the page to another place of a tab the reader came back from', async ({ page, context }) => {
    await setUp(page, context, [{ calls: [['go_to', { destination: 'fundamentals.revenue' }]] }, { text: ['Here it is.'] }])
    await openPanel(page)
    await connect(page)
    await field(page).fill('margins')
    await field(page).press('Enter')
    await expect(page).toHaveURL(/\/fundamentals#operating-margin$/)
    const back = place(page).getByRole('button', { name: 'Back', exact: true })
    await back.click()
    await expect(page).toHaveURL(/\/stocks\/QAS$/)
    await ask(page, 'How is revenue doing?')
    await expect(page).toHaveURL(/\/fundamentals#revenue$/)
    await expect(page.locator('#revenue-label')).toBeInViewport()
    await expect(back).toBeVisible()
  })

  test('the conversation outlives closing, another tab, another company and another page', async ({ page, context }) => {
    const { provider } = await setUp(page, context, [{ text: ['It grew.'] }, { hang: true }])
    await openPanel(page)
    await connect(page)
    await ask(page, 'Did it grow?')
    await expect(frameOf(page).locator('.answer')).toHaveText('It grew.')
    await markFrame(page)
    await panel(page).getByRole('button', { name: 'Close' }).click()
    await page.getByRole('link', { name: 'Valuation', exact: true }).click()
    await expect(page).toHaveURL(/\/valuation$/)
    await page.setViewportSize({ width: 390, height: 844 })
    await launch(page).click()
    await sameFrame(page)
    await expect(frameOf(page).locator('.answer')).toHaveText('It grew.')
    await page.evaluate(() => (window as unknown as { next: { router: { push: (href: string) => void } } }).next.router.push('/stocks/QAM'))
    await expect(panel(page)).toContainText('QAM')
    await expect(frameOf(page).locator('.subject')).toHaveText(/^Now on .*QAM/)
    await sameFrame(page)
    await ask(page, 'Is it growing?')
    await expect.poll(provider.turns).toBe(2)
    await page.evaluate(() => (window as unknown as { next: { router: { push: (href: string) => void } } }).next.router.push('/calendar'))
    await expect(page.locator('[data-assistant] > button')).toBeHidden()
    await expect(panel(page)).toBeHidden()
    await page.goBack()
    await expect(launch(page)).toBeVisible()
    await sameFrame(page)
    await expect(frameOf(page).locator('.subject')).toHaveCount(1)
    await expect(page.locator('iframe')).toHaveCount(1)
    // The question asked there went on meanwhile.
    await launch(page).click()
    await expect(panel(page).getByRole('button', { name: 'Stop' })).toBeVisible()
    await expect(frameOf(page).getByText('Stopped.')).toHaveCount(0)
  })

  test('Stop ends an answer, a key is refused, and Disconnect ends the conversation', async ({ page, context }) => {
    const { provider } = await setUp(page, context, [{ hang: true }])
    await openPanel(page)
    await connect(page)
    await ask(page, `Is ${KEY} right?`)
    await expect(alert(page, 'Keep keys out of questions.')).toBeVisible()
    expect(provider.turns()).toBe(0)
    await ask(page, 'Is it growing?')
    await stop(page).focus()
    await page.keyboard.press('Enter')
    await expect(frameOf(page).getByText('Stopped.')).toBeVisible()
    await expect(field(page)).toBeFocused()
    await expect(panel(page).getByRole('button', { name: 'Disconnect' })).toHaveCount(0)
    await panel(page).getByRole('button', { name: 'Settings' }).click()
    await expect(field(page)).toBeHidden()
    await expect(page.locator('iframe')).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(frameOf(page).getByText('Stopped.')).toBeVisible()
    await expect(field(page)).toBeFocused()
    await panel(page).getByRole('button', { name: 'Settings' }).click()
    await frameOf(page).getByRole('button', { name: 'Disconnect' }).click()
    await expect(page.locator('iframe')).toHaveCount(0)
    await expect(field(page)).toBeFocused()
    await expect(panel(page).getByRole('button', { name: 'Connect', exact: true })).toBeVisible()
  })

  test('Escape inside the conversation clears what is written, then closes the panel onto its button', async ({ page, context }) => {
    const answer: Turn = { text: ['Revenue was [[f1]].'] }
    await setUp(page, context, [brief, answer, brief, answer])
    for (const width of [1440, 1100]) {
      await page.setViewportSize({ width, height: 900 })
      await openPanel(page)
      await connected(page, width === 1440)
      await ask(page, 'Did it grow this year?')
      await field(page).fill('its debt')
      await frameOf(page).locator('button.fact').focus()
      await page.keyboard.press('Escape')
      await expect(field(page)).toHaveValue('')
      await expect(panel(page)).toBeVisible()
      await page.keyboard.press('Escape')
      await expect(panel(page)).toBeHidden()
      await expect(launch(page)).toBeFocused()
    }
  })

  test('a question sent ends the wait for a place that is late', async ({ page, context }) => {
    await page.clock.install()
    await setUp(page, context, [{ text: ['It grew.'] }])
    await openPanel(page, '/stocks/QAS/fundamentals')
    await connect(page)
    const release = await holdContent(page)
    await ask(page, 'dividends')
    await pastTheWait(page, 'Dividends')
    await expect(alert(page, 'Dividends did not open.')).toBeVisible()
    await ask(page, 'Is it growing this year?')
    await expect(alert(page, 'Dividends did not open.')).toHaveCount(0)
    await expect(frameOf(page).locator('.answer')).toHaveText('It grew.')
    await release()
    await page.waitForTimeout(1000)
    expect(await page.evaluate(() => window.scrollY)).toBe(0)
    await expect(field(page)).toBeFocused()
    await expect(place(page)).toHaveCount(0)
  })

  test('the place on view, its mark and Back stay while the reader asks more', async ({ page, context }) => {
    await setUp(page, context, [{ text: ['It grew.'] }])
    await openPanel(page, '/stocks/QAS/fundamentals')
    await connect(page)
    await ask(page, 'dividends')
    await expect(place(page)).toContainText('Showing Dividends')
    await ask(page, 'Is it growing this year?')
    await expect(frameOf(page).locator('.answer')).toHaveText('It grew.')
    await expect(page.locator('[data-place-mark]')).toHaveCount(1)
    await place(page).getByRole('button', { name: 'Back', exact: true }).click()
    await expect(place(page)).toHaveCount(0)
    await expect(page.locator('[data-place-mark]')).toHaveCount(0)
  })

  test('the list steps aside when the focus goes to what it covers', async ({ page, context }) => {
    await setUp(page, context, [LONG])
    await openPanel(page)
    await connect(page)
    await ask(page, 'What does it do all day?')
    await expect(frameOf(page).locator('.answer p')).toHaveCount(3)
    const list = panel(page).getByRole('listbox')
    for (const focus of [() => frameOf(page).locator('.log').focus(), () => page.keyboard.press('Shift+Tab')]) {
      await field(page).fill('price')
      await expect(list).toBeVisible()
      await focus()
      await expect(field(page)).not.toBeFocused()
      await expect(list).toHaveCount(0)
      await field(page).focus()
      await expect(list).toBeVisible()
    }
  })

  test('a question that fails while the reader is on another page is back when they return', async ({ page, context }) => {
    await setUp(page, context, [brief])
    await openPanel(page)
    await connect(page)
    await refuse(context, 'tools/company_brief', 500, 'internal_error')
    const reading = await hold(context, 'tools/company_brief')
    await ask(page, 'Is it growing this year?')
    await expect.poll(reading.asked).toBe(1)
    await page.evaluate(() => (window as unknown as { next: { router: { push: (href: string) => void } } }).next.router.push('/calendar'))
    await expect(page).toHaveURL(/\/calendar$/)
    await expect(panel(page)).toBeHidden()
    const refused = page.waitForResponse('**/api/platform/ai/tools/company_brief')
    reading.release()
    await refused
    await page.waitForTimeout(500)
    await page.goBack()
    await launch(page).click()
    await expect(alert(page, 'Company data didn’t load')).toBeVisible()
    await expect(panel(page).getByText('Is it growing this year?')).toBeVisible()
  })

  test('a reader connects once: every page opens connected from then on, and only as they use it', async ({ page, context }) => {
    const { reads, provider } = await setUp(page, context, [{ text: ['It grew.'] }])
    await openPanel(page)
    await connect(page)
    const elsewhere: string[] = []
    context.on('request', (request) => { if (request.url().startsWith(FRAME) || request.url().includes('openrouter')) elsewhere.push(request.url()) })
    reads.length = 0
    await page.goto('/stocks/QAM')
    await quiet(page)
    // The connection is not looked at until the panel opens.
    expect([...elsewhere, ...reads]).toEqual([])
    const second = await context.newPage()
    for (const tab of [page, second]) {
      await openPanel(tab)
      await expect(panel(tab).getByText('Your AI. Not advice.')).toBeVisible()
      await expect(panel(tab).getByRole('button', { name: 'Settings' })).toBeVisible()
      await expect(panel(tab).getByRole('button', { name: 'Connect', exact: true })).toHaveCount(0)
      await expect(field(tab)).toBeFocused()
      await ask(tab, 'Did it grow?')
      await expect(frameOf(tab).locator('.answer')).toHaveText('It grew.')
    }
    expect(provider.seen.filter(({ path }) => path.endsWith('/auth/keys'))).toHaveLength(1)
  })

  test('a closed account goes to its own page: before the login at OpenRouter, and from a page that was open already', async ({ page, context }) => {
    const { provider } = await setUp(page, context, [brief, { text: ['It grew.'] }])
    await context.route('**/account/closing', (route) => route.fulfill({ contentType: 'text/html', body: '<h1>Your account is closed</h1>' }))
    const shut = { status: 403, contentType: 'application/json', body: JSON.stringify({ detail: 'account_closing' }) }
    const gone = async () => { await expect(page).toHaveURL(/\/account\/closing$/); await expect(page.getByRole('heading', { name: 'Your account is closed' })).toBeVisible() }
    await context.route('**/api/platform/me', (route) => route.fulfill(shut), { times: 1 })
    await openPanel(page)
    await panel(page).getByRole('button', { name: 'Connect', exact: true }).click()
    await gone()
    expect(provider.seen).toEqual([])

    await page.goto('/stocks/QAS')
    await openPanel(page)
    await connect(page)
    await context.route('**/api/platform/ai/tools/company_brief', (route) => route.fulfill(shut))
    await ask(page, 'Is it growing?')
    await gone()
  })

  test('Disconnect in one tab closes the other, and says until when the key works at OpenRouter', async ({ page, context }) => {
    const { provider } = await setUp(page, context, [{ text: ['It grew.'] }])
    provider.account.expires_at = '2099-03-05T12:00:00Z'
    await openPanel(page)
    await connect(page)
    const second = await context.newPage()
    await openPanel(second)
    await expect(panel(second).getByRole('button', { name: 'Settings' })).toBeVisible()
    await panel(page).getByRole('button', { name: 'Settings' }).click()
    await frameOf(page).getByRole('button', { name: 'Disconnect' }).click()
    for (const tab of [page, second]) {
      await expect(tab.locator('iframe')).toHaveCount(0)
      await expect(panel(tab).getByRole('button', { name: 'Connect', exact: true })).toBeVisible()
      const said = panel(tab).getByRole('status').filter({ hasText: 'Disconnected' })
      await expect(said).toContainText('Mar 5, 2099')
      await expect(said.getByRole('link')).toHaveAttribute('href', 'https://openrouter.ai/settings/keys')
    }
    expect(await kept(page)).toBeNull()
    expect((await context.cookies()).filter(({ name }) => name === '__Host-vesconte-chat')).toEqual([])
    await page.reload()
    await openPanel(page)
    await expect(panel(page).getByRole('button', { name: 'Connect', exact: true })).toBeVisible()
  })

  test('a key OpenRouter refuses in one tab ends the other without the words of a disconnection', async ({ page, context }) => {
    const { provider } = await setUp(page, context, [{ text: ['It grew.'] }])
    await openPanel(page)
    await connect(page)
    const second = await context.newPage()
    await openPanel(second)
    await expect(panel(second).getByRole('button', { name: 'Settings' })).toBeVisible()
    provider.account.status = 401
    await ask(page, 'Is it growing this year?')
    await expect(frameOf(page).getByText('The connection ended. Connect again.')).toBeVisible()
    await expect(field(page)).toHaveValue('Is it growing this year?')
    await expect(second.locator('iframe')).toHaveCount(0)
    await expect(panel(second).getByText(ASSISTANT_COPY.endedLine)).toBeVisible()
    await expect(panel(second).getByText('Disconnected')).toHaveCount(0)
    // It is still said on the next visit, until the reader connects.
    await second.reload()
    await openPanel(second)
    await expect(panel(second).getByText(ASSISTANT_COPY.endedLine)).toBeVisible()

    // Connected again, the question is ready to be sent and the conversation has nothing of the refused one.
    delete provider.account.status
    await connectAI(context, frameOf(page))
    await expect(panel(page).getByRole('button', { name: 'Settings' })).toBeVisible()
    await expect(field(page)).toHaveValue('Is it growing this year?')
    await field(page).fill('')
    await expect(panel(page).getByRole('button', { name: /\?$/ }).first()).toBeVisible()
    await ask(page, 'Is it growing this year?')
    await expect(frameOf(page).locator('.answer')).toHaveText('It grew.')
  })

  test('a connection that is past its date says so before the reader asks', async ({ page, context }) => {
    await setUp(page, context, [])
    await openPanel(page)
    await connect(page)
    await page.evaluate(() => {
      const name = 'vesconte:assistant-connection'
      localStorage.setItem(name, JSON.stringify({ ...JSON.parse(localStorage.getItem(name)!), until: Date.now() - 1000 }))
    })
    await page.reload()
    await openPanel(page)
    await expect(panel(page).getByText(ASSISTANT_COPY.endedLine)).toBeVisible()
    await expect(panel(page).getByRole('button', { name: 'Connect', exact: true })).toBeVisible()
  })

  test('a box that does not open in one tab leaves the conversation of the other', async ({ page, context }) => {
    await setUp(page, context, [{ text: ['It grew.'] }])
    await openPanel(page)
    await connect(page)
    const second = await context.newPage()
    await second.goto('/stocks/QAM')
    await second.evaluate(() => {
      const name = 'vesconte:assistant-connection'
      localStorage.setItem(name, JSON.stringify({ ...JSON.parse(localStorage.getItem(name)!), stuck: true }))
    })
    await page.waitForTimeout(500)
    await ask(page, 'Is it growing this year?')
    await expect(frameOf(page).locator('.answer')).toHaveText('It grew.')
  })

  test('a question under way comes back to the field when the key is forgotten in another tab', async ({ page, context }) => {
    const { provider } = await setUp(page, context, [{ hang: true }])
    await openPanel(page)
    await connect(page)
    const second = await context.newPage()
    await openPanel(second)
    await expect(panel(second).getByRole('button', { name: 'Settings' })).toBeVisible()
    await ask(page, 'Is it growing this year?')
    await expect.poll(provider.turns).toBe(1)
    await panel(second).getByRole('button', { name: 'Settings' }).click()
    await frameOf(second).getByRole('button', { name: 'Disconnect' }).click()
    await expect(page.locator('iframe')).toHaveCount(0)
    await expect(field(page)).toHaveValue('Is it growing this year?')
    await expect(panel(page).getByRole('status').filter({ hasText: 'Disconnected' })).toBeVisible()
  })

  test('a browser that keeps no secret says that the connection lasts as long as the page', async ({ page, context }) => {
    await context.addInitScript((port) => { if (location.port === port) Object.defineProperty(Document.prototype, 'cookie', { get: () => '', set() {} }) }, new URL(FRAME).port)
    await setUp(page, context, [{ text: ['It grew.'] }])
    await openPanel(page)
    await connect(page)
    await expect(alert(page, ASSISTANT_COPY.shortLived)).toBeVisible()
    expect(await kept(page)).toBeNull()
    await ask(page, 'Is it growing this year?')
    await expect(frameOf(page).locator('.answer')).toHaveText('It grew.')
    await expect(alert(page, ASSISTANT_COPY.shortLived)).toHaveCount(0)
  })

  test('at the daily limit the question waits in the conversation while the reader changes it, and goes on without a reload', async ({ page, context }) => {
    const { provider } = await setUp(page, context, [{ text: ['It grew.'] }])
    await openPanel(page)
    await connect(page)
    await page.setViewportSize({ width: 390, height: 664 })
    // The settings were read to their end before.
    const step = frameOf(page).locator('main > :visible')
    await panel(page).getByRole('button', { name: 'Settings' }).click()
    await expect(step).toContainText('In all')
    await panel(page).evaluate((node) => Promise.all(node.getAnimations().map(({ finished }) => finished)))
    await step.evaluate((node) => node.scrollTo(0, node.scrollHeight))
    expect(await step.evaluate((node) => node.scrollTop)).toBeGreaterThan(100)
    await page.keyboard.press('Escape')
    provider.account.usage_daily = 1
    await ask(page, 'Is it growing this year?')
    await expect(frameOf(page).getByText('Questions stop at $1 a day. Ask again after 00:00\u00a0UTC.')).toBeVisible()
    await expect(field(page)).toHaveValue('')
    await frameOf(page).getByRole('button', { name: 'Change daily limit' }).press('Enter')
    const daily = frameOf(page).getByLabel('Daily limit', { exact: true })
    await expect(frameOf(page).getByRole('heading', { name: 'Settings' })).toBeVisible()
    // The page's own move of the focus, once the settings are open, leaves it there.
    await page.waitForTimeout(300)
    await expect(daily).toBeFocused()
    expect(await page.evaluate(() => document.activeElement?.tagName)).toBe('IFRAME')
    expect(await step.evaluate((node) => node.scrollTop)).toBe(0)
    await expect(daily).toBeInViewport({ ratio: 1 })
    await daily.selectOption('2')
    await expect(frameOf(page).getByText('$1 of $2')).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(field(page)).toBeFocused()
    await expect(frameOf(page).getByText('Questions stop at')).toHaveCount(0)
    await frameOf(page).getByRole('button', { name: 'Try again' }).click()
    await expect(frameOf(page).locator('.answer').last()).toHaveText('It grew.')
    await expect(frameOf(page).locator('article')).toHaveCount(1)

    // It is the same on the page of another company.
    await page.goto('/stocks/QAM')
    await openPanel(page)
    await panel(page).getByRole('button', { name: 'Settings' }).click()
    await expect(daily).toHaveValue('2')
  })

  test('an answer that moves the page is in view when the question goes on after the daily limit', async ({ page, context }) => {
    const long: Turn = { text: ['Yes. Revenue was [[f1]] in the last fiscal year, a change of [[f10]].\n\nOperating income was [[f2]], which is [[f3]] of revenue.\n\nThe company holds [[f6]] in cash against [[f7]] of debt.'] }
    const { provider } = await setUp(page, context, [brief, long, brief, long, { calls: [['go_to', { destination: 'fundamentals.revenue' }], ['company_brief', { ticker: 'QAS' }]] }, { text: ['It is on the page: [[f1]].'] }])
    await openPanel(page)
    await connect(page)
    for (const [k, question] of ['Did it grow?', 'And its debt?'].entries()) {
      await ask(page, question)
      await expect(frameOf(page).locator('article .rows:not(:empty)')).toHaveCount(k + 1)
    }
    provider.account.usage_daily = 1
    await ask(page, 'Where is revenue shown?')
    await frameOf(page).getByRole('button', { name: 'Change daily limit' }).click()
    await frameOf(page).locator('#daily').selectOption('2')
    await panel(page).getByRole('button', { name: 'Back to the panel' }).click()
    await frameOf(page).getByRole('button', { name: 'Try again' }).click()
    await expect(place(page)).toContainText('Showing Revenue')
    await expect(frameOf(page).locator('.answer').last()).toContainText('It is on the page')
    const log = frameOf(page).locator('.log')
    expect(await log.evaluate((node) => node.scrollHeight - node.clientHeight)).toBeGreaterThan(100)
    // Once everything around the conversation has its last size, its end is still in view.
    await page.waitForTimeout(1000)
    expect(await log.evaluate((node) => Math.round(node.scrollHeight - node.clientHeight - node.scrollTop))).toBeLessThanOrEqual(1)
  })

  test('a reader who scrolls up while the conversation changes height stays where they went', async ({ page, context }) => {
    const long: Turn = { text: Array.from({ length: 6 }, () => `${'One more part of a long answer about the company, '.repeat(5)}and so on.\n\n`) }
    await setUp(page, context, [long, long])
    await openPanel(page)
    await connect(page)
    for (const [k, question] of ['Did it grow?', 'And its debt?'].entries()) {
      await ask(page, question)
      await expect(frameOf(page).locator('.answer').nth(k)).toContainText('and so on.')
      await expect(stop(page)).toHaveCount(0)
    }
    const log = frameOf(page).locator('.log')
    // The scroll and the new height come in the same frame of the browser.
    const went = await log.evaluate(async (node) => {
      const to = node.scrollTop - 150
      document.body.style.paddingBottom = '20px'
      node.scrollTop = to
      await new Promise((resolve) => setTimeout(resolve, 300))
      return { to: Math.round(to), at: Math.round(node.scrollTop) }
    })
    expect(went.to).toBeGreaterThan(0)
    expect(went.at).toBe(went.to)
  })

  for (const width of [1440, 390]) for (const growing of [false, true]) test(`small steps lead away from the end and back to it ${growing ? 'while an answer grows' : 'in a still conversation'}, at ${width}px`, async ({ page, context }) => {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 700 })
    const parts = (count: number): Turn => ({ text: Array.from({ length: count }, () => `${'One more part of a long answer about the company, '.repeat(5)}and so on.\n\n`) })
    await setUp(page, context, [parts(8), parts(1)])
    await openPanel(page)
    await connect(page)
    for (const [k, question] of ['Did it grow?', 'And its debt?'].entries()) {
      await ask(page, question)
      await expect(frameOf(page).locator('.answer').nth(k)).toContainText('and so on.')
      await expect(stop(page)).toHaveCount(0)
    }
    const log = frameOf(page).locator('.log')
    const at = () => log.evaluate((node) => ({ top: Math.round(node.scrollTop), left: Math.round(node.scrollHeight - node.clientHeight - node.scrollTop) }))
    await expect.poll(async () => (await at()).left).toBeLessThanOrEqual(1)
    const { x, y, width: wide, height } = (await log.boundingBox())!
    await page.mouse.move(x + wide / 2, y + height / 2)
    // The answer grows with the steps and not by a clock: on a slow machine it would outrun them.
    await log.evaluate((node) => { node.querySelector('article:last-child .answer')!.appendChild(document.createElement('span')).id = 'grown' })
    const grow = async (words: number) => { if (growing) await log.evaluate((node, more) => { node.querySelector('#grown')!.append('and '.repeat(more)) }, words) }
    // It is longer than the view from the start: the start of its question, where a reader is kept too, is not on the way.
    if (growing) {
      await grow(400)
      // The panel takes its new height a moment later. An End pressed in that moment stops a line short, where nothing brings it on: once the height stands, one press is enough.
      await log.evaluate(async (node) => {
        for (let still = 0, was = ''; still < 20; await new Promise(requestAnimationFrame)) { const now = `${node.scrollHeight} ${node.clientHeight}`; still = now === was ? still + 1 : 0; was = now }
      })
      await log.press('End')
    }
    await expect.poll(async () => (await at()).left).toBeLessThanOrEqual(1)
    const steps = {
      keys: async (away: boolean) => { await log.press(away ? 'ArrowUp' : 'ArrowDown') },
      wheel: async (away: boolean) => { await page.mouse.wheel(0, away ? -10 : 10) },
    }
    for (const [way, count, least] of [['keys', 4, 100], ['wheel', 12, 80]] as const) {
      const { top } = await at()
      const step = async (away: boolean) => { await steps[way](away); await grow(1) }
      for (let k = 0; k < count; k++) { await step(true); await page.waitForTimeout(80) }
      await expect.poll(async () => top - (await at()).top, way).toBeGreaterThanOrEqual(least)
      await expect(log).not.toHaveAttribute('data-follows')
      // Back at the end, the conversation is followed again.
      await expect(async () => { await step(false); await expect(log).toHaveAttribute('data-follows', '', { timeout: 100 }) }).toPass({ intervals: [80] })
      await grow(24)
      await expect.poll(async () => (await at()).left, `${way}: at the end, with what came since`).toBeLessThanOrEqual(1)
    }
  })

  test('on a phone, a reader at the end of a long answer stays there as it grows, and one at its question after another width', async ({ page, context }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    const long: Turn = { text: Array.from({ length: 8 }, () => `${'One more part of a long answer about the company, '.repeat(5)}and so on.\n\n`) }
    await setUp(page, context, [long, long])
    await openPanel(page)
    await connect(page)
    for (const [k, question] of ['Did it grow?', 'And its debt?'].entries()) {
      await ask(page, question)
      await expect(frameOf(page).locator('.answer').nth(k)).toContainText('and so on.')
      await expect(stop(page)).toHaveCount(0)
    }
    const log = frameOf(page).locator('.log')
    const at = () => log.evaluate((node) => ({
      question: Math.round(node.lastElementChild!.getBoundingClientRect().top - node.getBoundingClientRect().top - parseFloat(getComputedStyle(node).paddingTop)),
      left: Math.round(node.scrollHeight - node.clientHeight - node.scrollTop),
    }))
    for (const width of [320, 390]) {
      await page.setViewportSize({ width, height: 844 })
      await page.waitForTimeout(300)
      expect(Math.abs((await at()).question), `the question at ${width}px`).toBeLessThanOrEqual(1)
    }
    expect((await at()).left).toBeGreaterThan(100)
    await log.press('End')
    await expect.poll(async () => (await at()).left).toBeLessThanOrEqual(1)
    const { question } = await at()
    await log.evaluate((node) => { node.querySelector('article:last-child .answer')!.appendChild(document.createElement('p')).textContent = 'One more part of it. '.repeat(30) })
    await expect.poll(async () => (await at()).question).toBeLessThan(question - 100)
    expect((await at()).left).toBeLessThanOrEqual(1)
  })

  test('a kept connection whose frame did not open is tried again, not made again', async ({ page, context }) => {
    await setUp(page, context, [])
    await openPanel(page)
    await connect(page)
    await context.route(`${FRAME}/`, (route) => route.abort())
    await page.reload()
    await openPanel(page)
    const again = panel(page).getByRole('button', { name: ASSISTANT_COPY.again, exact: true })
    await expect(again).toBeVisible({ timeout: 20_000 })
    await context.unroute(`${FRAME}/`)
    await again.click()
    await expect(panel(page).getByRole('button', { name: 'Settings' })).toBeVisible()
  })

  test('on a phone the settings have the whole height of the sheet after an answer too, and fade out where more lies below', async ({ page, context }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await setUp(page, context, [{ text: ['It grew.'] }])
    await openPanel(page)
    await connect(page)
    await ask(page, 'Is it growing this year?')
    await expect(frameOf(page).locator('.answer')).toHaveText('It grew.')
    await panel(page).getByRole('button', { name: 'Settings' }).click()
    const step = frameOf(page).locator('main > :visible')
    await expect(step).toContainText('Today')
    const below = () => step.evaluate((node) => node.scrollHeight - node.clientHeight - node.scrollTop)
    const under = () => panel(page).evaluate((node) => Math.round(node.getBoundingClientRect().bottom - node.querySelector('iframe')!.getBoundingClientRect().bottom))
    await expect.poll(under).toBe(0)
    // What Disconnect does is read before it, without scrolling.
    await expect(step.getByText('Disconnecting clears this conversation.')).toBeInViewport({ ratio: 1 })
    expect(await step.evaluate((node) => [...node.querySelectorAll('.note, .rows')].filter((part) => part.textContent).map((part) => part.textContent!.includes('Disconnecting')))).toEqual([true, false])
    // Where the sheet is high enough for all of them, nothing lies below.
    await page.setViewportSize({ width: 390, height: 1000 })
    await expect.poll(below).toBe(0)
    await expect(step).not.toHaveAttribute('data-more')
    await page.setViewportSize({ width: 390, height: 664 })
    await expect.poll(below).toBeGreaterThan(8)
    await expect(step).toHaveAttribute('data-more')
    // The sheet takes its new height in a movement: the reader scrolls in the sheet as it ends up.
    await panel(page).evaluate((node) => Promise.all(node.getAnimations().map(({ finished }) => finished)))
    await step.evaluate((node) => node.scrollTo(0, node.scrollHeight))
    await expect(step).not.toHaveAttribute('data-more')
  })

  test('the key is in no request but OpenRouter’s, and in nothing the page keeps or writes', async ({ page, context }) => {
    const written: string[] = []
    context.on('request', (request) => {
      if (!request.url().startsWith('https://openrouter.ai/')) written.push(`${request.url()} ${JSON.stringify(request.headers())} ${request.postData() ?? ''}`)
    })
    page.on('console', (message) => written.push(message.text()))
    page.on('pageerror', (error) => written.push(String(error)))
    const { provider } = await setUp(page, context, [brief, { text: ['Revenue was [[f1]].'] }])
    await openPanel(page)
    await connect(page)
    await ask(page, 'Did it grow?')
    await expect(frameOf(page).locator('.answer')).toContainText('Revenue was')
    provider.account.status = 500
    await ask(page, 'And now?')
    await expect(frameOf(page).getByText('OpenRouter did not say')).toBeVisible()
    await page.reload()
    await quiet(page)
    const inPage = await page.evaluate(() => [location.href, document.cookie, JSON.stringify(localStorage), JSON.stringify(sessionStorage), document.documentElement.outerHTML])
    for (const text of [...written, ...inPage]) expect(text).not.toContain(KEY)
    // The cookies are in assistant-chat.spec.ts.
    expect(provider.seen.some(({ authorization }) => authorization.includes(KEY))).toBe(true)
  })

  test('a frame of another version asks the reader to reload', async ({ page, context }) => {
    await setUp(page, context, [])
    await context.route(`${FRAME}/`, (route) => route.fulfill({ contentType: 'text/html', body: `<script>parent.postMessage(${JSON.stringify(readyMessage([999]))}, '*')</script>` }))
    await openPanel(page)
    await panel(page).getByRole('button', { name: 'Connect', exact: true }).click()
    await expect(alert(page, ASSISTANT_COPY.connectFailed.version)).toBeVisible()
    await expect(page.locator('iframe')).toHaveCount(0)
    await context.unroute(`${FRAME}/`)
    const loaded = page.waitForEvent('load')
    await panel(page).getByRole('button', { name: 'Reload', exact: true }).click()
    await loaded
  })

  test('another reader of the session starts without the conversation', async ({ page, context }) => {
    await setUp(page, context, [{ text: ['It grew.'] }])
    await openPanel(page)
    await connect(page)
    await field(page).fill('my own question')
    await signInAs(page, 'user_two')
    // The panel went with the reader, and the page has its whole width again.
    await expect(page.locator('[data-assistant], iframe')).toHaveCount(0)
    expect(await kept(page)).toBeNull()
    await expect.poll(() => page.evaluate(() => document.body.clientWidth === window.innerWidth)).toBe(true)
    // The sign-in reads the page again, for whoever is there now.
    await page.evaluate(() => (window as unknown as { next: { router: { refresh: () => void } } }).next.router.refresh())
    await launch(page).click()
    await expect(field(page)).toHaveValue('')
    await expect(panel(page).getByRole('button', { name: 'Connect', exact: true })).toBeVisible()
  })

  test('signing out ends the conversation, and the star is there again only if everyone has it', async ({ page, context }) => {
    await setUp(page, context, [{ text: ['It grew.'] }])
    await openPanel(page)
    await connect(page)
    await ask(page, 'Did it grow?')
    await expect(frameOf(page).locator('.answer')).toHaveText('It grew.')
    await signInAs(page, null)
    await expect(page.locator('[data-assistant], iframe')).toHaveCount(0)
    expect(await kept(page)).toBeNull()
    await expect.poll(() => page.evaluate(() => document.body.clientWidth === window.innerWidth)).toBe(true)
    await context.clearCookies({ name: 'model_lab_preview' })
    await page.evaluate(() => (window as unknown as { next: { router: { refresh: () => void } } }).next.router.refresh())
    await quiet(page)
    await expect(page.locator('[data-assistant], iframe')).toHaveCount(0)
  })

  test('a chat closed to the account says it is off, with the question kept', async ({ page, context }) => {
    await setUp(page, context, [{ text: ['It grew.'] }])
    await context.route('**/api/platform/ai/tools', (route) => route.fulfill({ status: 404, json: { error: 'Platform request refused or unavailable' } }))
    await openPanel(page)
    await connect(page)
    await ask(page, 'Did it grow?')
    await expect(alert(page, 'AI answers are off for now')).toBeVisible()
    await panel(page).getByRole('button', { name: 'Got it' }).click()
    await expect(field(page)).toHaveValue('Did it grow?')
  })

  test('what the reader presses and writes in the panel is not counted anywhere', async ({ page, context }) => {
    await setUp(page, context, [{ text: ['It grew.'] }])
    const sent: string[] = []
    await page.addInitScript(() => { navigator.sendBeacon = () => false })
    await page.route('**/api/analytics/event', (route) => { sent.push(route.request().postData() ?? ''); return route.fulfill({ status: 204 }) })
    await openPanel(page)
    await connect(page)
    await ask(page, 'Is my own holding growing?')
    await expect(frameOf(page).locator('.answer')).toHaveText('It grew.')
    await panel(page).getByRole('button', { name: 'How much cash does it bring in?' }).click()
    await expect(stop(page)).toHaveCount(0)
    await page.locator('.site-header').getByRole('button', { name: 'Today' }).click()
    await page.evaluate(() => window.dispatchEvent(new Event('pagehide')))
    await quiet(page)
    expect(sent).toEqual([])
  })

  test('a question waits for the one before it, while the tools are read and while it is answered', async ({ page, context }) => {
    const { provider } = await setUp(page, context, [{ hang: true }])
    const reading = await hold(context, 'tools')
    await openPanel(page)
    await connect(page)
    await ask(page, 'Is it growing?')
    await expect(stop(page)).toBeVisible()
    await field(page).fill('And its debt this year?')
    await field(page).press('Enter')
    reading.release()
    await expect.poll(provider.turns).toBe(1)
    await field(page).press('Enter')
    await expect(field(page)).toHaveValue('And its debt this year?')
    await expect(frameOf(page).locator('.question')).toHaveText('Is it growing?')
    await expect(panel(page).getByRole('alert')).toHaveCount(0)
    expect(provider.turns()).toBe(1)
  })

  test('a spent allowance ends the question and says when it opens again', async ({ page, context }) => {
    const { provider } = await setUp(page, context, [{ calls: [['company_brief', { ticker: 'AILIMIT' }]] }])
    await openPanel(page)
    await connect(page)
    await ask(page, 'Is it growing?')
    await expect(alert(page, 'AI can’t read more for now')).toBeVisible()
    // The question stays where it was asked, with the reason right under it.
    const [asked, reason] = [(await panel(page).getByText('Is it growing?').boundingBox())!, (await alert(page, 'AI can’t read more for now').boundingBox())!]
    expect(reason.y - asked.y - asked.height).toBeLessThan(30)
    await expect(panel(page).locator('[data-assistant-start]')).toHaveCount(0)
    await expect(field(page)).toHaveValue('')
    await expect(panel(page)).toContainText('Ask again in about 3 hours.')
    await expect(frameOf(page).getByText('Stopped.')).toHaveCount(0)
    await expect(frameOf(page).locator('article')).toHaveCount(0)
    expect(provider.turns()).toBe(1)
    await panel(page).getByRole('button', { name: 'Got it' }).focus()
    await page.keyboard.press('Enter')
    await expect(panel(page)).not.toContainText('AI can’t read more')
    await expect(field(page)).toBeFocused()
    await expect(field(page)).toHaveValue('Is it growing?')
    await expect(panel(page).locator('[data-assistant-start]')).toBeVisible()
  })

  test('a refusal that comes after Stop does not touch the next question', async ({ page, context }) => {
    const { provider } = await setUp(page, context, [{ calls: [['company_brief', { ticker: 'AILIMIT' }]] }, { hang: true }])
    let release = () => {}
    const held = new Promise<void>((resolve) => { release = resolve })
    let asked = 0
    await context.route('**/api/platform/ai/tools/company_brief', async (route) => { asked += 1; await held; return route.fallback() })
    await openPanel(page)
    await connect(page)
    await ask(page, 'Is it growing?')
    await expect.poll(() => asked).toBe(1)
    await panel(page).getByRole('button', { name: 'Stop' }).click()
    await ask(page, 'And its debt this year?')
    await expect.poll(provider.turns).toBe(2)
    const refused = page.waitForResponse('**/api/platform/ai/tools/company_brief')
    release()
    await refused
    await page.waitForTimeout(300)
    await expect(panel(page)).not.toContainText('AI can’t read more')
    await expect(panel(page).getByRole('button', { name: 'Stop' })).toBeVisible()
  })

  for (const [name, act, address] of [
    ['a closed panel keeps the page', (page: Page) => panel(page).getByRole('button', { name: 'Close' }).click(), /\/stocks\/QAS$/],
    ['on another tab it stays there', async (page: Page) => { await page.getByRole('link', { name: 'Financials', exact: true }).click(); await expect(page).toHaveURL(/\/financials$/) }, /\/financials$/],
    ['after a scroll it still moves', async (page: Page) => { await page.mouse.move(400, 400); await page.mouse.wheel(0, 400) }, /\/valuation#multiples$/],
  ] as const) test(`a move that comes late: ${name}`, async ({ page, context }) => {
    await setUp(page, context, [brief, { calls: [['go_to', { destination: 'valuation.multiples' }]] }, { text: ['Done.'] }])
    await openPanel(page)
    await connect(page)
    const reading = await hold(context, 'tools/company_brief')
    await ask(page, 'Is it expensive this year?')
    await expect.poll(reading.asked).toBe(1)
    await act(page)
    reading.release()
    await expect(frameOf(page).locator('.answer')).toHaveText('Done.')
    await page.waitForTimeout(500)
    await expect(page).toHaveURL(address)
  })

  test('while the tools are read it is at work, Stop ends it, and later words stay', async ({ page, context }) => {
    const { provider } = await setUp(page, context, [{ text: ['It grew.'] }])
    const reading = await hold(context, 'tools')
    await openPanel(page)
    await connect(page)
    await ask(page, 'Is it growing?')
    await expect(panel(page).getByText('Working…')).toBeVisible()
    await stop(page).click()
    await expect(stop(page)).toHaveCount(0)
    await expect(field(page)).toHaveValue('Is it growing?')
    await field(page).press('Enter')
    await expect(stop(page)).toBeVisible()
    await field(page).fill('and its long term debt')
    reading.release()
    await expect(frameOf(page).locator('.answer')).toHaveText('It grew.')
    await expect(field(page)).toHaveValue('and its long term debt')
    expect(provider.turns()).toBe(1)
  })

  test('Try again asks the failed question and leaves the one being written', async ({ page, context }) => {
    await setUp(page, context, [{ text: ['It grew.'] }])
    await openPanel(page)
    await context.route('**/api/platform/ai/tools', (route) => route.fulfill({ status: 500, json: {} }))
    await connect(page)
    await ask(page, 'Is it growing?')
    await expect(alert(page, 'Company data didn’t load')).toBeVisible()
    await expect(field(page)).toHaveValue('')
    await context.unroute('**/api/platform/ai/tools')
    await context.route('**/api/platform/ai/tools', async (route) => {
      const answer = await fetch(`${STUB}/v1/ai/tools`, { headers: { authorization: 'Bearer fixture' } })
      return route.fulfill({ status: answer.status, contentType: 'application/json', body: await answer.text() })
    })
    await field(page).fill('a different question about cash')
    await panel(page).getByRole('button', { name: 'Try again' }).focus()
    await page.keyboard.press('Enter')
    await expect(frameOf(page).locator('.question')).toHaveText('Is it growing?')
    await expect(field(page)).toHaveValue('a different question about cash')
    await expect(field(page)).toBeFocused()
  })

  test('on a phone an AI move leaves a reader who is writing where they are', async ({ page, context }) => {
    await setUp(page, context, [brief, { calls: [['go_to', { destination: 'valuation.multiples' }]] }, { text: ['Done.'] }])
    await page.setViewportSize({ width: 390, height: 844 })
    await openPanel(page)
    await connect(page)
    const reading = await hold(context, 'tools/company_brief')
    await ask(page, 'Is it expensive this year?')
    await expect.poll(reading.asked).toBe(1)
    await field(page).pressSequentially('and the long')
    reading.release()
    await expect(page).toHaveURL(/\/valuation#multiples$/)
    await expect(page.getByRole('status').filter({ hasText: 'Moved to Valuation' })).toHaveCount(1)
    await page.keyboard.type(' term debt')
    await expect(field(page)).toHaveValue('and the long term debt')
    await expect(field(page)).toBeFocused()
    await expect(bar(page)).toBeHidden()
  })

  test('the bar says how a question asked before the reader went elsewhere stands', async ({ page, context }) => {
    await setUp(page, context, [brief, { text: ['It grew.'] }, brief])
    await page.setViewportSize({ width: 390, height: 844 })
    await openPanel(page)
    await connect(page)
    const reading = await hold(context, 'tools/company_brief')
    await ask(page, 'Is it growing this year?')
    await expect.poll(reading.asked).toBe(1)
    await ask(page, 'multiples')
    await expect(panel(page)).toBeHidden()
    await expect(bar(page)).toContainText('Answering…')
    reading.release()
    await expect(bar(page)).toContainText('Answer ready')
    await bar(page).getByRole('button').first().click()

    await refuse(context, 'tools/company_brief', 500, 'internal_error')
    const failing = await hold(context, 'tools/company_brief')
    await ask(page, 'Is it expensive this year?')
    await expect(stop(page)).toBeVisible()
    await ask(page, 'dividends')
    // The bar before this one takes a moment to go: the panel says that the reader arrived.
    await expect(panel(page)).toBeHidden()
    failing.release()
    await expect(bar(page)).toContainText('No answer')
    await bar(page).getByRole('button').first().click()
    await expect(alert(page, 'Company data didn’t load')).toBeVisible()
  })

  test('on a phone the sheet stays under the place the AI shows, and leaves the page alone', async ({ page, context }) => {
    await setUp(page, context, [{ calls: [['go_to', { destination: 'valuation.multiples' }]] }, { text: ['There.'] }])
    await page.setViewportSize({ width: 390, height: 844 })
    await openPanel(page)
    await expect(page.locator('[data-assistant-scrim]')).toBeVisible()
    await connect(page)
    await ask(page, 'Is it expensive this year?')
    await expect(place(page)).toContainText('Showing Multiples over time')
    await expect(panel(page)).toBeVisible()
    await expect(bar(page)).toBeHidden()
    await expect(page.locator('[data-assistant-scrim]')).toBeHidden()
    await expect.poll(async () => Math.round((await panel(page).boundingBox())!.height)).toBe(464)
    await expect(page.locator('#multiples-label')).toBeInViewport()
  })

  test('a question chosen before an AI is connected waits for the reader to send it', async ({ page, context }) => {
    const { provider } = await setUp(page, context, [{ text: ['It did.'] }])
    await openPanel(page, '/stocks/QAS/fundamentals')
    await panel(page).getByRole('button', { name: 'How did the margin change?' }).click()
    await expect(frameOf(page).getByRole('button', { name: 'Connect OpenRouter' })).toBeVisible()
    await expect(field(page)).toBeHidden()

    // Back leaves the step with the words kept, and Connect returns to it.
    await panel(page).getByRole('button', { name: 'Back to the panel' }).click()
    await expect(field(page)).toHaveValue('How did the margin change?')
    await expect(field(page)).toBeFocused()
    await connect(page)
    await expect(field(page)).toHaveValue('How did the margin change?')
    await page.waitForTimeout(300)
    expect(provider.turns()).toBe(0)
    await field(page).press('Enter')
    await expect(frameOf(page).locator('.answer')).toHaveText('It did.')
    await expect(field(page)).toHaveValue('')
  })

  test('an answer is followed by two questions not asked yet, and one press asks', async ({ page, context }) => {
    const { provider } = await setUp(page, context, [{ text: ['It did.'] }, { text: ['It does.'] }])
    await openPanel(page, '/stocks/QAS/fundamentals')
    await connect(page)
    const next = panel(page).getByRole('list', { name: 'Ask' }).getByRole('button')
    await next.filter({ hasText: 'How did the margin change?' }).click()
    await expect(frameOf(page).locator('.answer')).toHaveText('It did.')
    await expect(next).toHaveText(['Does cash cover the debt?', 'Is growth slowing down?'])
    await next.first().click()
    await expect(frameOf(page).locator('.answer').last()).toHaveText('It does.')
    await expect(next).toHaveText(['Is growth slowing down?'])
    expect(provider.turns()).toBe(2)
  })

  for (const [width, height] of [[720, 450], [375, 553], [320, 568], [375, 667]]) test(`at ${width} by ${height} an answer is read above the field`, async ({ page, context }) => {
    await setUp(page, context, [{ calls: [['go_to', { destination: 'valuation.multiples' }]] }, LONG])
    await page.setViewportSize({ width, height })
    await openPanel(page)
    await connect(page)
    await ask(page, 'Is it expensive this year?')
    await expect(stop(page)).toHaveCount(0)
    await expect(place(page)).toContainText('Showing Multiples over time')
    await expect(place(page)).toBeInViewport({ ratio: 1 })
    const room = await frameOf(page).locator('.answer').evaluate((answer) => window.innerHeight - answer.getBoundingClientRect().top)
    expect(room, 'four lines').toBeGreaterThan(100)
    await expect(frameOf(page).locator('.question')).toBeInViewport({ ratio: 1 })
    // What lies below fades out, and no suggested question cuts it.
    await expect(frameOf(page).locator('.log')).toHaveAttribute('data-more', '')
    await expect(panel(page).getByRole('list', { name: 'Ask' })).toBeHidden()
  })

  test('on a small phone a failed question says why, whole, under the question', async ({ page, context }) => {
    await setUp(page, context, [LONG, LONG, brief])
    await page.setViewportSize({ width: 320, height: 568 })
    await openPanel(page)
    await connect(page)
    for (const count of [1, 2]) {
      await ask(page, 'What does it do all day?')
      await expect(frameOf(page).locator('.answer p')).toHaveCount(3 * count)
      await expect(stop(page)).toHaveCount(0)
    }
    await refuse(context, 'tools/company_brief', 500, 'internal_error')
    await ask(page, 'And its debt this year?')
    await expect(alert(page, 'Company data didn’t load')).toBeInViewport({ ratio: 1 })
    await expect(panel(page).getByText('And its debt this year?')).toBeInViewport({ ratio: 1 })
    expect(await panel(page).evaluate((node) => [...node.querySelectorAll('*')].filter((part) => part.scrollHeight > part.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(part).overflowY)).length)).toBe(0)
  })

  for (const [status, code, words, action] of [
    [401, 'signed_out', 'Sign in again to ask', 'link'],
    [503, 'ai_access_unavailable', 'AI answers are off for now', 'button'],
    [403, 'account_unavailable', 'This account can’t use AI access', 'button'],
  ] as const) test(`a question refused with ${code} says so, without a retry`, async ({ page, context }) => {
    await setUp(page, context, [brief])
    await openPanel(page)
    await connect(page)
    // A session is read again once before the site takes it as ended.
    await refuse(context, 'tools/company_brief', status, code, status === 401 ? 2 : 1)
    await ask(page, 'Is it growing this year?')
    await expect(alert(page, words)).toBeVisible()
    await expect(panel(page).getByRole('button', { name: 'Try again' })).toHaveCount(0)
    await expect(alert(page, words).getByRole(action, { name: action === 'link' ? 'Sign in' : 'Got it' })).toBeVisible()
    await expect(panel(page).getByText('Is it growing this year?')).toBeVisible()
    await expect(field(page)).toHaveValue('')
  })

  test('a question OpenRouter did not answer is asked again with one press', async ({ page, context }) => {
    const { provider } = await setUp(page, context, [{ status: 429 }, { status: 500 }, { status: 402 }, { text: ['It grew.'] }])
    await context.route('https://openrouter.ai/settings/**', (route) => route.fulfill({ body: 'credits', contentType: 'text/html' }))
    await openPanel(page)
    await connect(page)
    await ask(page, 'Why did its debt rise?')
    const again = frameOf(page).getByRole('button', { name: 'Try again' })
    for (const words of ['OpenRouter is busy. Try again in a minute.', 'OpenRouter did not answer. Try again.']) {
      await expect(frameOf(page).getByText(words)).toHaveCSS('font-size', '16px')
      await expect(frameOf(page).locator('.question')).toHaveCount(1)
      await expect(field(page)).toHaveValue('')
      await again.click()
    }
    await expect(frameOf(page).getByText('No credit left on OpenRouter.')).toBeVisible()
    const opened = context.waitForEvent('page')
    await frameOf(page).getByRole('button', { name: 'Credits at OpenRouter' }).click()
    await (await opened).waitForURL('https://openrouter.ai/settings/credits')
    await again.click()
    await expect(frameOf(page).locator('.answer').last()).toHaveText('It grew.')
    await expect(frameOf(page).locator('.question')).toHaveText('Why did its debt rise?')
    expect(provider.turns()).toBe(4)
  })

  test('a question without an answer is back in the field, ready to send, and its message can be read', async ({ page, context }) => {
    const { provider } = await setUp(page, context, [{}, { text: ['It grew.'] }])
    await openPanel(page)
    await connect(page)
    await ask(page, 'Why did its debt rise?')
    await expect(frameOf(page).getByText('No answer to that. Try asking another way.')).toBeInViewport({ ratio: 1 })
    await expect(field(page)).toHaveValue('Why did its debt rise?')
    await expect(page.getByRole('option')).toHaveCount(0)
    await panel(page).getByRole('button', { name: 'Send' }).focus()
    await page.keyboard.press('Enter')
    await expect(frameOf(page).locator('.answer').last()).toHaveText('It grew.')
    await expect(field(page)).toHaveValue('')
    expect(provider.turns()).toBe(2)
    // Its own words are a new text again once the reader changes them.
    await field(page).fill('Why did its debt rise so much?')
    await expect(page.getByRole('option', { selected: true })).toContainText('Ask your AI')
  })

  test('only an unanswered question comes back, and only to an empty field', async ({ page, context }) => {
    const { provider } = await setUp(page, context, [{ hang: true }, brief, brief, { status: 401 }])
    await openPanel(page)
    await connect(page)
    await ask(page, 'Is it growing?')
    await expect(field(page)).toHaveValue('')
    await stop(page).click()
    await expect(frameOf(page).getByText('Stopped.')).toBeVisible()
    await expect(field(page)).toHaveValue('')

    const reading = await hold(context, 'tools/company_brief')
    await ask(page, 'Is it growing now?')
    await expect.poll(reading.asked).toBe(1)
    await page.evaluate(() => (window as unknown as { next: { router: { push: (href: string) => void } } }).next.router.push('/stocks/QAM'))
    await expect(frameOf(page).getByText('Ended when you changed company.')).toBeVisible()
    await expect(field(page)).toHaveValue('')
    reading.release()

    await refuse(context, 'tools/company_brief', 500, 'internal_error')
    await context.route('https://openrouter.ai/api/v1/chat/completions', async (route) => { await new Promise((resolve) => setTimeout(resolve, 1000)); return route.fallback() })
    await ask(page, 'And its debt this year?')
    await expect(field(page)).toHaveValue('')
    await field(page).fill('its cash')
    await expect(alert(page, 'Company data didn’t load')).toBeVisible()
    await expect(field(page)).toHaveValue('its cash')

    // The connect step stays in reach under the words that came back.
    await ask(page, 'Why did its debt rise?')
    await expect(frameOf(page).getByText('The connection ended. Connect again.')).toBeVisible()
    await expect(field(page)).toHaveValue('Why did its debt rise?')
    await expect(page.getByRole('option')).toHaveCount(0)
    await expect(panel(page).getByText('No section has that name.')).toHaveCount(0)
    expect(provider.turns()).toBe(4)
  })

  test('a question with a key never comes back', async ({ page, context }) => {
    await setUp(page, context, [{ text: ['It grew.'] }])
    await context.route('**/api/platform/ai/tools', async (route) => { await new Promise((resolve) => setTimeout(resolve, 1000)); return route.fulfill({ status: 500, json: {} }) })
    await openPanel(page)
    await connect(page)
    await ask(page, `Is ${KEY} right?`)
    await expect(alert(page, 'Keep keys out of questions.')).toBeVisible()
    await field(page).fill('')
    await page.waitForTimeout(3000)
    await expect(field(page)).toHaveValue('')
  })

  test('a closed tool leaves the others open: the list is read again before the next question', async ({ page, context }) => {
    const { reads, provider } = await setUp(page, context, [{ calls: [['company_financials', { ticker: 'QAS', statement: 'income_statement', period: 'annual' }]] }, brief, { text: ['Revenue was [[f1]].'] }])
    await refuse(context, 'tools/company_financials', 503, 'ai_access_unavailable')
    await openPanel(page)
    await connect(page)
    await ask(page, 'How were the last years?')
    await expect(alert(page, 'AI answers are off for now')).toBeVisible()
    await page.waitForTimeout(500)
    expect(reads).toEqual(['/v1/ai/tools'])
    await context.route('**/api/platform/ai/tools', async (route) => {
      reads.push('again')
      const answer = await fetch(`${STUB}/v1/ai/tools`, { headers: { authorization: 'Bearer fixture' } })
      const list = await answer.json()
      return route.fulfill({ json: { ...list, tools: list.tools.filter(({ name }: { name: string }) => name !== 'company_financials') } })
    })
    await panel(page).getByRole('button', { name: 'Got it' }).click()
    await expect(field(page)).toHaveValue('How were the last years?')
    await field(page).press('Enter')
    await expect(frameOf(page).locator('.fact')).toBeVisible()
    expect(reads).toEqual(['/v1/ai/tools', 'again', '/v1/ai/tools/company_brief'])
    const last = provider.seen.filter(({ path }) => path.endsWith('/chat/completions')).at(-1)!
    expect(JSON.parse(last.body).tools.map((tool: { function: { name: string } }) => tool.function.name)).toEqual(['search_companies', 'company_brief', 'company_filings', ...LAB_TOOLS, 'go_to'])
  })

  const IDEA = { outcome: 'outperform', stocks: ['FXA1', 'FXA2'], days: [20], measures: ['Momentum'] }
  const prepare = (change = {}): Turn => ({ calls: [['prepare_lab_test', { ...IDEA, ...change }]] })
  const READY = 'Your test is ready. Nothing has run yet.'
  /** Over every answer of the AI that a reader could take for a result of a test. */
  const OUTSIDE = 'This is not a test result. Tests run only in the Model Lab.'
  const BOTH_READY = 'Your tests are ready. Nothing has run yet.'
  const cards = (page: Page) => frameOf(page).locator('.test')
  const requested = (provider: Awaited<ReturnType<typeof openRouter>>) => provider.seen.filter(({ path }) => path.endsWith('/chat/completions')).map(({ body }) => body)

  test('a prepared test is a card in the tool’s words, and its button opens the composer filled in', async ({ page, context }) => {
    const { reads, provider } = await setUp(page, context, [prepare(), { text: ['It looks 20 days ahead, on FXA1 and FXA2. It should gain 40% a year. It came out ahead of the market.'] }])
    const elsewhere: string[] = []
    page.on('request', (request) => { if (!/\/api\/platform\/ai\//.test(request.url())) elsewhere.push(`${request.url()} ${request.postData() ?? ''}`) })
    page.on('console', (message) => elsewhere.push(message.text()))
    await openPanel(page)
    await connect(page)
    await ask(page, 'Do these two beat the market after they rise?')
    const card = cards(page)
    await expect(card).toHaveCount(1)
    await expect(card.locator('.what')).toHaveText(/^Trains a model on momentum measures of FXA1 and FXA2 to predict which will beat the market over the next 20 trading days/)
    await expect(card.locator('.row')).toHaveText(['Priceabout 3.1 coins'])
    await expect(card.locator('.before p')).toHaveText([/at least 55% sure\.$/, /about the first 17 months only teach the model/, /chosen with what is known today/])
    await expect(card.getByRole('button')).toHaveText(['Open in Model Lab'])
    // Of the test the frame speaks itself, and the card; nothing the AI said of it is there.
    await expect(frameOf(page).locator('.answer')).toHaveText(READY)
    await expect(frameOf(page).getByText('left out')).toHaveCount(0)
    expect(reads.at(-1)).toBe('/v1/ai/tools/prepare_lab_test')
    // Until the press, the address is nowhere but in the page's memory.
    const address = /5f2c1b|lab\/new/
    for (const body of requested(provider)) expect(body).not.toMatch(address)
    expect(elsewhere.filter((text) => address.test(text))).toEqual([])
    expect(await frameOf(page).locator('html').evaluate((node) => node.outerHTML)).not.toMatch(address)
    expect(await page.content()).not.toMatch(/5f2c1b/)
    expect(await page.evaluate(() => JSON.stringify([{ ...sessionStorage }, { ...localStorage }, location.href]))).not.toMatch(address)

    // Opened from the keyboard, where a focused title could draw a ring. What is put away gives up the focus at once.
    await page.evaluate(() => {
      const root = document.querySelector<HTMLElement>('[data-assistant]')!
      new MutationObserver(() => { document.documentElement.dataset.heldOnClose = String(Boolean(document.activeElement?.closest('[inert]'))) })
        .observe(root, { attributes: true, attributeFilter: ['data-view'] })
    })
    await card.getByRole('button').press('Enter')
    await expect(page).toHaveURL(/\/lab\/new\/money\?from=link$/)
    await expect(page.getByRole('list', { name: 'Stocks in this test' }).getByRole('listitem')).toHaveCount(2)
    await expect(page.locator('html')).toHaveAttribute('data-held-on-close', 'false')
    // The Lab asks the price the card gave.
    await expect(page.locator('[data-composer-total]')).toHaveText(/^3\.1\s*coins/)
    // The keys are the page's: its title is read first, and Page Down scrolls it.
    await expect(page.getByRole('heading', { level: 1 })).toBeFocused()
    // Read out, not drawn as something to press.
    await expect(page.getByRole('heading', { level: 1 })).toHaveCSS('outline-style', 'none')
    await page.keyboard.press('PageDown')
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0)
    expect(elsewhere.filter((text) => /5f2c1b/.test(text) && !/\/api\/model-lab\/drafts\/open /.test(text))).toEqual([])
    expect(elsewhere.filter((text) => /\/api\/model-lab\/runs/.test(text))).toEqual([])
    // The conversation waits for the reader on the company's page.
    await page.goBack()
    await expect(page).toHaveURL(/\/stocks\/QAS$/)
    await expect(launch(page)).toBeVisible()
    expect(await page.evaluate(() => Boolean(document.activeElement?.closest('[inert]')))).toBe(false)
    await launch(page).click()
    await expect(card).toBeVisible()
  })

  test('a change gives a new card, and the one before folds to what it was', async ({ page, context }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await setUp(page, context, [prepare(), { text: ['Here it is.'] }, prepare({ days: [10, 20] }), { text: ['It now makes 2 tests.'] }, prepare(), { text: ['Back to 20 days.'] }])
    await openPanel(page)
    await connect(page)
    await ask(page, 'Do these two beat the market?')
    await expect(cards(page)).toHaveAttribute('aria-label', 'Prepared test')
    // With room for both, the first is on view when it gives way.
    await page.setViewportSize({ width: 390, height: 1500 })
    await expect(cards(page)).toHaveAttribute('data-held', '')
    await ask(page, 'Try 10 days too')
    await expect(cards(page)).toHaveCount(2)
    const [before, now] = [cards(page).first(), cards(page).last()]
    await expect(before).toHaveAttribute('aria-label', 'Earlier test')
    await expect(before.locator('.row').first()).toBeHidden()
    await expect(before).not.toHaveAttribute('data-held')
    await expect(before.getByRole('button')).toHaveClass('plain')
    await expect(now).toHaveAttribute('aria-label', 'Prepared test')
    await expect(now.locator('.row').first()).toHaveText('Tests2')
    await expect(now.getByRole('button')).toHaveClass('primary')
    expect(await frameOf(page).locator('.log').evaluate((node) => node.scrollWidth <= node.clientWidth)).toBe(true)
    await page.setViewportSize({ width: 390, height: 844 })
    // The first test again is one card, the last.
    await ask(page, 'Go back to 20 days only')
    await expect(frameOf(page).locator('.answer')).toHaveText([READY, READY, READY])
    await expect(cards(page)).toHaveCount(2)
    await expect(cards(page).last().locator('.row')).toHaveText([/^Price/])
  })

  test('on a phone the button of a new card is on view, and what to know before running opens under it', async ({ page, context }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    const many = ['FXA1', 'FXA2', 'FXA3', 'FXA4', 'FXA5', 'FXA6']
    await setUp(page, context, [prepare({ stocks: many, days: [10, 20] }), { text: ['It is ready, and nothing has run.'] }])
    await openPanel(page)
    await connect(page)
    await ask(page, 'Do these beat the market?')
    await expect(frameOf(page).getByText('nothing has run')).toBeVisible()
    // The sentence counts these stocks: a row names them.
    await expect(cards(page).locator('.row')).toHaveText(['StocksFXA1, FXA2, FXA3 and 3 more', 'Tests2', /^Price/])
    const open = cards(page).getByRole('button', { name: 'Open in Model Lab' })
    await expect(open).toBeInViewport({ ratio: 1 })
    const onTop = () => open.evaluate((node) => {
      const { left, top, bottom, width } = node.getBoundingClientRect()
      return [top + 4, bottom - 4].every((y) => document.elementFromPoint(left + width / 2, y) === node)
    })
    await expect.poll(onTop).toBe(true)
    const before = cards(page).locator('.before')
    await expect(before.locator('p').first()).toBeHidden()
    await before.getByText('Before running').click()
    await expect(before.locator('p')).toHaveCount(3)
    await expect(before.locator('p').first()).toBeVisible()
  })

  for (const height of [844, 664]) test(`at 390x${height} the button of a new card is on view after a question of two lines`, async ({ page, context }) => {
    await page.setViewportSize({ width: 390, height })
    await setUp(page, context, [prepare(), { text: ['Ready.'] }])
    await openPanel(page)
    await connect(page)
    await ask(page, 'Do these two beat the market after they rise?')
    await expect(frameOf(page).getByText(READY)).toHaveCount(1)
    // The card's title and two lines of the test are read above it.
    const lines = () => cards(page).evaluate((card) => {
      const view = card.closest('.log')!.getBoundingClientRect()
      const [title, what, button] = ['.note', '.what', 'button'].map((part) => card.querySelector(part)!)
      const at = button!.getBoundingClientRect()
      const shown = at.top >= view.top && at.bottom <= view.bottom && title!.getBoundingClientRect().top >= view.top - 1
      return shown ? (at.top - what!.getBoundingClientRect().top) / parseFloat(getComputedStyle(what!).lineHeight) : 0
    })
    await expect.poll(lines).toBeGreaterThan(2)
    await expect(cards(page).getByRole('button', { name: 'Open in Model Lab' })).toBeInViewport({ ratio: 1 })
  })

  for (const [width, height] of [[1366, 660], [390, 664], [320, 568], [640, 360]] as const) test(`at ${width}x${height} the button never hides the test it opens`, async ({ page, context }) => {
    await page.setViewportSize({ width, height })
    await setUp(page, context, [{ calls: [['prepare_lab_test', IDEA], ['prepare_lab_test', { ...IDEA, days: [10] }]] }, { text: ['Both are ready.'] }])
    await openPanel(page)
    await connect(page)
    await ask(page, 'Prepare 20 days and 10 days')
    await expect(frameOf(page).getByText(BOTH_READY)).toBeVisible()
    await expect(cards(page)).toHaveCount(2)
    const log = frameOf(page).locator('.log')
    const end = await log.evaluate((node) => node.scrollHeight - node.clientHeight)
    for (const share of [0, 0.25, 0.5, 0.75, 1]) {
      await log.evaluate((node, top) => { node.scrollTop = top }, end * share)
      const under = await log.evaluate(async (node) => {
        await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)))
        const view = node.getBoundingClientRect()
        return [...node.querySelectorAll('.test')].map((card) => {
          const [what, act] = ['.what', '.act'].map((part) => card.querySelector(part)!)
          const words = document.createRange()
          words.selectNodeContents(what!)
          const [text, button] = [words.getBoundingClientRect(), act!.getBoundingClientRect()]
          // Where the button is seen before its place in the card, two lines of the test are read above it.
          const lifted = getComputedStyle(act!).position === 'sticky' && button.top < text.bottom && button.top < view.bottom
          return lifted ? (Math.min(text.bottom, button.top) - Math.max(text.top, view.top)) / parseFloat(getComputedStyle(what!).lineHeight) : 2
        })
      })
      expect(Math.min(...under), `${share}: ${under}`).toBeGreaterThan(1.8)
    }
  })

  test('on the question of a prepared test the frame alone speaks, of what is ready and of what was refused', async ({ page, context }) => {
    const brief: Turn = { calls: [['company_brief', { ticker: 'QAS' }]] }
    const boast = { text: ['Net income from following this signal was [[f1]]. QAS made you [[f1]]. A test can expect gains here. It was profitable in most years, right? A price is https://other.example.'] }
    await setUp(page, context, [
      brief, prepare(), boast,
      { calls: [['prepare_lab_test', { ...IDEA, days: [60] }], ['prepare_lab_test', { ...IDEA, days: [500] }]] }, boast,
      // Refused, then corrected: there is nothing left to say of it.
      prepare({ days: [500] }), prepare(), boast,
    ])
    await openPanel(page)
    await connect(page)
    const said = frameOf(page).locator('.answer').last()
    const article = frameOf(page).locator('article').last()
    await ask(page, 'Do these two beat the market?')
    await expect(said).toHaveText(READY)
    await expect(article.locator('.fact, .ending *')).toHaveCount(0)
    await ask(page, 'Try 60 and 500 days')
    await expect(said).toHaveText(`${READY}Another test was not prepared. Days: Use a number from 1 to 120 trading days: the longest is about five and a half months.`)
    await expect(article.locator('.fact, .ending *')).toHaveCount(0)
    await ask(page, 'Just 20 then')
    await expect(said).toHaveText(READY)
    await expect(frameOf(page).getByText(OUTSIDE).filter({ visible: true })).toHaveCount(0)
  })

  test('after a prepared test answers are whole, under one line that says they are no test result', async ({ page, context }) => {
    const answers = [
      'It sells tape and glue to shops. Most of its customers come back every year.',
      'No. Your test has not run: open it in the Model Lab and press Run.',
      'I cannot tell you to buy or sell it. The page shows what it earns and owes.',
      'Sim, deve mais do que tem em caixa. A maior parte vence mais tarde.',
      'Free cash flow is the cash left after running the business and investing in it.',
    ]
    await setUp(page, context, [{ text: ['It grew.'] }, prepare(), { text: ['Here it is.'] }, ...answers.map((answer) => ({ text: [answer] })), { text: ['It gained 40%.'] }])
    await openPanel(page)
    await connect(page)
    const last = frameOf(page).locator('article').last()
    await ask(page, 'Did it grow?')
    await expect(last.locator('.answer')).toHaveText('It grew.')
    await expect(last.getByText(OUTSIDE)).toHaveCount(0)
    await ask(page, 'Do these two beat the market?')
    await expect(last.locator('.answer')).toHaveText(READY)
    await expect(last.getByText(OUTSIDE)).toHaveCount(0)
    for (const [index, question] of ['What does the company sell?', 'Has my test run?', 'Should I buy it?', 'Tem muita dívida?', 'What is free cash flow?'].entries()) {
      await ask(page, question)
      await expect(last.locator('.answer')).toHaveText(answers[index])
      await expect(last.getByText(OUTSIDE)).toBeVisible()
      await expect(last.locator('.ending')).toBeEmpty()
    }
    // What is left out for its number says so, with nothing to stand beside.
    await ask(page, 'How did it do?')
    await expect(last.locator('.ending')).toHaveText('This answer was left out: it had numbers we cannot check.')
    await expect(last.getByText(OUTSIDE)).toHaveCount(0)
  })

  test('asking again keeps a finished card, and two tests of one question are both current', async ({ page, context }) => {
    const { provider } = await setUp(page, context, [
      { calls: [['prepare_lab_test', IDEA], ['prepare_lab_test', { ...IDEA, days: [10] }]] }, { status: 429 }, { status: 429 },
      { text: ['Both are ready: 10 and 20 days.'] }, prepare({ days: [60] }), { text: ['It looks 60 days ahead.'] }, { text: ['It looked 20 days ahead.'] },
    ])
    await openPanel(page)
    await connect(page)
    const current = frameOf(page).locator('.test:not(.earlier)')
    const again = frameOf(page).getByRole('button', { name: 'Try again' })
    await ask(page, 'Prepare 10 days and 20 days')
    await expect(again).toBeVisible()
    await expect(current).toHaveCount(2)
    // The panel stays with the conversation, and a second try finds the same two cards under one question.
    for (let press = 0; press < 2; press++) {
      const turns = provider.turns()
      await again.click()
      await expect.poll(provider.turns).toBe(turns + 1)
      await expect(current).toHaveCount(2)
      await expect(current.first()).toBeVisible()
      await expect(frameOf(page).locator('.question')).toHaveCount(1)
    }
    await expect(frameOf(page).locator('.answer').last()).toHaveText(BOTH_READY)
    await expect(cards(page)).toHaveCount(2)
    // The AI was told of both before the last try.
    expect(requested(provider).at(-1)!.match(/"role":"tool"/g)).toHaveLength(2)
    // A later question's test folds them.
    await ask(page, 'Now 60 days')
    await expect(frameOf(page).locator('.answer').last()).toHaveText(READY)
    await expect(current).toHaveCount(1)
    await expect(cards(page)).toHaveCount(3)
    await ask(page, 'And before?')
    await expect(frameOf(page).locator('.ending').last()).toHaveText('This answer was left out: it had numbers we cannot check.')
  })

  test('a test that needs changes has no card: the AI says what and asks', async ({ page, context }) => {
    const { provider } = await setUp(page, context, [prepare({ days: [500] }), { text: ['It can look at most 120 days ahead. Shall I use that?'] }])
    await openPanel(page)
    await connect(page)
    await ask(page, 'Do these two beat the market in 500 days?')
    await expect(frameOf(page).locator('.answer')).toHaveText('It can look at most 120 days ahead. Shall I use that?')
    await expect(frameOf(page).getByText(OUTSIDE)).toBeVisible()
    await expect(cards(page)).toHaveCount(0)
    expect(requested(provider)[1]).toContain('needs_changes')
  })

  test('while prepared tests are closed to the account, their tools are not served and nothing is said of the Lab', async ({ page, context }) => {
    const { reads, provider } = await setUp(page, context, [prepare(), { text: ['I cannot test that here.'] }])
    await context.route('**/api/platform/ai/tools', async (route) => {
      const list = await (await fetch(`${STUB}/v1/ai/tools`, { headers: { authorization: 'Bearer fixture' } })).json()
      return route.fulfill({ json: { ...list, tools: list.tools.filter(({ name }: { name: string }) => !LAB_TOOLS.includes(name)) } })
    })
    await openPanel(page)
    await connect(page)
    await ask(page, 'Do these two beat the market?')
    await expect(frameOf(page).locator('.answer')).toHaveText('I cannot test that here.')
    const [first, second] = requested(provider)
    expect(first).not.toMatch(/_lab|lab_|Lab\b|\btests?\b/)
    expect(second).toContain('unknown_tool')
    expect(reads.filter((path) => path.includes('lab'))).toEqual([])
    await expect(cards(page)).toHaveCount(0)
    await expect(panel(page)).not.toContainText(/Lab/)
  })

  test('a conversation that does not open says so and can be tried again', async ({ page, context }) => {
    await setUp(page, context, [{ text: ['It grew.'] }])
    await context.route(`${FRAME}/`, (route) => route.abort())
    await page.clock.install()
    await openPanel(page)
    const button = panel(page).getByRole('button', { name: 'Connect', exact: true })
    await button.click()
    await expect(panel(page).getByRole('button', { name: 'Opening…' })).toBeVisible()
    await page.clock.fastForward(10_000)
    await expect(alert(page, 'AI did not open. Try again.')).toBeVisible({ timeout: 15_000 })
    await expect(page.locator('iframe')).toHaveCount(0)
    await context.unroute(`${FRAME}/`)
    let release = () => {}
    const held = new Promise<void>((resolve) => { release = resolve })
    await context.route(`${FRAME}/`, async (route) => { await held; return route.continue() })
    await button.click()
    await field(page).focus()
    release()
    await expect(frameOf(page).getByRole('button', { name: 'Connect OpenRouter' })).toBeVisible()
    await expect(button).toHaveCount(0)
    await page.keyboard.type('its debt')
    await expect(field(page)).toHaveValue('its debt')
  })

  test('code that does not load says so', async ({ page, context }) => {
    await setUp(page, context, [{ text: ['It grew.'] }])
    await openPanel(page)
    await context.route(/\.js(\?|$)/, (route) => route.abort())
    await panel(page).getByRole('button', { name: 'Connect', exact: true }).click()
    await expect(alert(page, 'AI did not open. Reload the page.')).toBeVisible()
    await expect(panel(page).getByRole('button', { name: 'Connect', exact: true })).toBeVisible()
  })

  test('while the reader types, the list lies over the end of the conversation, which keeps its size and its scroll', async ({ page, context }) => {
    const move: Turn = { calls: [['go_to', { destination: 'fundamentals.revenue' }]] }
    await setUp(page, context, [LONG, LONG, LONG, move, LONG])
    await openPanel(page)
    await connect(page)
    for (const text of ['What does it do all day?', 'And at night?', 'And on Sundays?', 'Where is it on the page?']) {
      await ask(page, text)
      await expect(frameOf(page).locator('.question').last()).toHaveText(text)
      await expect(stop(page)).toHaveCount(0)
    }
    await expect(place(page)).toBeVisible()
    await markFrame(page)
    const log = frameOf(page).locator('.log')
    await log.evaluate((node) => { node.scrollTop = 60 })
    const seen = async () => ({ frame: await page.locator('iframe').boundingBox(), panel: await panel(page).boundingBox(), top: await log.evaluate((node) => node.scrollTop) })
    const before = await seen()
    await field(page).fill('price')
    await choiceIsInView(page, 0)
    expect(await seen()).toEqual(before)
    const over = await page.evaluate(() => {
      const list = document.querySelector('[data-assistant-panel] [role=listbox]')!
      const [{ top, bottom, left }, frame] = [list.getBoundingClientRect(), document.querySelector('iframe')!.getBoundingClientRect()]
      const { backgroundColor, borderTopWidth } = getComputedStyle(list)
      const at = (y: number) => document.elementFromPoint(left + 40, y)
      return { shown: Math.round(top - frame.top), above: at(top - 4)?.tagName, inside: list.contains(at(top + 4)), below: list.contains(at(bottom - 4)), backgroundColor, borderTopWidth }
    })
    expect(over).toEqual({ shown: expect.any(Number), above: 'IFRAME', inside: true, below: true, backgroundColor: await panel(page).evaluate((node) => getComputedStyle(node).backgroundColor), borderTopWidth: '1px' })
    expect(over.shown).toBeGreaterThan(100)
    await field(page).fill('')
    expect(await seen()).toEqual(before)
    await sameFrame(page)
  })

  test('a short conversation stays whole above the list where there is room', async ({ page, context }) => {
    await setUp(page, context, [{ text: ['It grew.'] }])
    await openPanel(page)
    await connect(page)
    await ask(page, 'Did it grow?')
    await expect(frameOf(page).locator('.answer')).toHaveText('It grew.')
    await field(page).fill('price')
    await choiceIsInView(page, 0)
    const gap = await page.evaluate(() => document.querySelector('[data-assistant-panel] [role=listbox]')!.getBoundingClientRect().top - document.querySelector('iframe')!.getBoundingClientRect().bottom)
    expect(gap).toBeGreaterThanOrEqual(0)
  })

  test('the marked choice stays in view when the list gets shorter', async ({ page, context }) => {
    await setUp(page, context, [LONG])
    await page.setViewportSize({ width: 390, height: 844 })
    await openPanel(page)
    await connect(page)
    await ask(page, 'What does it do all day?')
    await expect(stop(page)).toHaveCount(0)
    await field(page).fill('price')
    await field(page).press('ArrowUp')
    await choiceIsInView(page, 0)
    // The sheet eases to its height while a keyboard comes up, and its list with it.
    await panel(page).getByRole('listbox').evaluate((list) => { list.style.maxHeight = `${list.clientHeight - 30}px` })
    await choiceIsInView(page, 0)
  })

  test('with a conversation on and little height, the list takes what there is', async ({ page, context }) => {
    await setUp(page, context, [LONG])
    for (const [width, height, covered] of [[390, 844, 336], [320, 568, 253], [320, 568, 0], [844, 390, 200]]) {
      await page.setViewportSize({ width, height })
      await openPanel(page)
      await connected(page, width === 390)
      await ask(page, 'What does it do all day?')
      await expect(frameOf(page).locator('.answer')).toContainText('One more part')
      await expect(stop(page)).toHaveCount(0)
      await markFrame(page)
      await keyboard(page, covered)
      await field(page).fill('price')
      await choiceIsInView(page, covered)
      await field(page).press('ArrowUp')
      await choiceIsInView(page, covered)
      expect((await panel(page).getByRole('listbox').boundingBox())!.height, 'two choices are seen').toBeGreaterThan(96)
      await field(page).fill('')
      await expect(page.locator('iframe')).toBeVisible()
      await sameFrame(page)
    }
  })
})
