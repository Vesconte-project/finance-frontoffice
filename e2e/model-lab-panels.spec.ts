import { expect, test, type Page } from '@playwright/test'

/*
 * The Model Lab panels on their synthetic fixtures (MODEL_LAB_FIXTURES=true):
 * /lab/panels, /lab/panels/new and every block of the one-page /lab/panels/[id].
 * Panels have no backend route yet (finance-backend docs/api-contract.json), so they
 * are reachable by direct link only and the Lab's tab row has no Panels item.
 * The fixture "panels" state picks the scenario: some (default), many, long,
 * none, empty-library, fail, tabs-fail or few-days (lib/model-lab/fixtures/panels.ts).
 */

const BASE = process.env.PLAYWRIGHT_BASE_URL?.trim() || 'http://localhost:3100'

/** Puts the Model Lab into a fixture state, encoded as the States switcher writes it. */
async function scenario(page: Page, state: string) {
  await page.context().addCookies([{ name: 'model_lab_preview', value: encodeURIComponent(state), url: BASE }])
}

async function openCore(page: Page) {
  await page.goto('/lab/panels')
  const href = await page.locator('a[href^="/lab/panels/"]:not([href$="/new"])').filter({ hasText: 'Core panel' }).first().getAttribute('href')
  await page.goto(href!)
  await expect(page.getByRole('heading', { name: 'Core panel', level: 1 })).toBeVisible()
}

/** One block of the panel page, by its heading. */
const block = (page: Page, name: string) => page.getByRole('region', { name, exact: true })

const noSideScroll = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)

test.beforeEach(async ({ page }) => {
  await page.route('**/api/analytics/event', (route) => route.fulfill({ status: 204 }))
})

test.describe('the list', () => {
  test('names each panel’s rule, models, stocks and whether it is scheduled', async ({ page }) => {
    await page.goto('/lab/panels')
    await expect(page.getByRole('heading', { name: 'Panels', level: 1 })).toBeVisible()
    // No backend serves panels yet: nothing outside this page lists Panels (plan decision 8), and there is no Lab-wide row (FV-32).
    await expect(page.getByRole('navigation', { name: 'Model Lab' })).toHaveCount(0)
    await expect(page.getByRole('navigation', { name: 'Path' }).getByRole('link', { name: 'Model Lab' })).toHaveAttribute('href', '/lab')
    const card = page.locator('a[href^="/lab/panels/"]').filter({ hasText: 'Core panel' })
    await expect(card.getByRole('img', { name: '3 of 4 models needed' })).toBeVisible()
    await expect(card.getByRole('list', { name: '4 models' }).getByRole('listitem')).toHaveCount(4)
    await expect(card.getByRole('list', { name: '6 stocks' })).toContainText('AAPL')
    await expect(card.getByText('Scheduled')).toBeVisible()
    // The fixture world is shared by the run: another spec may have added a panel.
    await expect(page.getByRole('heading', { name: /^\d+ panels? · \d+ scheduled$/, level: 2 })).toBeVisible()
  })

  test('a dozen panels and long names stay inside a 320 px screen', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 568 })
    await scenario(page, 'panels=many')
    await page.goto('/lab/panels')
    // A dozen or more: the scenario adds eleven to the account's own panels.
    expect(await page.locator('a[href^="/lab/panels/"]:not([href$="/new"])').count()).toBeGreaterThanOrEqual(12)
    expect(await noSideScroll(page)).toBeLessThanOrEqual(0)
    await scenario(page, 'panels=long')
    await page.goto('/lab/panels')
    await expect(page.getByRole('heading', { name: 'Large-cap quality compounders, a falling-market specialist and earnings drift' })).toBeVisible()
    await expect(page.getByRole('list', { name: '14 stocks' }).getByText('+6')).toBeVisible()
    expect(await noSideScroll(page)).toBeLessThanOrEqual(0)
  })

  test('an empty list is the catalog’s inline state, and leads to the builder or to a first test', async ({ page }) => {
    await scenario(page, 'panels=none')
    await page.goto('/lab/panels')
    const empty = page.locator('[data-prompt-panel]')
    await expect(empty).toHaveAttribute('data-surface', 'inline')
    await expect(empty.getByRole('heading', { name: 'No panels yet', level: 3 })).toBeVisible()
    await expect(empty.getByRole('link', { name: 'Build a panel' })).toHaveAttribute('href', '/lab/panels/new')
    await scenario(page, 'account=empty')
    await page.goto('/lab/panels')
    await expect(page.locator('[data-prompt-panel]').getByRole('link', { name: 'Test a thesis' })).toHaveAttribute('href', '/lab/new')
  })

  test('a list that fails is a page state with a retry', async ({ page }) => {
    await scenario(page, 'panels=fail')
    await page.goto('/lab/panels')
    await expect(page.getByRole('heading', { name: 'This page didn’t load', level: 1 })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Try again' })).toBeEnabled()
  })
})

test.describe('the builder', () => {
  test('shows where each model is skilled and whether the chosen ones cover each other', async ({ page }) => {
    await page.goto('/lab/panels/new')
    const models = page.getByRole('list', { name: 'Tested models' })
    const winners = models.getByRole('button', { name: /Winners keep winning/ })
    await expect(winners.getByRole('img', { name: 'Calm: 60%' })).toBeVisible()
    await expect(page.getByText('Hit rate on days like this').first()).toBeVisible()
    await expect(page.getByText('What these models cover')).toHaveCount(0)
    await winners.click()
    await expect(winners).toHaveAttribute('aria-pressed', 'true')
    await models.getByRole('button', { name: /Quiet stocks fall less/ }).click()
    await expect(page.getByText('What these models cover')).toBeVisible()
    await expect(page.getByRole('img', { name: /^Falling market: Winners keep winning 44%, Quiet stocks fall less 64%$/ })).toBeVisible()
    // Agreement needed stops at the number of models chosen.
    const more = page.getByRole('button', { name: 'Agreement needed: one more' })
    await expect(page.getByRole('img', { name: '2 of 2 models needed' })).toBeVisible()
    await expect(more).toBeDisabled()
    await page.getByRole('button', { name: 'Agreement needed: one fewer' }).click()
    await expect(page.getByRole('img', { name: '1 of 2 models needed' })).toBeVisible()
    await page.getByRole('radiogroup', { name: 'How the models combine' }).getByRole('radio', { name: 'Specialists' }).click()
    await expect(page.getByText('Follow the models with a good record in today’s conditions.')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Agreement needed: one more' })).toHaveCount(0)
  })

  test('at 320 px the condition names over the skill columns stay whole words', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 568 })
    const runs = (await (await page.request.get('/api/model-lab/library')).json()).models.slice(0, 2).map((m: { runId: string }) => m.runId)
    await page.goto(`/lab/panels/new?models=${runs.join(',')}`)
    const head = page.locator('[class*="skillHeadBox"] > span > span').first()
    await head.scrollIntoViewIfNeeded()
    // Every word of every name sits on one line: no name breaks inside a word ("Trend-ing", "volatil-ity").
    const split = await page.evaluate(() => {
      const broken: string[] = []
      for (const name of document.querySelectorAll('[class*="skillHeadBox"] > span > span')) {
        const text = name.firstChild
        if (!text || text.nodeType !== Node.TEXT_NODE) continue
        const value = text.textContent ?? ''
        let at = 0
        for (const word of value.split(' ')) {
          const range = document.createRange()
          range.setStart(text, at)
          range.setEnd(text, at + word.length)
          const tops = new Set([...range.getClientRects()].map((r) => Math.round(r.top)))
          if (tops.size > 1) broken.push(word)
          at += word.length + 1
        }
      }
      return broken
    })
    expect(split).toEqual([])
    // Staggered names never touch: on each line, a name ends before the next one starts.
    const overlaps = await page.evaluate(() => {
      const boxes = [...document.querySelectorAll('[class*="skillHeadBox"] > span > span')].map((el) => {
        const range = document.createRange()
        range.selectNodeContents(el)
        return range.getBoundingClientRect()
      })
      return boxes.filter((a, i) => boxes.some((b, j) => j > i && Math.abs(a.top - b.top) < 2 && a.right > b.left - 4 && b.right > a.left - 4)).length
    })
    expect(overlaps).toBe(0)
    expect(await noSideScroll(page)).toBeLessThanOrEqual(0)
  })

  test('a failed create says so in a dialog and keeps the choices', async ({ page }) => {
    const runs = (await (await page.request.get('/api/model-lab/library')).json()).models.slice(0, 2).map((m: { runId: string }) => m.runId)
    await page.goto(`/lab/panels/new?models=${runs.join(',')}`)
    await page.getByLabel('Panel name').fill('Failing panel')
    await page.route('**/api/model-lab/panels', (route) => (route.request().method() === 'POST' ? route.fulfill({ status: 503, contentType: 'application/json', body: '{}' }) : route.continue()))
    const create = page.getByRole('button', { name: 'Create panel' })
    await expect(create).toBeEnabled()
    await Promise.all([page.waitForResponse((r) => r.url().endsWith('/api/model-lab/panels') && r.request().method() === 'POST'), create.click()])
    const dialog = page.getByRole('dialog', { name: 'Panel wasn’t created' })
    await expect(dialog).toBeVisible({ timeout: 15_000 })
    await expect(dialog.getByRole('button', { name: 'Try again' })).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(dialog).toBeHidden()
    await expect(create).toBeFocused()
    await expect(page.getByLabel('Panel name')).toHaveValue('Failing panel')
    await expect(page.getByRole('list', { name: 'Tested models' }).getByRole('button', { pressed: true })).toHaveCount(2)
  })

  test('with no tested model the models block offers a first test', async ({ page }) => {
    await scenario(page, 'panels=empty-library')
    await page.goto('/lab/panels/new')
    const empty = page.locator('[data-prompt-panel]')
    await expect(empty.getByRole('heading', { name: 'No tested models yet', level: 3 })).toBeVisible()
    await expect(empty.getByRole('link', { name: 'Test a thesis' })).toHaveAttribute('href', '/lab/new')
    await expect(page.getByRole('button', { name: 'Create panel' })).toBeDisabled()
  })
})

test.describe('a panel', () => {
  test('today draws flags in ink and each stock’s agreement against yesterday', async ({ page }) => {
    await openCore(page)
    const table = block(page, 'Flags today').getByRole('table')
    const rows = table.locator('tbody tr:has(th[scope="row"])')
    await expect(rows).toHaveCount(6)
    await expect(table.getByRole('img', { name: /^Winners keep winning: (flags it|does not flag it)/ })).toHaveCount(6)
    await expect(table.getByRole('img', { name: /^\d of 4 models agree/ })).toHaveCount(6)
    await expect(table.locator('th[scope="rowgroup"]').filter({ hasText: /^(Reach|Below) 3 of 4/ }).first()).toBeVisible()
    await expect(page.locator('[data-flag-legend]')).toContainText('Flags it')
    // A flag is ink, never the gain colour.
    const colours = await page.evaluate(() => {
      const probe = document.createElement('span')
      probe.style.color = 'var(--text)'
      document.body.append(probe)
      const ink = getComputedStyle(probe).color
      probe.style.color = 'var(--up)'
      const up = getComputedStyle(probe).color
      probe.remove()
      const flagged = document.querySelector('[data-flagged]:not([data-unsuited]) > i')
      return { ink, up, flag: flagged ? getComputedStyle(flagged).backgroundColor : null }
    })
    expect(colours.flag).toBe(colours.ink)
    expect(colours.flag).not.toBe(colours.up)
    await expect(page.getByRole('list', { name: 'Conditions the models are rated on' }).getByRole('listitem')).toHaveCount(5)
  })

  test('on a phone today keeps the page inside the screen', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 667 })
    await openCore(page)
    expect(await noSideScroll(page)).toBeLessThanOrEqual(0)
  })

  test('evidence draws the parts, the days it was not chosen on and too few days as a missing value', async ({ page }) => {
    await openCore(page)
    await expect(block(page, 'Replay').getByRole('img', { name: 'Panel, best single model and benchmark' })).toBeVisible()
    await expect(page.getByRole('list', { name: 'Return and risk for the panel and each model' }).getByRole('listitem')).toHaveCount(5)
    await expect(page.getByText('Picked on', { exact: true })).toBeVisible()
    await expect(page.getByRole('table', { name: /Place and return on the period/ })).toBeAttached()
    await expect(page.getByRole('img', { name: /independent opinions out of 4 models/ })).toBeVisible()
    await expect(page.getByRole('list', { name: /Correlation of positions/ }).getByRole('listitem')).toHaveCount(6)
    await scenario(page, 'panels=few-days')
    await page.reload()
    await expect(page.locator('[data-missing-value][data-reason="Not enough days"]').first()).toBeVisible()
  })

  test('at 320 px the days it was not chosen on keep every label inside the block', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 568 })
    await openCore(page)
    const figure = block(page, 'Replay').locator('figure').first()
    await figure.scrollIntoViewIfNeeded()
    const outside = await figure.evaluate((fig) => {
      const box = fig.getBoundingClientRect()
      return [...fig.querySelectorAll('span, small, strong, p, li')]
        .filter((el) => el.getClientRects().length > 0 && !el.closest('.sr-only'))
        .map((el) => el.getBoundingClientRect())
        .filter((r) => r.width > 0 && (r.left < box.left - 1 || r.right > box.right + 1)).length
    })
    expect(outside).toBe(0)
    // The returns the slope drops on a phone are listed under it, once.
    await expect(figure.locator(':scope > div[aria-hidden] small').first()).toBeHidden()
    await expect(figure.getByText(/ → .* · worst /).first()).toBeVisible()
  })

  test('at 320 px each place in the slope keeps its distance from the name beside it', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 568 })
    await openCore(page)
    const figure = block(page, 'Replay').locator('figure').first()
    await figure.scrollIntoViewIfNeeded()
    const gaps = await figure.evaluate((fig) =>
      [...fig.querySelectorAll('[data-side]')].filter((label) => label.children.length === 2).map((label) => {
        const [place, name] = [...label.children].map((el) => {
          const range = document.createRange()
          range.selectNodeContents(el)
          return range.getBoundingClientRect()
        })
        return label.getAttribute('data-side') === 'left' ? place.left - name.right : name.left - place.right
      })
    )
    expect(gaps.length).toBeGreaterThan(0)
    for (const gap of gaps) expect(gap).toBeGreaterThanOrEqual(6)
  })

  test('on a phone a screen reader hears each row’s ticker once', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await openCore(page)
    const header = block(page, 'Flags today').getByRole('table').getByRole('rowheader', { name: /^AAPL/ })
    await expect(header).toHaveAccessibleName(/^AAPL Exposure: \d+%$/)
  })

  test('at 320 px flags today fits four models without sideways scrolling', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 568 })
    await openCore(page)
    const scroller = block(page, 'Flags today').getByRole('table').locator('xpath=..')
    expect(await scroller.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(0)
  })

  test('a block that fails keeps the header and the other blocks, with the state in its place', async ({ page }) => {
    await scenario(page, 'panels=tabs-fail')
    await openCore(page)
    await expect(block(page, 'Members and rule').getByRole('button', { name: 'Save rule' })).toBeVisible()
    for (const name of ['Flags today', 'Replay', 'Schedule and triggers']) {
      const state = block(page, name).locator('[data-prompt-panel]')
      await expect(state).toHaveAttribute('data-surface', 'inline')
      await expect(state.getByRole('heading', { name: 'This section didn’t load' })).toBeVisible()
      await expect(state.getByRole('button', { name: 'Try again' })).toBeVisible()
    }
  })

  test('a rule that fails to save opens a dialog and gives focus back to Save', async ({ page }) => {
    await openCore(page)
    await page.route('**/api/model-lab/panels/*', (route) => (route.request().method() === 'PATCH' ? route.fulfill({ status: 503, contentType: 'application/json', body: '{}' }) : route.continue()))
    const save = page.getByRole('button', { name: 'Save rule' })
    await Promise.all([page.waitForResponse((r) => r.url().includes('/api/model-lab/panels/') && r.request().method() === 'PATCH'), save.click()])
    const dialog = page.getByRole('dialog', { name: 'Changes weren’t saved' })
    await expect(dialog).toBeVisible({ timeout: 15_000 })
    await expect(dialog.getByRole('button', { name: 'Try again' })).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(save).toBeFocused()
  })

  test('schedule and triggers replays each alert and saves its limits', async ({ page }) => {
    await openCore(page)
    await expect(block(page, 'Schedule and triggers').getByRole('img', { name: /times over these days, the market line behind$/ })).toHaveCount(5)
    await expect(page.getByText(/^\d+ times · about \d+\.\d a month/).first()).toBeVisible()
    await page.getByRole('button', { name: 'Alerts a week, at most: one more' }).click()
    await page.getByRole('button', { name: 'Save alerts' }).click()
    await expect(page.getByRole('status').filter({ hasText: 'Saved.' })).toBeVisible()
    await page.getByRole('button', { name: 'Alerts a week, at most: one fewer' }).click()
    await page.getByRole('button', { name: 'Save alerts' }).click()
    await expect(page.getByRole('status').filter({ hasText: 'Saved.' })).toBeVisible()
  })

  test('admins see how a panel is calculated with no Detail switch: the pipeline is always drawn (FV-38)', async ({ page }) => {
    await scenario(page, 'role=admin')
    await openCore(page)
    const lineage = block(page, 'How it was calculated')
    await expect(page.getByRole('radiogroup', { name: 'Detail' })).toHaveCount(0)
    await expect(lineage.getByText('Details show at Full.')).toHaveCount(0)
    await expect(lineage.getByRole('heading', { name: 'A panel', level: 3 })).toBeVisible()
    await expect(lineage.getByRole('heading', { name: /^Stage \d+: / })).toHaveCount(7)
  })

  test('customers see no calculation block: the pipeline is served on an admin route only', async ({ page }) => {
    await openCore(page)
    await expect(page.getByRole('radiogroup', { name: 'Detail' })).toHaveCount(0)
    await expect(page.getByRole('heading', { name: 'How it was calculated' })).toHaveCount(0)
  })

  test('a panel that does not exist is a page state with the way back', async ({ page }) => {
    await page.goto('/lab/panels/00000000-0000-4000-8000-000000000000')
    await expect(page.getByRole('heading', { name: 'Not in your Model Lab', level: 1 })).toBeVisible()
    await expect(page.getByRole('link', { name: 'All panels' })).toHaveAttribute('href', '/lab/panels')
  })
})
