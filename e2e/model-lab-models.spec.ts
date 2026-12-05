import { expect, test, type Page } from '@playwright/test'

/*
 * Models, a panel built from member 1, and Ratings vs models on the fixtures
 * (MODEL_LAB_FIXTURES=true), as the round-3 Models, PanelBuild, PanelToday and RatingsVsModels
 * boards draw them. Who can join is BE-42 (`join=on|off|absent`); models are internal-only on
 * main (`models=locked` answers 403 as main does below the internal plan).
 */

const BASE = process.env.PLAYWRIGHT_BASE_URL?.trim() || 'http://localhost:3100'

async function preview(page: Page, state: string) {
  await page.context().addCookies([{ name: 'model_lab_preview', value: encodeURIComponent(state), url: BASE }])
}

test.beforeEach(async ({ page }) => {
  await page.route('**/api/analytics/event', (route) => route.fulfill({ status: 204 }))
})

test('models group by job, each with its question, its own table and a panel row', async ({ page }) => {
  await page.goto('/lab/models')
  await expect(page.getByRole('heading', { name: 'Models', level: 1 })).toBeVisible()
  await expect(page.locator('[data-job-group]')).toHaveCount(2)
  await expect(page.locator('[data-job-group="beat"]')).toContainText('Will it do better than the benchmark?')
  // Live slots are not served: the card stays in place as Being built.
  await expect(page.locator('[data-board-element="models.live-slots"]')).toContainText('Being built')
  const runs = page.locator('[data-board-element="models.how-runs"]')
  await expect(runs).toContainText('Kept')
  await expect(runs).toContainText('Available')
  // Each job has a panel row from who can join, with a way to build one.
  await expect(page.locator('[data-job-group="beat"] [data-panel-row]')).toContainText(/2 models can join · My list · 6 stocks · 10 trading days/)
  await expect(page.locator('[data-job-group="beat"] [data-panel-row]').getByRole('link', { name: 'Build panel' })).toHaveAttribute('href', /\/lab\/models\/panel\?model=/)
  // Today is not served: Being built in every row, never a sample figure.
  const rows = page.locator('[data-model-row]')
  await expect(rows).toHaveCount(3)
  await expect(page.locator('[data-board-element="models.today"]')).toHaveCount(3)
  await expect(page.locator('[data-model-row]').first()).not.toContainText(/in, of/)
})

test('a model whose own run is the thesis line shows its result in percent, as served', async ({ page }) => {
  await page.goto('/lab/models')
  // The rise model's run is its thesis's latest single run: +9.1% vs SPY +8.2% (served in percent, never ×100).
  const rise = page.locator('[data-job-group="rise"] [data-model-result]')
  await expect(rise).toContainText('+9.1%')
  await expect(rise).toContainText('vs SPY +8.2%')
  await expect(rise).not.toContainText('910')
  // The beat models were kept from a set or an older run: their result is not borrowed from another run.
  await expect(page.locator('[data-job-group="beat"] [data-board-element="models.result"][data-being-built]')).toHaveCount(2)
})

test('search narrows the models by statement or stock, and the job filter keeps it', async ({ page }) => {
  await page.goto('/lab/models')
  await page.getByRole('searchbox', { name: 'Search models or stocks' }).fill('INTC')
  await expect(page).toHaveURL(/q=INTC/)
  await expect(page.locator('[data-model-row]')).toHaveCount(1)
  await page.getByRole('radiogroup', { name: 'Job' }).getByRole('radio', { name: 'Go up' }).click()
  await expect(page).toHaveURL(/job=rise/)
  await expect(page).toHaveURL(/q=INTC/)
  await expect(page.locator('[data-job-group]')).toHaveCount(1)
})

test('our ratings list the four ratings and link to Ratings vs models', async ({ page }) => {
  await page.goto('/lab/models')
  const ratings = page.locator('[data-our-ratings]')
  for (const name of ['Long term', 'Short term', 'Research score', 'Income']) await expect(ratings).toContainText(name)
  await expect(ratings.getByRole('button', { name: 'Load' }).first()).toBeDisabled()
  await ratings.getByRole('link', { name: 'Ratings vs models' }).click()
  await expect(page.getByRole('heading', { name: 'Ratings vs models', level: 1 })).toBeVisible()
  await expect(page.getByRole('navigation', { name: 'Path' }).getByRole('link', { name: 'Models' })).toHaveAttribute('href', '/lab/models')
})

test('a model card opens from its row', async ({ page }) => {
  await page.goto('/lab/models')
  await page.locator('[data-model-row]').first().getByRole('link').first().click()
  await expect(page.locator('[data-model-card]')).toBeVisible()
})

test('with no kept model the page links to a new thesis', async ({ page }) => {
  await preview(page, 'account=empty')
  await page.goto('/lab/models')
  await expect(page.getByRole('heading', { name: 'No models yet' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'New thesis' }).last()).toHaveAttribute('href', '/lab/new')
  await expect(page.locator('[data-job-group]')).toHaveCount(0)
})

test('below the internal plan models are locked, as main refuses them (403)', async ({ page }) => {
  await preview(page, 'models=locked')
  for (const url of ['/lab/models', '/lab/models/ratings', '/lab/models/panel']) {
    await page.goto(url)
    await expect(page.getByRole('heading', { name: 'Models stay internal' })).toBeVisible()
    await expect(page.locator('[data-model-row]')).toHaveCount(0)
  }
})

test.describe('a panel from member 1', () => {
  test('who can join reads the served rows: member 1, one that joins, one refused', async ({ page }) => {
    await page.goto('/lab/models')
    await page.locator('[data-job-group="beat"] [data-panel-row]').getByRole('link', { name: 'Build panel' }).click()
    await expect(page.getByRole('heading', { name: 'New panel', level: 1 })).toBeVisible()
    await expect(page.getByRole('navigation', { name: 'Path' }).getByRole('link', { name: 'Models' })).toHaveAttribute('href', '/lab/models')
    const table = page.locator('[data-who-can-join]')
    await expect(table.locator('[data-join-chip="job"]')).toContainText('Beat a benchmark')
    await expect(table.locator('[data-join-chip="horizon"]')).toContainText('10 trading days')
    await expect(table.locator('[data-join-row]')).toHaveCount(3)
    await expect(table.locator('[data-join-row]').first()).toContainText('Member 1')
    await expect(table.locator('[data-joins="yes"]')).toHaveCount(2)
    await expect(table.locator('[data-joins="no"]')).toContainText('Other job, other stocks, 5 trading days')
    // Nothing can be saved yet.
    await expect(page.getByRole('button', { name: 'Save draft' })).toBeDisabled()
    await expect(page.getByRole('button', { name: 'Switch on' })).toBeDisabled()
    await expect(page.locator('[data-member="2"]')).toContainText('1 kept model can join')
  })

  test('with the flag off (production today) who can join is Being built in place', async ({ page }) => {
    await preview(page, 'join=off')
    await page.goto('/lab/models')
    await expect(page.locator('[data-job-group="beat"] [data-panel-row]')).toContainText('Being built')
    await page.locator('[data-job-group="beat"] [data-panel-row]').getByRole('link', { name: 'Build panel' }).click()
    const who = page.locator('[data-board-element="panel-build.who-can-join"]')
    await expect(who).toHaveAttribute('data-being-built', 'panel-build.who-can-join')
    await expect(page.locator('[data-join-row]')).toHaveCount(0)
    await page.getByRole('radiogroup', { name: 'Panel view' }).getByRole('radio', { name: 'Today' }).click()
    await expect(page.locator('[data-board-element="panel-today.today-preview"]')).toHaveAttribute('data-being-built', 'panel-today.today-preview')
  })

  test('an older backend without the route (404) reads the same as the flag off', async ({ page }) => {
    await preview(page, 'join=absent')
    await page.goto('/lab/models')
    await expect(page.locator('[data-job-group="beat"] [data-panel-row]')).toContainText('Being built')
    await expect(page.locator('[data-model-row]')).toHaveCount(3)
  })

  test('today is a preview of member 1’s stocks: calls Being built, no second member, no rule set', async ({ page }) => {
    await page.goto('/lab/models')
    await page.locator('[data-job-group="beat"] [data-panel-row]').getByRole('link', { name: 'Build panel' }).click()
    await page.getByRole('radiogroup', { name: 'Panel view' }).getByRole('radio', { name: 'Today' }).click()
    await expect(page).toHaveURL(/view=today/)
    const rows = page.locator('[data-preview-row]')
    await expect(rows).toHaveCount(6)
    await expect(rows.first()).toContainText('No member')
    await expect(rows.first()).toContainText('Not set')
    await expect(rows.first()).toContainText('Being built')
    await expect(page.locator('[data-board-element="panel-today.past-days"]')).toContainText('Being built')
    await page.getByRole('link', { name: 'Edit draft' }).click()
    await expect(page.locator('[data-who-can-join]')).toBeVisible()
  })
})

test.describe('ratings vs models', () => {
  test('the fixtures draw every chart; the switches change the rating and the window', async ({ page }) => {
    await page.goto('/lab/models/ratings')
    for (const id of ['ratings.today-ranked', 'ratings.afterwards', 'ratings.luck', 'ratings.agreement', 'ratings.learned']) {
      await expect(page.locator(`[data-board-element="${id}"]`)).not.toHaveAttribute('data-being-built', /.*/)
    }
    await expect(page.locator('[data-quadrant="Both liked"]')).toContainText('+0.6 pts')
    await page.getByRole('radiogroup', { name: 'Afterwards' }).getByRole('radio', { name: '3 months' }).click()
    await expect(page).toHaveURL(/window=3m/)
    await expect(page.locator('[data-quadrant="Both liked"]')).toContainText('+1.4 pts')
    await page.getByRole('radiogroup', { name: 'Rating' }).getByRole('radio', { name: 'Short term' }).click()
    await expect(page).toHaveURL(/rating=shortTerm/)
    await expect(page.locator('[data-learned="Momentum"]')).toBeVisible()
  })
})
