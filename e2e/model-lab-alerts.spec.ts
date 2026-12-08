import { mkdirSync, writeFileSync } from 'node:fs'
import { expect, test, type Page } from '@playwright/test'

/*
 * The Model Lab alerts inbox on its synthetic fixtures (MODEL_LAB_FIXTURES=true).
 * The fixture "alerts" state picks the inbox: some (default), many, none, fail or
 * closed (the route is not served: a 404, as production answers today).
 *
 * PLAYWRIGHT_CAPTURE=1 adds one test that captures the inbox in every state at
 * 1440×900 and 390×844 in both themes into ALERTS_CAPTURE_DIR (default
 * test-results/alerts): the first viewport and the full page, plus a source
 * filter and the failure dialog, and words.json with the visible word count of
 * each first viewport. It asserts nothing about
 * the design, so it can capture any revision.
 */

const capture = process.env.PLAYWRIGHT_CAPTURE === '1'
const captureDir = process.env.ALERTS_CAPTURE_DIR || 'test-results/alerts'
const VIEWPORTS = { desktop: { width: 1440, height: 900 }, mobile: { width: 390, height: 844 } } as const
const ORIGIN = 'http://localhost:3100'

type Scenario = 'some' | 'many' | 'none' | 'fail' | 'closed'

/** Picks the inbox through the fixture state cookie, encoded as the States switcher writes it. */
async function scenario(page: Page, alerts: Scenario, extra = '') {
  await page.context().addCookies([{ name: 'model_lab_preview', value: encodeURIComponent(`alerts=${alerts}${extra}`), url: ORIGIN }])
}

/** Words a reader can see in the first viewport: rendered text nodes inside it, whole page and main alone. */
async function visibleWords(page: Page) {
  return page.evaluate(() => {
    const count = (root: Element | null) => {
      if (!root) return 0
      let total = 0
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        const text = node.textContent?.trim()
        const parent = node.parentElement
        if (!text || !parent) continue
        const style = getComputedStyle(parent)
        if (style.visibility === 'hidden' || style.display === 'none' || Number(style.opacity) === 0) continue
        if (parent.closest('[aria-hidden="true"], .sr-only, script, style, noscript')) continue
        const range = document.createRange()
        range.selectNodeContents(node)
        const rect = range.getBoundingClientRect()
        if (rect.width === 0 || rect.height === 0 || rect.bottom <= 0 || rect.top >= window.innerHeight) continue
        total += text.split(/\s+/).filter((word) => /[\p{L}\p{N}]/u.test(word)).length
      }
      return total
    }
    return { page: count(document.body), main: count(document.querySelector('main')) }
  })
}

test.beforeEach(async ({ page }) => {
  await page.route('**/api/analytics/event', (route) => route.fulfill({ status: 204 }))
})

/*
 * The review capture runs first, before the inbox tests below mark alerts read:
 * the fixture world lives in the app server, so read state stays read for every
 * later test on that server. Run after them, the capture found no "Mark read"
 * button and waited on it until the suite's global timeout (CI, PR #156). The
 * file runs in order in one worker, and so in one shard; a bounded action
 * timeout turns any missing control into a prompt failure.
 */
test.describe.configure({ mode: 'default' })

test.describe('review capture', () => {
  test.use({ actionTimeout: 15_000 })

  test('capture the alerts inbox in every state', async ({ page }) => {
    test.skip(!capture, 'PLAYWRIGHT_CAPTURE=1 only')
    test.setTimeout(3 * 60_000)
    await scenario(page, 'some')
    await page.goto('/alerts')
    await expect(
      page.getByRole('button', { name: 'Mark read' }).first(),
      'the fixture inbox starts with unread alerts; a test that marks them read ran first on this server'
    ).toBeVisible()
    const screens: Array<{ name: string; alerts: Scenario }> = [
      { name: 'populated', alerts: 'some' },
      { name: 'many', alerts: 'many' },
      { name: 'empty', alerts: 'none' },
      { name: 'error', alerts: 'fail' },
      { name: 'not-open', alerts: 'closed' },
    ]
    mkdirSync(captureDir, { recursive: true })
    const words: Record<string, { page: number; main: number }> = {}
    for (const screen of screens) {
      await scenario(page, screen.alerts)
      for (const [viewport, size] of Object.entries(VIEWPORTS)) {
        for (const colorScheme of ['light', 'dark'] as const) {
          await page.setViewportSize(size)
          await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
          await page.goto('/alerts')
          await page.waitForLoadState('networkidle')
          // The fixture-only "States" switcher is a review tool, not part of the page.
          await page.addStyleTag({ content: '.fixed.bottom-4.right-4 { display: none !important; }' })
          const file = `${captureDir}/${screen.name}-${viewport}-${colorScheme}`
          await page.screenshot({ path: `${file}.png` })
          await page.screenshot({ path: `${file}-full.png`, fullPage: true })
          if (colorScheme === 'light') words[`${screen.name}-${viewport}`] = await visibleWords(page)
        }
      }
    }
    // A chosen source, and the dialog when marking read fails, in both themes at both widths.
    await scenario(page, 'some')
    for (const [viewport, size] of Object.entries(VIEWPORTS)) {
      for (const colorScheme of ['light', 'dark'] as const) {
        await page.setViewportSize(size)
        await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
        await page.goto('/alerts')
        await page.waitForLoadState('networkidle')
        await page.addStyleTag({ content: '.fixed.bottom-4.right-4 { display: none !important; }' })
        await page.getByRole('region', { name: 'Sources' }).getByRole('button', { name: /Recent strong performers/ }).click()
        await page.getByRole('button', { name: /^Remove filter/ }).waitFor()
        await page.screenshot({ path: `${captureDir}/filter-${viewport}-${colorScheme}.png` })
        await page.getByRole('button', { name: /^Remove filter/ }).click()
        await page.route('**/api/model-lab/alerts/read', (route) => route.fulfill({ status: 503, contentType: 'application/json', body: '{}' }))
        await page.getByRole('button', { name: 'Mark read' }).first().click()
        await page.getByRole('dialog').waitFor()
        await page.waitForTimeout(400)
        await page.screenshot({ path: `${captureDir}/dialog-${viewport}-${colorScheme}.png` })
        await page.unroute('**/api/model-lab/alerts/read')
      }
    }
    writeFileSync(`${captureDir}/words.json`, `${JSON.stringify(words, null, 2)}\n`)
  })
})

test.describe('the inbox', () => {
  // The fixture world is shared by the run: the test that marks alerts read goes last.
  test.describe.configure({ mode: 'serial' })

  test('says what fired, where, how strong and when', async ({ page }) => {
    await page.goto('/alerts')
    await expect(page.getByRole('heading', { name: 'Alerts', level: 1 })).toBeVisible()
    // Each source has its own 30-day lane; the page draws no second pulse over them.
    await expect(page.getByRole('img', { name: /^\d+ alerts? shown from the last 30 days$/ }).first()).toBeVisible()
    await expect(page.getByText('Last 30 days shown').first()).toBeVisible()
    // Unread alerts are cards, each with its own day and time; read ones are a list under them.
    await expect(page.getByRole('heading', { name: /^Unread \d+$/, level: 2 })).toBeVisible()
    const first = page.getByRole('article').first()
    await expect(first.getByText(/^Today \d\d:\d\d$/)).toBeVisible()
    await expect(first.getByRole('heading', { level: 3 })).toContainText(/^(Unread, )?(OK|Warning|Problem): /)
    await expect(first.getByRole('heading', { level: 3 })).toContainText(/flagged|agreement moved/)
    // The alert carries no threshold of its own: no "needed" on its dots, the rule stays in words.
    await expect(first.getByRole('img', { name: /^\d of 4 models agree, was \d$/ })).toBeVisible()
    await expect(first.getByText(/^Agreement needed: 3 of 4/)).toBeVisible()
    await expect(first.getByRole('link', { name: 'Open panel' })).toHaveAttribute('href', /^\/lab\/panels\//)
    // No buy or sell words: the band's legend counts the rail's marks in the contract's own words.
    await expect(page.getByText(/Positive|Negative|Mixed/)).toHaveCount(0)
    await expect(page.locator('[data-tone-legend]')).toHaveText(/^\d+ OK·\d+ Warning·\d+ Problem$/)
    // A thesis's sentence is written once, on its source row: its alerts say "Thesis" and keep the sentence for assistive technology.
    const sentence = 'Recent strong performers among my quality stocks keep outperforming over two weeks'
    expect(await page.getByRole('main').evaluate((main, text) => [...main.querySelectorAll('*')].filter((el) => !el.closest('.sr-only') && el.children.length === 0 && el.textContent?.includes(text)).length, sentence)).toBe(1)
    const sources = page.getByRole('region', { name: 'Sources' })
    await expect(sources.getByRole('button', { name: /Core panel/ })).toHaveAttribute('aria-pressed', 'false')
    await expect(sources.getByRole('img', { name: '3 of 4 models needed' })).toBeVisible()
    await expect(sources.getByText('Weekly limit')).toBeVisible()
    // The test's benchmark is not in the summary, so the return names none.
    await expect(sources.getByText(/vs benchmark [+−-]/).first()).toBeVisible()
    const settings = sources.getByRole('link', { name: 'Alert settings' }).first()
    await expect(settings).toHaveAttribute('href', /^\/lab\/panels\/[0-9a-f-]{36}#schedule$/)
    expect((await settings.boundingBox())?.height ?? 0).toBeGreaterThanOrEqual(24)
  })

  test('filters and a source narrow the timeline, and nothing left offers to clear them', async ({ page }) => {
    await page.goto('/alerts')
    const show = page.getByRole('radiogroup', { name: 'Show' })
    await show.getByRole('radio', { name: 'All' }).focus()
    await page.keyboard.press('ArrowRight')
    await page.keyboard.press('ArrowRight')
    await expect(show.getByRole('radio', { name: 'Theses' })).toBeChecked()
    await expect(page.getByRole('link', { name: 'Open panel' })).toHaveCount(0)
    await expect(page.getByRole('link', { name: 'Open thesis' }).first()).toBeVisible()

    // A panel chosen under Theses: the kind filter steps back to All rather than leave nothing.
    const core = page.getByRole('region', { name: 'Sources' }).getByRole('button', { name: /Core panel/ })
    await core.click()
    await expect(core).toHaveAttribute('aria-pressed', 'true')
    await expect(show.getByRole('radio', { name: 'All' })).toBeChecked()
    await expect(page.getByRole('button', { name: 'Remove filter: Core panel' })).toBeVisible()
    await expect(page.getByRole('link', { name: 'Open thesis' })).toHaveCount(0)
    await expect(page.getByRole('link', { name: 'Open panel' }).first()).toBeVisible()
    // Theses chosen with a panel still picked leaves nothing, and the state offers to clear both.
    await show.getByRole('radio', { name: 'Theses' }).click()
    await expect(page.getByRole('heading', { name: 'No alerts match', level: 3 })).toBeVisible()
    await page.getByRole('button', { name: 'Clear filters' }).click()
    await expect(show.getByRole('radio', { name: 'All' })).toBeChecked()
    await expect(core).toHaveAttribute('aria-pressed', 'false')
    await expect(page.getByRole('button', { name: /^Remove filter/ })).toHaveCount(0)
    await expect(page.getByRole('link', { name: 'Open panel' }).first()).toBeVisible()
  })

  test('on a phone the sources lead the list, and a chosen one is removed from its chip', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto('/alerts')
    const sources = page.getByRole('region', { name: 'Sources' })
    const listTop = (await page.getByRole('region', { name: 'Alerts', exact: true }).locator('[data-alert-id]').first().boundingBox())?.y ?? 0
    expect((await sources.boundingBox())?.y ?? Infinity).toBeLessThan(listTop)
    await sources.getByRole('button', { name: /Recent strong performers/ }).click()
    await expect(sources.getByRole('button', { name: /Recent strong performers/ })).toHaveAttribute('aria-pressed', 'true')
    const chip = page.getByRole('button', { name: /^Remove filter: Recent strong performers/ })
    await expect(chip).toBeVisible()
    await expect(page.getByRole('link', { name: 'Open panel' })).toHaveCount(0)
    await chip.click()
    await expect(chip).toHaveCount(0)
    await expect(page.getByRole('region', { name: 'Alerts', exact: true })).toBeFocused()
    await expect(page.getByRole('link', { name: 'Open panel' }).first()).toBeAttached()
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0)
  })

  test('a busy inbox keeps 30 days in view and the rest one press away, without sideways scroll', async ({ page }) => {
    await scenario(page, 'many')
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto('/alerts')
    const before = await page.getByRole('article').count()
    const older = page.getByRole('button', { name: /^Show \d+ older$/ })
    await expect(older).toBeVisible()
    await older.click()
    await expect(older).toHaveCount(0)
    expect(await page.getByRole('article').count()).toBeGreaterThan(before)
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0)
  })

  test('an empty, a failed and a new inbox each get their state', async ({ page }) => {
    await scenario(page, 'none')
    await page.goto('/alerts')
    const empty = page.locator('[data-prompt-panel]')
    await expect(empty.getByRole('heading', { name: 'No alerts yet', level: 3 })).toBeVisible()
    await expect(empty.getByRole('link', { name: 'Open theses' })).toHaveAttribute('href', '/lab')
    await expect(page.getByRole('button', { name: 'Mark all read' })).toHaveCount(0)
    // Nothing in 30 days: no band of zeros above the empty state.
    await expect(page.getByText('Last 30 days shown')).toHaveCount(0)
    await expect(page.getByRole('img', { name: /alerts? shown from the last 30 days/ })).toHaveCount(0)
    // An inbox that holds nothing shows what is watched, with no lane and no filter.
    await expect(page.getByRole('heading', { name: /^Watching \d+$/, level: 2 })).toBeVisible()
    await expect(page.locator('[data-quiet]').filter({ hasText: 'Core panel' })).toBeVisible()

    await scenario(page, 'fail')
    await page.goto('/alerts')
    await expect(page.getByRole('heading', { name: 'Alerts didn’t load', level: 1 })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Try again' })).toBeEnabled()

    // Not served yet (production today): the page keeps its frame, the page says so,
    // and the theses and panels being watched show under it with no counts or filter.
    await scenario(page, 'closed')
    await page.goto('/alerts')
    await expect(page.getByRole('heading', { name: 'Alerts', level: 1 })).toBeVisible()
    const closed = page.locator('[data-prompt-panel][data-surface="inline"]')
    await expect(closed).toHaveAttribute('data-surface', 'inline')
    await expect(closed.getByRole('heading', { name: 'Alerts aren’t open yet', level: 3 })).toBeVisible()
    await expect(closed.getByText('Being built')).toBeVisible()
    await expect(closed.getByRole('link', { name: 'Open theses' })).toHaveAttribute('href', '/lab')
    const quiet = page.getByRole('region', { name: /^Watching \d+$/ })
    await expect(quiet.locator('[data-quiet]').first()).toBeVisible()
    await expect(quiet.getByRole('button')).toHaveCount(0)
    await expect(quiet.getByRole('link', { name: 'Alert settings' }).first()).toBeVisible()
    await expect(page.getByRole('button', { name: 'Mark all read' })).toHaveCount(0)

    await scenario(page, 'some', ';account=empty')
    await page.goto('/alerts')
    await expect(page.getByRole('heading', { name: 'No alerts yet', level: 1 })).toBeVisible()
    await expect(page.getByRole('link', { name: 'Test a thesis' })).toHaveAttribute('href', '/lab/new')
  })

  test('marking read that fails says so in a dialog and changes nothing', async ({ page }) => {
    await page.goto('/alerts')
    const unread = page.getByRole('definition').first()
    const count = await unread.textContent()
    await page.route('**/api/model-lab/alerts/read', (route) => route.fulfill({ status: 503, contentType: 'application/json', body: '{}' }))
    const trigger = page.getByRole('button', { name: 'Mark read' }).nth(1)
    await trigger.click()
    const dialog = page.getByRole('dialog', { name: 'Alerts weren’t marked read' })
    await expect(dialog).toBeVisible()
    await expect(dialog.getByRole('button', { name: 'Try again' })).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(dialog).toBeHidden()
    await expect(trigger).toBeFocused()
    await expect(unread).toHaveText(count ?? '')
  })

  test('marking read updates the count and the rows; no Lab tab row here', async ({ page }) => {
    await page.goto('/alerts')
    const unread = page.getByRole('definition').first()
    const before = Number(await unread.textContent())
    expect(before).toBeGreaterThan(1)
    const rows = page.locator('[data-alert-id]')
    // A card marked read leaves the unread cards for the read list: the next card is found by its id.
    const nextRow = page.locator(`[data-alert-id="${await rows.nth(1).getAttribute('data-alert-id')}"]`)
    await rows.first().getByRole('button', { name: 'Mark read' }).click()
    await expect(unread).toHaveText(String(before - 1))
    // The pressed button is gone: focus moves to the next row, not to the page.
    await expect(nextRow.locator(':focus')).toHaveCount(1)
    await page.getByRole('button', { name: 'Mark all read' }).click()
    await expect(unread).toHaveText('0')
    await expect(page.getByRole('button', { name: 'Mark all read' })).toBeDisabled()
    await expect(page.getByRole('heading', { name: 'Alerts', level: 1 })).toBeFocused()
    await expect(page.getByRole('button', { name: 'Mark read' })).toHaveCount(0)
    // Alerts is a site place: no Lab row here (there is none anywhere, FV-32), and the account menu is the way in.
    await expect(page.getByRole('navigation', { name: 'Model Lab' })).toHaveCount(0)
  })

  test('the Lab links in filtered: one thesis, or what is unread', async ({ page }) => {
    await page.goto('/lab')
    const href = await page.getByRole('region', { name: 'Theses', exact: true }).locator('a[href^="/lab/theses/"]').first().getAttribute('href')
    const id = href?.split('/').pop() ?? ''
    await page.goto(`/alerts?source=thesis:${id}`)
    await expect(page.getByRole('button', { name: /^Remove filter: / })).toBeVisible()
    for (const row of await page.locator('[data-alert-id]').all()) await expect(row.getByText('Panel', { exact: true })).toHaveCount(0)
    await page.goto('/alerts?show=unread')
    await expect(page.getByRole('radio', { name: 'Unread' })).toBeChecked()
  })
})
