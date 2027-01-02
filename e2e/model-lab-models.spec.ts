import { expect, test, type Page } from './fixtures/test'
import { inOwnWorld } from './fixtures/own-world'

/*
 * Models, a panel built from member 1, and Ratings vs models on the fixtures
 * (MODEL_LAB_FIXTURES=true), as the round-3 Models, PanelBuild, PanelToday and RatingsVsModels
 * boards draw them. Who can join is BE-42 (`join=on|off|absent`); models are internal-only on
 * main (`models=locked` answers 403 as main does below the internal plan).
 */

const BASE = process.env.PLAYWRIGHT_BASE_URL?.trim() || 'http://localhost:3100'

async function preview(page: Page, state: string) {
  await page.context().addCookies([{ name: 'model_lab_preview', value: encodeURIComponent(inOwnWorld(state)), url: BASE }])
}

// A model that one test proposes is in that test's own world.
test.beforeEach(({ page }) => preview(page, ''))

test.beforeEach(async ({ page }) => {
  await page.route('**/api/analytics/event', (route) => route.fulfill({ status: 204 }))
})

test('models group by job, each with its question, its own table and a panel row', async ({ page }) => {
  await page.goto('/lab/models')
  await expect(page.getByRole('heading', { name: 'Models', level: 1 })).toBeVisible()
  await expect(page.locator('[data-job-group]')).toHaveCount(2)
  await expect(page.locator('[data-job-group="beat"]')).toContainText('Will it do better than the benchmark?')
  // Live slots, drawn from made-up facts in the fixtures (FV-37): the pro plan's 3 slots.
  await expect(page.locator('[data-board-element="models.live-slots"]')).toContainText('Live slots')
  await expect(page.locator('[data-board-element="models.live-slots"]')).toContainText('0 of 3 used')
  await expect(page.locator('[data-slot]')).toHaveCount(3)
  const runs = page.locator('[data-board-element="models.how-runs"]')
  await expect(runs).toContainText('Kept')
  await expect(runs).toContainText('Available')
  // Each job has a panel row from who can join, with a way to build one.
  await expect(page.locator('[data-job-group="beat"] [data-panel-row]')).toContainText(/2 models can join · My list · 6 stocks · 10 trading days/)
  await expect(page.locator('[data-job-group="beat"] [data-panel-row]').getByRole('link', { name: 'Build panel' })).toHaveAttribute('href', /\/lab\/models\/panel\?model=/)
  // Today, drawn from made-up facts: "N in, of M", its bar and the calls behind it.
  const rows = page.locator('[data-model-row]')
  await expect(rows).toHaveCount(3)
  await expect(page.locator('[data-today]')).toHaveCount(3)
  const today = page.locator('[data-job-group="beat"] [data-today]').first()
  await expect(today).toContainText(/\d+in, of 6/)
  await today.getByText('See calls').click()
  await expect(today).toContainText('AAPL')
})

test('production today (daily off): Live slots and Today stay in place as Being built, never a sample figure', async ({ page }) => {
  await preview(page, 'daily=off;join=off')
  await page.goto('/lab/models')
  await expect(page.locator('[data-board-element="models.live-slots"]')).toHaveAttribute('data-being-built', 'models.live-slots')
  await expect(page.locator('[data-slot]')).toHaveCount(0)
  await expect(page.locator('[data-today]')).toHaveCount(0)
  await expect(page.locator('[data-board-element="models.today"][data-being-built]')).toHaveCount(3)
  await expect(page.locator('[data-model-row]').first()).not.toContainText(/in, of/)
})

test('the board lineup: a beat model on its own run shows points ahead, a gain-before-loss model its wins and losses', async ({ page }) => {
  await preview(page, 'lineup=board')
  await page.goto('/lab/models')
  // The thesis line serves excess_points; it is drawn as points, never ×100.
  const beat = page.locator('[data-model-row]').filter({ hasText: 'Recent winners beat SPY' }).locator('[data-model-result]')
  await expect(beat).toContainText('+3.6 pts')
  await expect(beat).not.toContainText('360')
  const barrier = page.locator('[data-job-group="barrier"]')
  await expect(barrier.locator('[data-outcomes]')).toContainText('Wins and losses')
  await expect(barrier.locator('[data-today]')).toContainText('NVDA only')
  await preview(page, 'lineup=board;daily=off')
  await page.reload()
  await expect(page.locator('[data-outcomes]')).toHaveCount(0)
  await expect(page.locator('[data-job-group="barrier"] [data-board-element="models.outcomes"]')).toHaveAttribute('data-being-built', 'models.outcomes')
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
  await expect(page.getByRole('link', { name: 'New thesis' }).last()).toHaveAttribute('href', '/lab/new/money')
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
    await expect(page.getByRole('heading', { name: 'Unsaved panel', level: 1 })).toBeVisible()
    await expect(page.getByRole('navigation', { name: 'Path' }).getByRole('link', { name: 'Models' })).toHaveAttribute('href', '/lab/models')
    const table = page.locator('[data-who-can-join]')
    await expect(table.locator('[data-join-chip="job"]')).toContainText('Beat a benchmark')
    await expect(table.locator('[data-join-chip="horizon"]')).toContainText('10 trading days')
    await expect(table.locator('[data-join-row]')).toHaveCount(3)
    await expect(table.locator('[data-join-row]').first()).toContainText('Member 1')
    await expect(table.locator('[data-joins="yes"]')).toHaveCount(2)
    await expect(table.locator('[data-joins="no"]')).toContainText('Other job, other stocks')
    // Nothing can be saved yet.
    await expect(page.getByRole('button', { name: 'Save draft' })).toBeDisabled()
    await expect(page.getByRole('button', { name: 'Switch on' })).toBeDisabled()
    await expect(page.locator('[data-member="2"]')).toContainText('1 kept model can join')
  })

  test('an older backend that answers not_yet: who can join is Being built in place', async ({ page }) => {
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

  test('an older backend without the route (404) reads the same', async ({ page }) => {
    await preview(page, 'join=absent')
    await page.goto('/lab/models')
    await expect(page.locator('[data-job-group="beat"] [data-panel-row]')).toContainText('Being built')
    await expect(page.locator('[data-model-row]')).toHaveCount(3)
  })

  test('today is a preview of member 1’s stocks: its calls and agreement drawn, no second member, no rule set', async ({ page }) => {
    await page.goto('/lab/models')
    await page.locator('[data-job-group="beat"] [data-panel-row]').getByRole('link', { name: 'Build panel' }).click()
    await page.getByRole('radiogroup', { name: 'Panel view' }).getByRole('radio', { name: 'Today' }).click()
    await expect(page).toHaveURL(/view=today/)
    const rows = page.locator('[data-preview-row]')
    await expect(rows).toHaveCount(6)
    await expect(rows.first()).toContainText('No member')
    await expect(rows.first()).toContainText('Not set')
    await expect(rows.locator('[data-call]')).toHaveCount(6)
    await expect(rows.first()).toContainText(/0\.\d\d/)
    await expect(rows.first()).toContainText(/of 2/)
    await expect(page.locator('[data-member-today]')).toContainText('In')
    await expect(page.locator('[data-member-today]')).toContainText('Out')
    await expect(page.locator('[data-past-days] [data-share]')).toHaveCount(6)
    await page.getByRole('link', { name: 'Edit draft' }).click()
    await expect(page.locator('[data-who-can-join]')).toBeVisible()
  })

  test('production today (daily off): member 1’s calls and past days are Being built in place', async ({ page }) => {
    await preview(page, 'daily=off')
    await page.goto('/lab/models')
    await page.locator('[data-job-group="beat"] [data-panel-row]').getByRole('link', { name: 'Build panel' }).click()
    await page.getByRole('radiogroup', { name: 'Panel view' }).getByRole('radio', { name: 'Today' }).click()
    const rows = page.locator('[data-preview-row]')
    await expect(rows).toHaveCount(6)
    await expect(rows.locator('[data-call]')).toHaveCount(0)
    await expect(rows.first()).toContainText('Being built')
    await expect(page.locator('[data-member-today]')).toHaveCount(0)
    await expect(page.locator('[data-board-element="panel-today.past-days"]')).toHaveAttribute('data-being-built', 'panel-today.past-days')
  })
})

test.describe('ratings vs models', () => {
  test('the fixtures draw every chart; the switches change the rating and the window', async ({ page }) => {
    await preview(page, 'plan=internal')
    await page.goto('/lab/models/ratings')
    await expect(page.locator('[data-luck-locked]')).toHaveCount(0)
    for (const id of ['ratings.today-ranked', 'ratings.afterwards', 'ratings.luck', 'ratings.agreement', 'ratings.learned']) {
      await expect(page.locator(`[data-board-element="${id}"]`).filter({ visible: true })).not.toHaveAttribute('data-being-built', /.*/)
    }
    await expect(page.locator('[data-quadrant="Both liked"]')).toContainText('+0.6 pts')
    await page.getByRole('radiogroup', { name: 'Afterwards' }).getByRole('radio', { name: '3 months' }).click()
    await expect(page).toHaveURL(/window=3m/)
    await expect(page.locator('[data-quadrant="Both liked"]')).toContainText('+1.4 pts')
    await page.getByRole('radiogroup', { name: 'Rating' }).getByRole('radio', { name: 'Short term' }).click()
    await expect(page).toHaveURL(/rating=shortTerm/)
    await expect(page.locator('[data-learned="Momentum"]')).toBeVisible()
  })

  for (const plan of ['pro', 'free'] as const) {
    test(`on the ${plan} plan "More than luck?" is locked, as main gates it to the internal plan`, async ({ page }) => {
      await preview(page, `plan=${plan}`)
      await page.goto('/lab/models/ratings')
      const luck = page.locator('[data-luck-locked]')
      await expect(luck).toBeVisible()
      await expect(luck).toContainText('More than luck?')
      await expect(luck).toContainText('Locked · plan')
      await expect(luck).not.toContainText('%')
      await expect(page.locator('[data-board-element="ratings.today-ranked"]').filter({ visible: true })).toBeVisible()
    })
  }

  test('the model options can be told apart', async ({ page }) => {
    await page.goto('/lab/models/ratings')
    const options = page.getByRole('radiogroup', { name: 'Model' }).getByRole('radio')
    // The page streams in behind its loading state: wait until at least two options are drawn before reading them.
    await expect(options.nth(1)).toBeVisible()
    const names = await options.allTextContents()
    expect(names.length).toBeGreaterThan(1)
    expect(new Set(names).size).toBe(names.length)
  })

  test('production today (daily off): no chart label sits over an empty block', async ({ page }) => {
    await preview(page, 'daily=off')
    await page.goto('/lab/models/ratings')
    for (const id of ['ratings.today-ranked', 'ratings.afterwards', 'ratings.agreement']) {
      await expect(page.locator(`[data-board-element="${id}"]`)).toHaveAttribute('data-being-built', id)
    }
    await expect(page.getByRole('radiogroup', { name: 'Afterwards' })).toHaveCount(0)
    for (const label of ['Bold', 'Fixed weights', 'Monthly', 'Fitted']) await expect(page.getByText(label, { exact: true })).toHaveCount(0)
  })
})
