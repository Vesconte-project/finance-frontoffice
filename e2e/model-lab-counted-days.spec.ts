import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import { fixtureId } from '../lib/model-lab/fixtures/random'
import { streamed } from './fixtures/streaming'

/*
 * ENG-1723 on the synthetic fixtures (`days=` scenario): which days the numbers of a run count, in the
 * hold-out, on the model card, on the period check of the Checks tab and under the yearly costs, for a
 * new run, an older one with every day its tests asked for and one short of some, one that did not record
 * them and a backend that does not serve them; what stops a keep; two runs
 * compared that date the same days differently; and the composer's drawing of how a run is tested. Each opening has its own world, so no other spec reads it.
 * PLAYWRIGHT_CAPTURE=1 also writes the blocks at phone and desktop widths to CAPTURE_DIR.
 */

const BASE = process.env.PLAYWRIGHT_BASE_URL?.trim() || 'http://localhost:3100'
const placeholder = process.env.E2E_CLERK_PLACEHOLDER === '1'
const capture = process.env.PLAYWRIGHT_CAPTURE === '1'
const out = process.env.CAPTURE_DIR || 'test-results/model-lab-counted-days'
const RUN = `/lab/runs/${fixtureId('test:one-1')}`
const MODEL = `/lab/models/${fixtureId('results:set-1')}-v002`

test.beforeEach(async ({ page }) => {
  await page.route('**/api/analytics/event', (route) => route.fulfill({ status: 204 }))
})

async function go(page: Page, path: string, state: string) {
  await page.context().addCookies([
    { name: 'model_lab_preview', value: encodeURIComponent(state), url: BASE },
    ...(placeholder ? [{ name: '__clerk_db_jwt', value: 'dvb_placeholder', url: BASE }, { name: '__client_uat', value: '0', url: BASE }] : []),
  ])
  await page.goto(path)
  await streamed(page)
}

const holdOut = (page: Page) => page.locator('[data-result-block="honesty.hold_out"] [data-part="Hold-out"]')

/** One opening in a world of its own, and the record under the bar open. */
async function opened(page: Page, days: string) {
  await go(page, `${RUN}?tab=checks`, `role=investor;plan=internal;detail=v2;holdout=kept;days=${days};world=days-${days}-${test.info().project.name}-${test.info().retry}`)
  const h = holdOut(page)
  // On a phone each card of the tab opens from its own line.
  for (const line of ['holdout', 'guards']) {
    const button = page.locator(`[data-phone-line="checks-${line}"] > h3 > button`)
    if (await button.isVisible()) await button.click()
  }
  await expect(h).toBeVisible()
  if ((await h.getAttribute('data-holdout')) !== 'opened') {
    await h.locator('[data-open-holdout]').click()
    await page.locator('[data-holdout-confirm-open]').click()
    await expect(h).toHaveAttribute('data-holdout', 'opened')
  }
  const fold = h.locator('[data-fold="never"]')
  if ((await fold.getAttribute('data-fold-open')) !== 'true') await fold.locator('[data-fold-summary]').click()
  return h
}

const noOverflow = async (page: Page) => expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0)

async function shot(page: Page, name: string, selector: string) {
  if (!capture) return
  mkdirSync(out, { recursive: true })
  await page.evaluate(() => document.fonts.ready)
  await page.locator(selector).first().screenshot({ path: join(out, `${name}-${page.viewportSize()?.width}.png`) })
}

const LEFT_OUT = 'The way this run was tested left out 45 of the [\\d,]+ trading days in its test periods that can have a return\\. The return, the benchmark and the worst fall do not include them\\.'
const NEWER = 'Newer engines do not leave days out this way\\.'
/** `check`: the period check's state, its numbers and its words, on the Checks tab; null where the row says its state alone. `card`: the same of the check a model was kept with. */
const RUNS = [
  {
    days: 'new', counted: '243 of 250', year: true, card: null,
    why: '7 have no return: they come after the last test period. On 21 of the days counted no stock had a prediction, and the run held cash. Counts returns that end in these dates.',
    check: { state: 'does_not_hold', numbers: /^[\d,]+ of [\d,]+ sessions covered · needs all$/, why: /^43 of [\d,]+ trading days had no prediction, or no price, for any stock\. On a day without a prediction the run holds cash and the benchmark goes on\./ },
  },
  {
    days: 'old', counted: '216 of 250', year: false, card: `^${LEFT_OUT} ${NEWER}$`,
    why: '9 came after the last test period and 25 had no prediction. Returns into the first sessions are not counted.',
    check: { state: 'holds', numbers: /^([\d,]+) of [\d,]+ sessions covered · needs \1$/, why: new RegExp(`^${LEFT_OUT} ${NEWER}$`) },
  },
  {
    days: 'old-short', counted: '179 of 250', year: false, card: `^${LEFT_OUT} ${NEWER}$`,
    why: '9 came after the last test period and 62 had no prediction. Returns into the first sessions are not counted.',
    check: { state: 'does_not_hold', numbers: /^[\d,]+ of [\d,]+ sessions covered · needs [\d,]+$/, why: new RegExp(`^${LEFT_OUT} Of the other [\\d,]+, 38 had no prediction, or no price, for any stock\\. ${NEWER}$`) },
  },
  {
    days: 'unrecorded', counted: '190', year: false, card: null,
    why: 'This run did not record how many trading days its hold-out has, nor which were left out. Returns into the first sessions are not counted.',
    check: { state: 'does_not_hold', numbers: /^[\d,]+ of [\d,]+ sessions covered · needs all$/, why: null },
  },
  { days: 'absent', counted: '251', year: false, card: null, why: null, check: null },
] as const

for (const { days, counted, why, check, year, card: keptWith } of RUNS) {
  test(`which days the numbers count, on a run and on its model (days=${days})`, async ({ page }) => {
    // The runs with a sentence to fit, on a phone too.
    for (const width of why ? [1280, 320] : [1280]) {
      await page.setViewportSize({ width, height: 900 })
      const h = await opened(page, days)
      const says = h.locator('[data-holdout-days-why]')
      await expect(h.locator('[data-holdout-days]')).toHaveText(counted)
      if (why) await expect(says).toHaveText(why)
      else await expect(says).toHaveCount(0)
      // The worker's raw names are nowhere in the record.
      await expect(h).not.toContainText(/holdout.?sessions|without.?fold|counted.?without|days.?rule/i)
      await shot(page, `holdout-${days}`, '[data-result-block="honesty.hold_out"]')
      // The period check says its numbers and its words when days are not in them, whether it holds or not.
      const row = page.locator('[data-check-row="period_used_vs_asked"]')
      if (check) {
        await expect(row).toHaveAttribute('data-check-state', check.state)
        await expect(row.locator('[data-check-numbers]')).toHaveText(check.numbers)
      } else await expect(row.locator('[data-check-numbers]')).toHaveCount(0)
      if (check?.why) await expect(row.locator('[data-check-why]')).toHaveText(check.why)
      else await expect(row.locator('[data-check-why]')).toHaveCount(0)
      // It is a number, not a warning: a run that holds has none about it, and the days its tests left out block nothing.
      if (check?.state === 'holds') await expect(page.locator('[data-guard-warning*="period_used_vs_asked"]')).toHaveCount(0)
      await shot(page, `check-${days}`, '[data-check-row="period_used_vs_asked"]')
      await noOverflow(page)

      await go(page, `${RUN}?tab=costs`, `role=investor;plan=internal;detail=v2;days=${days}`)
      await expect(page.locator('[data-result-block="tradability.costs"]')).toBeVisible()
      const by = page.locator('[data-years-count]')
      if (year) await expect(by).toHaveText('A year counts the returns that end in it.')
      else await expect(by).toHaveCount(0)
      await noOverflow(page)

      await go(page, MODEL, `role=investor;plan=internal;days=${days}`)
      const card = page.locator('[data-holdout-days]')
      await expect(card).toContainText(days === 'absent' ? '250' : counted)
      if (why) await expect(card.locator('[data-holdout-days-why]')).toHaveText(why)
      else await expect(card.locator('[data-holdout-days-why]')).toHaveCount(0)
      // Inside the screen: the long source line of the block does not push its facts out of a phone.
      const box = await card.boundingBox()
      expect(box!.x + box!.width).toBeLessThanOrEqual(width)
      await shot(page, `card-${days}`, 'dl:has([data-holdout-days])')
      // The lengths in calendar days read as they do in the composer; the horizon is days, as it is there.
      const settings = page.locator('section', { has: page.getByRole('heading', { name: 'Settings', exact: true }) }).last()
      for (const said of ['504 calendar days, about 17 months', '21 calendar days', '10 days']) await expect(settings.getByText(said, { exact: true })).toBeVisible()
      // The check a model was kept with holds, and its days left out are said there too.
      const guard = page.locator('[data-card-guards] > li', { hasText: 'Period used matches period asked' })
      await expect(guard.locator('[data-guard-state]')).toHaveAttribute('data-guard-state', 'holds')
      await expect(guard).toContainText(keptWith ? '1,190 of 1,235 sessions covered · needs 1,190' : '1,190 of 1,190 sessions covered · needs all')
      if (keptWith) await expect(guard.locator('[data-check-why]')).toHaveText(new RegExp(keptWith))
      else await expect(guard.locator('[data-check-why]')).toHaveCount(0)
      await shot(page, `card-guards-${days}`, '[data-card-guards]')
      await noOverflow(page)
    }
  })
}

test('days that the way a run was tested left out do not stop a keep; days asked for and missing do, as before', async ({ page }) => {
  const run = `/lab/runs/${fixtureId('test:one-2')}`
  const keep = page.locator('[data-keep-variant]')
  await go(page, run, 'role=investor;plan=internal;detail=v2;days=old')
  await expect(keep).toBeEnabled()
  await go(page, run, 'role=investor;plan=internal;detail=v2;days=old-short')
  await expect(keep).toBeDisabled()
})

const [SINGLE, SET] = [fixtureId('test:one-1'), `${fixtureId('results:set-1')}:v002`]
const PAIR = `/lab/compare?runs=${SINGLE},${SET}`
const YEARS = (who: string) => `Here a year counts the returns of the signals given in it. ${who} counts the returns that end in it, so there the signals of the last one or two trading days of a year count in the next one.`

// Five pages each: one test per width, so that a slow machine has time for both.
for (const width of [1280, 320]) {
  test(`two runs that share every day stay on one chart, and the years say what they count (${width} px)`, async ({ page }) => {
    const chart = page.locator('[data-overlay]')
    await page.setViewportSize({ width, height: 900 })
    // On a phone each block opens from its own line.
    const open = async () => {
      for (const name of ['Gap each year', 'Growth of 1']) {
        const line = page.getByRole('button', { name })
        if (await line.isVisible()) await line.click()
      }
      await expect(chart).toBeVisible()
    }
    /** The first day of the axis, as the chart's own reading of it says. */
    const firstDay = async () => {
      await chart.locator('[tabindex="0"]').press('Home')
      return (await chart.locator('[aria-live="polite"] > div').first().innerText()).trim()
    }
    // An old run beside a new one: the day of the signal joins them, and the chart says so.
    await go(page, PAIR, 'role=investor;plan=internal;days=mixed')
    await open()
    await expect(page.locator('[data-side-by-side]')).toHaveCount(0)
    await expect(chart.locator('[data-axis-note]')).toHaveText('By the day of each signal: run A did not record when its returns end.')
    await expect(chart.getByRole('list', { name: 'Lines' })).toContainText('(run A)')
    await expect(page.locator('[data-gap-years] [data-compared-years]')).toHaveText(YEARS('The page of run B'))
    await shot(page, 'compare-years', '[data-gap-years]')
    await shot(page, 'compare-chart', '[data-overlay]')
    await noOverflow(page)
    const signal = await firstDay()
    expect(signal).toMatch(/\d{4}/)
    await go(page, `${PAIR}&tab=measures`, 'role=investor;plan=internal;days=mixed')
    await expect(page.locator('[data-difference] [data-compared-years]')).toHaveText(YEARS('The page of run B'))
    await noOverflow(page)
    // The other way round the days are the same, and it is run B that did not record them.
    await go(page, `/lab/compare?runs=${SET},${SINGLE}`, 'role=investor;plan=internal;days=mixed')
    await open()
    await expect(chart.locator('[data-axis-note]')).toHaveText('By the day of each signal: run B did not record when its returns end.')
    expect(await firstDay()).toBe(signal)
    // Two new runs keep the dates of their own pages, so only the years need the line.
    await go(page, PAIR, 'role=investor;plan=internal;days=new')
    await open()
    await expect(chart.locator('[data-axis-note]')).toHaveCount(0)
    expect(await firstDay()).not.toBe(signal)
    await expect(page.locator('[data-gap-years] [data-compared-years]')).toHaveText(YEARS('The page of each run'))
    // Two old ones, and an older backend: as before.
    for (const days of ['old', 'absent']) {
      await go(page, PAIR, `role=investor;plan=internal;days=${days}`)
      await open()
      await expect(page.locator('[data-axis-note], [data-compared-years]')).toHaveCount(0)
      await expect(chart.getByRole('list', { name: 'Lines' })).not.toContainText('(run A)')
    }
  })
}

test('how it is tested: calendar days, the tests the platform makes, and final months the quote does not keep', async ({ page }) => {
  for (const width of [1280, 320]) {
    await page.setViewportSize({ width, height: 900 })
    await go(page, '/lab/new/money?step=model', 'plan=internal')
    const chart = page.locator('[data-board-element="composer-model.how-tested"]')
    // On a phone the drawing is under "Show N more".
    const more = async () => {
      await expect(chart).toBeAttached()
      const folds = page.locator('[data-composer-step="model"]').getByRole('button', { name: /^Show \d+ more$/ })
      for (let i = await folds.count(); i > 0 && !(await chart.isVisible()); i -= 1) await folds.nth(i - 1).click()
      await expect(chart).toBeVisible()
    }
    await more()
    await expect(chart.locator('[data-how-tested="count"]')).toHaveText('About 9 tests, one after the other.')
    await expect(chart).toContainText('Learns from 504 calendar days, about 17 months')
    await expect(chart).toContainText('Tests on 63 calendar days, about 9 weeks')
    // Beside the field too, and it follows what is typed; under six weeks the days are enough.
    const window = page.locator('[data-param="train"]')
    await expect(window).toContainText('Calendar days each step learns on.')
    await shot(page, 'train', '[data-param="train"]')
    const about = window.locator('[data-value-about]')
    await expect(about).toHaveText('about 17 months')
    await window.locator('[data-value-box-input]').fill('252')
    await expect(about).toHaveText('about 8 months')
    await expect(window.getByRole('spinbutton')).toHaveAccessibleDescription('about 8 months')
    const length = page.locator('[data-param="test"]')
    await expect(length.locator('[data-value-about]')).toHaveText('about 9 weeks')
    await length.locator('[data-value-box-input]').fill('21')
    await expect(length.locator('[data-value-about]')).toHaveCount(0)
    // The gap is trading days: no months beside it.
    await expect(page.locator('[data-param="embargo"] [data-value-about]')).toHaveCount(0)
    await shot(page, 'test', '[data-param="test"]')
    await expect(chart).toContainText('Gap of 5 trading days before each test')
    // The setting keeps its exact name beside the plain word.
    const gap = page.locator('[data-setting-row="embargo"]')
    await expect(gap.getByText('Gap (embargo)', { exact: true })).toBeVisible()
    await shot(page, 'gap', '[data-setting-row="embargo"]')
    await expect(chart.locator('[data-how-tested="not-kept"]')).toHaveCount(0)
    await shot(page, 'chart', '[data-board-element="composer-model.how-tested"]')
    await noOverflow(page)
    // Twelve months asked for and three years of prices: too little is left to learn on, so the price has no hold-out and the run keeps none.
    await page.goto('/lab/new/money?step=stocks')
    await streamed(page)
    for (const symbol of ['QAS', 'QAM', 'QAL', 'QAK', 'QANEW']) {
      await page.getByLabel('Add a stock').fill(symbol)
      await page.getByRole('list', { name: 'Suggestions' }).getByRole('button').first().click()
    }
    await page.getByRole('navigation', { name: 'New thesis steps' }).getByRole('button', { name: /Model/ }).click()
    await more()
    await page.locator('[data-setting-row="holdout"]').getByRole('radio', { name: '12 mo' }).click()
    await expect(chart.locator('[data-how-tested="not-kept"]')).toHaveText('The last 12 months are not kept apart: the history is too short.', { timeout: 30_000 })
    await expect(chart).not.toContainText('Last 12 months, kept apart')
    await expect(page.getByRole('navigation', { name: 'New thesis steps' })).not.toContainText('kept apart')
    await expect(chart.locator('[data-how-tested="count"]')).toHaveText('About 9 tests, one after the other.')
    await shot(page, 'chart-not-kept', '[data-board-element="composer-model.how-tested"]')
    await noOverflow(page)
  }
})

test('a set that compares two learning windows says each in days and months, and still fits', async ({ page }) => {
  test.setTimeout(90_000)
  await go(page, '/lab/new/money?step=stocks', 'plan=internal;world=windows')
  for (const symbol of ['QAS', 'QAM']) {
    await page.getByLabel('Add a stock').fill(symbol)
    await page.getByRole('list', { name: 'Suggestions' }).getByRole('button').first().click()
  }
  await page.getByRole('navigation', { name: 'New thesis steps' }).getByRole('button', { name: /Model/ }).click()
  const window = page.locator('[data-param="train"]')
  await window.getByRole('button', { name: '+ Try several' }).click()
  await window.locator('[data-value-box-input]').fill('250')
  await window.locator('[data-value-box-input]').press('Enter')
  // Two values are two chips, each in the same words, on the field's own steps; the box is empty again and says nothing.
  await expect(window).toContainText('250 calendar days, about 8 months')
  await expect(window).toContainText('500 calendar days, about 16 months')
  await expect(window.locator('[data-value-about]')).toHaveCount(0)
  await shot(page, 'chips', '[data-param="train"]')
  await page.getByRole('button', { name: 'Run test', exact: true }).first().click()
  await expect(page.getByRole('heading', { level: 1, name: 'Run finished' })).toBeVisible({ timeout: 60_000 })
  const run = (await page.locator('[data-open-results]').getAttribute('href'))!
  for (const width of [1280, 320]) {
    await page.setViewportSize({ width, height: 900 })
    await page.goto(`${run}?tab=variants`)
    await streamed(page)
    const grid = page.locator('[data-setting-grid]')
    await expect(grid).toContainText('250 calendar days, about 8 months')
    await expect(grid).toContainText('500 calendar days, about 16 months')
    // Under "What each setting changed" the words are whole too, never cut at the days.
    const labels = page.locator('[data-setting-value] > span:first-child')
    await expect(labels).toHaveText(['250 calendar days, about 8 months', '500 calendar days, about 16 months'])
    expect(await labels.evaluateAll((all) => all.filter((x) => x.scrollWidth > x.clientWidth).length)).toBe(0)
    await shot(page, 'set', 'main')
    await noOverflow(page)
    // One variant's own list of settings.
    await page.goto(`${run}?tab=checks&evidence=tested`)
    await streamed(page)
    const own = page.locator('[data-settings] > div', { hasText: 'Learning window' }).locator('dd')
    await expect(own).toHaveText('250 calendar days, about 8 months')
    expect(await own.evaluate((x) => x.scrollWidth > x.clientWidth)).toBe(false)
    await shot(page, 'set-settings', '[data-settings]')
    await noOverflow(page)
  }
})
