import { expect, test, type Page } from './fixtures/test'
import { CAPABILITIES_V1 } from '../lib/model-lab/fixtures/capabilities-v1'
import { fixtureId } from '../lib/model-lab/fixtures/random'
import { runTitle } from './fixtures/run-day'
import { streamed } from './fixtures/streaming'
import { pageLength } from './fixtures/page-length'
import { openByAddress, RUN_ADDRESS, THESIS_ADDRESS } from './fixtures/open-by-address'

/*
 * Compare (FO-6) on the synthetic fixtures. Two runs of ONE job: "What changed" first,
 * then the facts, then the difference and the charts. Runs of another job, or of a job
 * that is not recorded, get one honest line and the facts, and no difference and no
 * shared chart. Reached from a run and from two picked runs of a thesis, never a nav item; with
 * nothing to compare the page says how to pick two runs and lists none.
 * Fixture jobs: "Recent strong performers" is beat, "Cheap, profitable" is rise, and
 * "Quiet, low-volatility" has no recorded job.
 */

const BASE = process.env.PLAYWRIGHT_BASE_URL?.trim() || 'http://localhost:3100'

test.beforeEach(async ({ page }) => {
  await page.route('**/api/analytics/event', (route) => route.fulfill({ status: 204 }))
  await page.context().addCookies([
    { name: 'model_lab_preview', value: 'thesis=full', url: BASE },
  ])
})

async function runOf(page: Page, thesis: RegExp) {
  await page.goto('/lab')
  await openByAddress(page, page.getByRole('region', { name: 'Theses', exact: true }).getByRole('link', { name: thesis }).first(), THESIS_ADDRESS)
  await openByAddress(page, page.getByRole('link', { name: /^Open single run/ }).first(), RUN_ADDRESS)
  await expect(page.getByRole('heading', { level: 1, name: new RegExp(`^${await runTitle(page, page.url())}$`) })).toBeVisible()
}

const WINNERS = /Recent strong performers/
const CHEAP = /Cheap, profitable/
const QUIET = /Quiet, low-volatility/

/** The compare address of the open run against another thesis's run, by its id in the picker's link. */
async function compareWith(page: Page, thesis: RegExp) {
  const run = new URL(page.url()).pathname.split('/').pop()
  await page.goto('/lab')
  await openByAddress(page, page.getByRole('region', { name: 'Theses', exact: true }).getByRole('link', { name: thesis }).first(), THESIS_ADDRESS)
  await openByAddress(page, page.getByRole('link', { name: /^Open single run/ }).first(), RUN_ADDRESS)
  const other = new URL(page.url()).pathname.split('/').pop()
  await page.goto(`/lab/compare?runs=${run},${other}`)
  await streamed(page)
}

async function overflow(page: Page) {
  return page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
}

test('two runs of one job: What changed first, then the facts, then A − B with its 90% range and the charts', async ({ page }) => {
  await runOf(page, WINNERS)
  await page.locator('[data-compare-entry]').click()
  await expect(page.getByRole('heading', { level: 1, name: 'Compare runs' })).toBeVisible()
  // Only this thesis's runs of this job are offered, from one read of the run index (round-3 "Pick two runs").
  const picker = page.locator('[data-run-picker]')
  await expect(picker).toContainText('Same thesis, same job · Beat a benchmark')
  await picker.locator('[data-picker-run]', { hasText: /Set of \d+/ }).getByRole('link', { name: /as B$/ }).click()
  // A set asks for its variant.
  await expect(page.getByRole('heading', { name: 'Pick a variant for B' })).toBeVisible()
  await page.getByRole('list', { name: 'Variants' }).getByRole('link', { name: /v002/ }).click()

  await expect(page.locator('[data-comparable]')).toHaveAttribute('data-comparable', 'yes')
  await expect(page.locator('[data-job-guard]')).toHaveCount(0)
  // Both sides carry their job as the comparison serves it; the thesis bar names it once.
  await expect(page.locator('[data-compare-side="A"]')).toHaveAttribute('data-side-job', 'Beat a benchmark')
  await expect(page.locator('[data-compare-side="B"]')).toHaveAttribute('data-side-job', 'Beat a benchmark')
  // And in words on each side's card, as the reader sees it.
  for (const side of ['A', 'B']) await expect(page.locator(`[data-compare-side="${side}"] [data-side-job-text]`)).toHaveText(' · Job Beat a benchmark')
  // The picker stays in the rail: this thesis's runs of this job, each with its "as B" link (the board's Change).
  await expect(page.locator('[data-run-picker]')).toContainText('Same thesis, same job · Beat a benchmark')
  await expect(page.locator('[data-run-picker]').getByRole('link', { name: /as B$/ }).first()).toBeAttached()
  // A set row has no single points figure: it says why in the reason's own words, as the run rail does (never "Not recorded").
  const setRow = page.locator('[data-run-picker] [data-picker-run]', { hasText: /Set of \d+/ }).first()
  await expect(setRow.locator('[data-picker-points]')).toHaveAttribute('data-picker-points', 'missing')
  await expect(setRow.locator('[data-picker-points] [data-missing-value]')).toHaveAttribute('data-reason', 'Not calculated')
  await expect(page.locator('[data-run-picker]')).not.toContainText('Not recorded')
  // Overview: what changed first, then B ahead of A beside the gap each year, then the shared chart.
  const top = async (selector: string) => (await page.locator(selector).first().boundingBox())!.y
  const order = [await top('[data-what-changed]'), await top('[data-b-ahead]'), await top('[data-overlay]')]
  expect([...order].sort((x, y) => x - y)).toEqual(order)
  await expect(page.locator('[data-b-ahead-points]')).toHaveText(/^[+−]\d+\.\d pts$/)
  await expect(page.locator('[data-gap-years] [data-gap-year]').first()).toBeVisible()
  await expect(page.locator('[data-side-by-side]')).toHaveCount(0)
  // Only settings that differ, both sides named; no verdict words in them.
  const rows = page.locator('[data-config-diff] tbody tr')
  expect(await rows.count()).toBeGreaterThan(0)
  await expect(page.locator('[data-config-diff]')).not.toContainText(/\b(better|worse|winner|beats|significant)\b/i)
  // Measures: the facts, then A − B with its ranges.
  await page.getByRole('navigation', { name: 'Compare' }).getByRole('link', { name: 'Measures' }).click()
  await expect(page).toHaveURL(/[?&]tab=measures$/)
  expect(await top('[data-facts]')).toBeLessThan(await top('[data-difference]'))
  const facts = page.locator('[data-fact]')
  await expect(facts).toHaveCount(5)
  for (const fact of ['period', 'snapshot', 'benchmark', 'costs', 'job']) await expect(page.locator(`[data-fact="${fact}"]`)).toHaveAttribute('data-state', 'same')
  await expect(page.locator('[data-side-by-side]')).toHaveCount(0)
  const difference = page.locator('[data-difference]')
  await expect(difference.locator('[data-range-row]')).toHaveCount(2)
  await expect(difference.locator('[data-range]').first()).toBeVisible()
  await expect(page.locator('[data-difference-chart] [data-band]')).toHaveCount(1)
  await expect(page.locator('[data-paired-years] li').first()).toBeVisible()
  // No verdict words in what the page says about the two runs (the thesis sentence is the reader's own).
  for (const block of ['[data-facts]', '[data-difference]']) await expect(page.locator(block)).not.toContainText(/\b(better|worse|winner|beats|significant)\b/i)
  expect(await overflow(page)).toBeLessThanOrEqual(0)
})

test('runs of different jobs: one honest line, the facts, no difference and no shared chart', async ({ page }) => {
  await runOf(page, WINNERS)
  await compareWith(page, CHEAP)
  const guard = page.locator('[data-job-guard]')
  await expect(guard).toHaveAttribute('data-job-guard', 'differs')
  await expect(guard).toContainText('These runs do different jobs.')
  await expect(guard).toContainText('A does beat, B does rise')
  await expect(page.locator('[data-comparable]')).toHaveAttribute('data-comparable', 'no')
  await expect(page.locator('[data-fact="job"]')).toHaveAttribute('data-state', 'differs')
  await expect(page.locator('[data-fact="job"]').getByRole('img', { name: 'Differs' })).toBeVisible()
  for (const absent of ['[data-difference]', '[data-no-difference]', '[data-difference-chart]', '[data-overlay]', '[data-side-by-side]', '[data-config-diff]']) await expect(page.locator(absent)).toHaveCount(0)
  // The guard leads: it sits above the facts. Both runs stay one click away, and B can be changed in the rail.
  expect(await page.locator('[data-job-guard]').boundingBox().then((b) => b!.y)).toBeLessThan((await page.locator('[data-facts]').boundingBox())!.y)
  await expect(page.locator('[data-not-compared]').getByRole('link', { name: 'Open A' })).toBeVisible()
  await expect(page.locator('[data-not-compared]').getByRole('link', { name: 'Open B' })).toBeVisible()
  await expect(page.locator('[data-run-picker]').getByRole('link', { name: /as B$/ }).first()).toBeVisible()
  expect(await overflow(page)).toBeLessThanOrEqual(0)
})

test('a run with no recorded job is not paired: the same line, as unknown', async ({ page }) => {
  await runOf(page, WINNERS)
  await compareWith(page, QUIET)
  await expect(page.locator('[data-job-guard]')).toHaveAttribute('data-job-guard', 'unknown')
  await expect(page.locator('[data-job-guard]')).toContainText('not recorded')
  await expect(page.locator('[data-difference], [data-overlay], [data-side-by-side]')).toHaveCount(0)
})

test('no runs, or an address that does not read: how to pick two runs, and no list of runs', async ({ page }) => {
  for (const path of ['/lab/compare', '/lab/compare?runs=not-a-run', '/lab/compare?runs=3f2b8c1e-6d4a-4b7e-9c10-2a5d7e8f9b01,nope']) {
    await page.goto(path)
    await streamed(page)
    await expect(page.getByRole('heading', { level: 1, name: 'Pick two runs' })).toBeVisible()
    await expect(page.locator('[data-run-picker]')).toHaveCount(0)
  }
})

test('a run with no recorded job offers nothing to pair with', async ({ page }) => {
  await runOf(page, QUIET)
  await page.locator('[data-compare-entry]').click()
  await expect(page.getByRole('heading', { level: 1, name: 'No job recorded' })).toBeVisible()
  await expect(page.locator('[data-run-picker]')).toHaveCount(0)
})

test('a thesis offers Compare on two of its runs, of its one job, never all of them', async ({ page }) => {
  await page.goto('/lab')
  await page.getByRole('region', { name: 'Theses', exact: true }).getByRole('link', { name: WINNERS }).first().click()
  // The thesis lists its runs from the run index (FO-5): one job, each run with a box to pick.
  const runs = page.locator('[data-thesis-runs="index"]')
  const boxes = runs.locator('[data-run-row]').getByRole('checkbox')
  await boxes.nth(0).check()
  await expect(runs.locator('[data-compare-tray]')).toContainText('Pick one more')
  await boxes.nth(1).check()
  await expect(runs.locator('[data-compare-tray]')).toContainText('Beat a benchmark · same job')
  await expect(page.getByRole('link', { name: /compare all/i })).toHaveCount(0)
  await runs.locator('[data-compare-link]').click()
  await expect(page.getByRole('heading', { level: 1, name: 'Compare runs' })).toBeVisible()
  // A set asks for its variant before the two are compared.
  await expect(page.getByRole('heading', { name: 'Pick a variant for A' })).toBeVisible()
  await page.getByRole('list', { name: 'Variants' }).getByRole('link', { name: /v002/ }).click()
  await expect(page.locator('[data-comparable]')).toHaveAttribute('data-comparable', 'yes')
  await expect(page.locator('[data-job-guard]')).toHaveCount(0)
})

test('on Free the difference reads the reason the platform served, never a plan lock made up here; the facts stay locked by the plan', async ({ page }) => {
  await page.context().addCookies([{ name: 'model_lab_preview', value: encodeURIComponent('role=investor;plan=free;detail=v2'), url: BASE }])
  await runOf(page, WINNERS)
  await page.locator('[data-compare-entry]').click()
  await page.locator('[data-run-picker]').locator('[data-picker-run]', { hasText: /Set of \d+/ }).getByRole('link', { name: /as B$/ }).click()
  await page.getByRole('list', { name: 'Variants' }).getByRole('link', { name: /v002/ }).click()
  // As the backend withholds Free's durable row, it serves `comparability_not_recorded` for the
  // difference before any plan check: the hero says that, in its own words, and is not evaluated.
  const ahead = page.locator('[data-b-ahead]')
  await expect(ahead).toContainText('Not evaluated')
  await expect(ahead).toContainText('A fact above was not recorded for one run.')
  await expect(ahead).not.toContainText('Locked · plan')
  await expect(ahead).not.toContainText('Not shown on your plan.')
  // The years say the same served reason at their size, never "Being built" for a value that was not worked out.
  const years = page.locator('[data-gap-years-not-evaluated]')
  await expect(years).toContainText('A fact above was not recorded for one run.')
  await expect(page.locator('[data-being-built="compare.gap-years"]')).toHaveCount(0)
  await expect(page.locator('[data-plan-withheld]')).toHaveCount(0)
  // The facts themselves are withheld from Free (Measures): that block is locked with the plan's words.
  await page.goto(`${page.url()}${page.url().includes('?') ? '&' : '?'}tab=measures`)
  await expect(page.locator('[data-plan-withheld]').first()).toContainText('Not shown on your plan.')
  await expect(page.locator('[data-plan-withheld]').first()).not.toContainText(/not recorded/i)
})

test('the picker reads further run-index pages through the local route, with the same rows, and says so when a page fails', async ({ page }) => {
  // `runIndex=paged` serves pages of two, as a long history pages at 25 (BE-4 cursor / next_cursor).
  await page.context().addCookies([{ name: 'model_lab_preview', value: encodeURIComponent('thesis=full;runIndex=paged'), url: BASE }])
  await runOf(page, WINNERS)
  const runA = new URL(page.url()).pathname.split('/').pop()!
  await page.locator('[data-compare-entry]').click()
  await expect(page.getByRole('heading', { level: 1, name: 'Compare runs' })).toBeVisible()
  const picker = page.locator('[data-run-picker]')
  const rows = picker.locator('[data-picker-run]')
  const first = await rows.count()
  expect(first).toBeLessThanOrEqual(2)
  const more = picker.getByRole('button', { name: 'More runs' })
  await expect(more).toBeVisible()
  // A failed page says so in place, with a retry; the rows already listed stay.
  const asked: string[] = []
  page.on('request', (r) => { if (r.url().includes('/api/model-lab/runs?')) asked.push(r.url()) })
  await page.route('**/api/model-lab/runs?**', (route) => route.fulfill({ status: 503, contentType: 'application/json', body: JSON.stringify({ error: 'unavailable' }) }))
  await more.click()
  await expect(picker.locator('[data-more-picks-failed]')).toContainText('This section didn’t load')
  await expect(rows).toHaveCount(first)
  await page.unroute('**/api/model-lab/runs?**')
  await picker.getByRole('button', { name: 'Try again' }).click()
  await expect.poll(() => rows.count()).toBeGreaterThan(first)
  // Every page asked for this job and thesis by its cursor, through the local route only.
  for (const url of asked) {
    const q = new URL(url).searchParams
    expect(q.get('job')).toBe('beat')
    expect(q.get('thesis_id')).toBeTruthy()
    expect(q.get('cursor')).toBeTruthy()
  }
  // Read every page: no run twice, A's single run never offered as B, each row usable as B.
  while (await more.isVisible()) {
    const before = await rows.count()
    await more.click()
    await expect.poll(() => rows.count()).toBeGreaterThan(before)
  }
  await expect(picker.locator('[data-more-picks-end]')).toContainText('Every run of this job is listed.')
  const ids = await rows.evaluateAll((els) => els.map((e) => e.getAttribute('data-picker-run')))
  expect(new Set(ids).size).toBe(ids.length)
  expect(ids.length).toBeGreaterThan(2)
  await expect(picker.locator(`[data-picker-run="${runA}"]`)).toHaveCount(0)
  await expect(rows.last().getByRole('link', { name: /as B$/ })).toHaveAttribute('href', new RegExp(`^/lab/compare\\?runs=${runA}`))
})

// FV-35: the compare page keeps one fold of length on every plan, at the board's two widths, with the lines on the test periods (ENG-1579).
for (const plan of ['free', 'pro', 'internal'] as const) {
  for (const periods of ['left-out', 'missing'] as const) {
    test(`compare on ${plan} stays within 1800 px at 1440 and 1700 px at 390 (periods=${periods})`, async ({ page }) => {
      await page.context().addCookies([{ name: 'model_lab_preview', value: encodeURIComponent(`role=investor;plan=${plan};detail=v2;periods=${periods}`), url: BASE }])
      const set = fixtureId('results:set-1')
      for (const [width, max] of [[1440, 1800], [390, 1700]] as const) {
        await page.setViewportSize({ width, height: 900 })
        await page.goto(`/lab/compare?runs=${set}:v001,${set}:v002`)
        await streamed(page)
        await expect(page.getByRole('heading', { level: 1, name: 'Compare runs' })).toBeVisible()
        await expect(page.locator('[data-side-periods]')).toHaveCount(2)
        await expect(page.locator('[data-periods-differ]')).toHaveCount(periods === 'left-out' ? 1 : 0)
        expect(await pageLength(page, width), `${plan} at ${width}`).toBeLessThanOrEqual(max)
      }
    })
  }
}

test('a side card with no points ahead says the variant\'s served reason, as the variants grid does', async ({ page }) => {
  // Quiet's set of 6 serves no points ahead for some variants (a cash benchmark): the grid says "Not calculated".
  await page.goto('/lab')
  await openByAddress(page, page.getByRole('region', { name: 'Theses', exact: true }).getByRole('link', { name: QUIET }).first(), THESIS_ADDRESS)
  await openByAddress(page, page.getByRole('link', { name: 'Open set of 6 variants' }), RUN_ADDRESS)
  await expect(page.locator('[data-run-report="overview"]')).toBeVisible()
  const testId = new URL(page.url()).pathname.split('/').pop()
  await page.locator('[data-variants-link]').click()
  const gaps = page.locator('[data-setting-grid] [data-grid-cell]:not([data-grid-cell="empty"])', { has: page.locator('[data-grid-points] [data-missing-value]') })
  await expect(gaps.first()).toBeVisible()
  const ids = await gaps.evaluateAll((cells) => cells.map((c) => c.getAttribute('data-grid-cell')))
  expect(ids.length).toBeGreaterThanOrEqual(2)
  const word = await gaps.first().locator('[data-grid-points] [data-missing-value]').getAttribute('data-reason')
  expect(word).toBe('Not calculated')

  await page.goto(`/lab/compare?runs=${testId}:${ids[0]},${testId}:${ids[1]}`)
  await streamed(page)
  for (const side of ['A', 'B']) {
    const card = page.locator(`[data-compare-card="${side}"]`)
    await expect(card.locator('[data-missing-value]')).toHaveAttribute('data-reason', word!)
    await expect(card).not.toContainText('Not recorded')
  }
})

// ENG-369: the picker searches as the Runs board does, keeping its runs and its page in the address.
test('the picker searches its runs with the board’s box, and says when nothing matches', async ({ page }) => {
  await runOf(page, WINNERS)
  await page.locator('[data-compare-entry]').click()
  const picker = page.locator('[data-run-picker]')
  await expect(picker.locator('[data-picker-run]').first()).toBeVisible()
  const box = picker.getByLabel('Search runs')
  await box.fill('nothing like this')
  await box.press('Enter')
  await expect(page).toHaveURL(/[?&]q=nothing/)
  // The form opens a page of its own, which comes whole before it is read.
  await streamed(page)
  await expect(page).toHaveURL(/[?&]runs=/)
  await expect(picker.getByRole('heading', { name: 'No runs match' })).toBeVisible()
  await picker.getByLabel('Search runs').fill('2026-02-30')
  await picker.getByLabel('Search runs').press('Enter')
  await expect(page).toHaveURL(/[?&]q=2026-02-30/)
  await streamed(page)
  await expect(picker.locator('[data-run-search-problem]')).toHaveText('Not a date. Write days as 2026-11-28.')
  await expect(picker.locator('[data-picker-run]').first()).toBeVisible()
})

// ENG-373: a year whose compounded return cannot be stated reads its served reason, never a blank.
test('a year with no figure says why', async ({ page }) => {
  await page.context().addCookies([{ name: 'model_lab_preview', value: encodeURIComponent('thesis=full;data=partial'), url: BASE }])
  await runOf(page, WINNERS)
  await page.locator('[data-compare-entry]').click()
  await page.locator('[data-run-picker] [data-picker-run]').filter({ hasNotText: /Set of \d+/ }).getByRole('link', { name: /as B$/ }).first().click()
  await streamed(page)
  const first = page.locator('[data-gap-years] [data-gap-year]').first()
  await expect(first.locator('[data-missing-value]')).toHaveAttribute('data-reason', 'Not calculated')
})

/** The compared pair with one run from before the inputs changed (`tables`), or with other families chosen (`families`). */
async function withInputs(page: Page, inputs: 'tables' | 'families') {
  await page.context().addCookies([{ name: 'model_lab_preview', value: encodeURIComponent(`thesis=full;inputs=${inputs}`), url: BASE }])
  await runOf(page, WINNERS)
  await page.locator('[data-compare-entry]').click()
  await page.locator('[data-run-picker] [data-picker-run]').filter({ hasNotText: /Set of \d+/ }).getByRole('link', { name: /as B$/ }).first().click()
  await streamed(page)
  return page.locator('[data-config-diff] tbody tr').filter({ has: page.getByRole('rowheader', { name: 'Inputs', exact: true }) })
}

test('two runs with other inputs say so in plain words, one input to a line, and fit every width', async ({ page }) => {
  const row = await withInputs(page, 'tables')
  const sides = row.locator('[data-changed-inputs]')
  await expect(sides).toHaveCount(2)
  await expect(sides.nth(0).getByRole('listitem')).toHaveText(['Slope of the 200-day average, in price units', 'Shares traded a day, 20-day average'])
  await expect(sides.nth(1).getByRole('listitem')).toHaveText(['Slope of the 200-day average, as a share of its level', 'Rank against other stocks by average money traded over 20 days'])
  // The longest row the backend can name: one side alone took two families more.
  const long = await withInputs(page, 'families')
  await expect(long.getByRole('cell').first()).toHaveText('No other inputs')
  await expect(long.getByRole('listitem')).toHaveCount(6)
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 844 })
    expect(await overflow(page), `${width}px`).toBeLessThanOrEqual(0)
    const cut = await page.locator('[data-config-diff] tbody :is(th, td)').evaluateAll((cells) => cells.filter((c) => c.scrollWidth > c.clientWidth + 1).map((c) => c.textContent))
    expect(cut, `${width}px`).toEqual([])
    // No word is broken in the middle: each is drawn on one line.
    const broken = await page.locator('[data-config-diff] tbody :is(th, td)').evaluateAll((cells) => cells.flatMap((cell) => {
      const texts = document.createTreeWalker(cell, NodeFilter.SHOW_TEXT)
      const words: string[] = []
      for (let node = texts.nextNode(); node; node = texts.nextNode()) for (const word of node.textContent!.matchAll(/[^\s-]+/g)) {
        const range = document.createRange()
        range.setStart(node, word.index)
        range.setEnd(node, word.index + word[0].length)
        if (new Set([...range.getClientRects()].map((r) => Math.round(r.top))).size > 1) words.push(word[0])
      }
      return words
    }))
    expect(broken, `${width}px`).toEqual([])
  }
})

/** Every name finance-backend can put in a row of "What changed" (`config_diff`): the settings of its export, a model's own setting by its key, then its own four rows. */
const SETTING_NAMES = [
  ...(CAPABILITIES_V1 as { sections: { settings: { label: string }[] }[] }).sections.flatMap((s) => s.settings.map((x) => x.label)),
  'gbm.learning_rate', 'Assets', 'Inputs', 'Learning days whose outcome falls in the test', 'Calculation engines',
]

test('the name of a setting never runs over the values beside it, whatever setting differs', async ({ page }) => {
  expect(SETTING_NAMES).toEqual(expect.arrayContaining(['Regularisation strength', 'Calibrate probabilities', 'Benchmark']))
  const row = await withInputs(page, 'tables')
  // The table is still one for a screen reader when a phone lays its rows out in another way.
  const table = page.locator('[data-config-diff]')
  for (const width of [320, 360, 390, 639, 640, 768, 1440]) {
    await page.setViewportSize({ width, height: 844 })
    await expect(table.getByRole('columnheader')).toHaveText(['Setting', 'A', 'B'])
    const over = await row.evaluate((tr, names) => {
      const header = tr.querySelector('th')!
      const served = header.textContent
      const cells = [...tr.querySelectorAll('td')].map((cell) => cell.getBoundingClientRect())
      const right = tr.getBoundingClientRect().right
      const found = names.filter((name) => {
        header.textContent = name
        const text = document.createRange()
        text.selectNodeContents(header)
        const values = [...tr.querySelectorAll('td')].map((cell) => cell.getBoundingClientRect())
        return [...text.getClientRects()].some((line) => line.right > right + 0.5
          || values.some((v) => line.right > v.left + 0.5 && line.left < v.right - 0.5 && line.bottom > v.top + 0.5 && line.top < v.bottom - 0.5))
      })
      header.textContent = served
      return { found, sideBySide: Math.abs(cells[0].top - cells[1].top) < 1 && cells[0].right <= cells[1].left + 0.5 }
    }, SETTING_NAMES)
    expect(over, `${width}px`).toEqual({ found: [], sideBySide: true })
  }
})

test('two runs calculated by other engine versions say so in plain words, and keep their difference (ENG-1567)', async ({ page }) => {
  const compared = async (engines: string) => {
    await page.context().addCookies([{ name: 'model_lab_preview', value: encodeURIComponent(`thesis=full;engines=${engines}`), url: BASE }])
    await runOf(page, WINNERS)
    await page.locator('[data-compare-entry]').click()
    await page.locator('[data-run-picker] [data-picker-run]').filter({ hasNotText: /Set of \d+/ }).getByRole('link', { name: /as B$/ }).first().click()
    await streamed(page)
    return page.locator('[data-config-diff] tbody tr').filter({ has: page.locator('[data-engines-note]') })
  }
  const row = await compared('differ')
  await expect(row.getByRole('rowheader')).toHaveText('Calculation enginesCan change the numbers on its own.')
  await expect(row.locator('[data-changed-engines]').nth(0).getByRole('listitem')).toHaveText([/^Backtest engine version 8a703b6a4df0$/, /^Model engine version 067f1a29f439$/, /^Run engine version 9478cc07ab31$/])
  await expect(row.locator('[data-changed-engines]').nth(1).getByRole('listitem')).toHaveCount(3)
  // Every name the platform serves has plain words: a repository's name never reaches the reader.
  await expect(row).not.toContainText('finance-')
  await expect(page.locator('[data-gap-years]').first()).toBeVisible()
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 844 })
    expect(await overflow(page), `${width}px`).toBeLessThanOrEqual(0)
    const cut = await page.locator('[data-config-diff] tbody :is(th, td)').evaluateAll((cells) => cells.filter((c) => c.scrollWidth > c.clientWidth + 1).map((c) => c.textContent))
    expect(cut, `${width}px`).toEqual([])
  }
  const one = await compared('not-recorded')
  // In words, not in a tip: a run that recorded no engine is not the same as the other.
  await expect(one.getByRole('cell').nth(0)).toHaveText('A, Calculation engines: Not recorded')
  await expect(one.getByRole('cell').nth(1).getByRole('listitem')).toHaveText([/^Backtest engine/, /^Model engine/, /^Run engine/, /^Rules engine/])
})
