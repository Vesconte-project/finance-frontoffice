import { expect, test } from '@playwright/test'

/**
 * Every state in the gallery drawn in a 260 px column, as in a narrow side card or a chart's
 * locked stretch: the PromptPanel's small form is chosen inside the component by container
 * width. A panel with a short line shows it; one without keeps its description visible.
 */
/** The one state with nothing to press, here as in tests/site-copy-lint.test.ts: it starts in the reader's own AI app. */
const NO_ACTION = 'account.connections.empty'

test('every PromptPanel keeps its words and its action in a 260 px column', async ({ page }, info) => {
  test.setTimeout(120_000)
  await page.setViewportSize({ width: 1280, height: 900 })
  await page.goto('/qa/states?sheet=1')
  await expect(page.locator('[data-state-sheet]')).toBeVisible()
  await page.addStyleTag({ content: '[data-prompt-panel]:not([data-compact]) { width: 260px !important; max-width: 260px !important; min-width: 0 !important; }' })
  const report = await page.locator('[data-prompt-panel]:not([data-compact])').evaluateAll((panels) => panels.map((panel) => {
    const seen = (selector: string) => {
      const node = panel.querySelector(selector)
      if (!node) return null
      const box = node.getBoundingClientRect()
      return box.width > 1 && box.height > 1
    }
    return {
      id: panel.closest('[class*="cell"]')?.querySelector('p')?.textContent ?? '',
      width: Math.round(panel.getBoundingClientRect().width),
      overflow: panel.scrollWidth > panel.clientWidth + 1,
      short: seen('[data-prompt-short]'),
      description: seen('[data-prompt-description]'),
      action: seen('[data-prompt-actions] > :first-child'),
    }
  }))
  await page.screenshot({ path: info.outputPath('states-260.png'), clip: { x: 0, y: 0, width: 1280, height: 2200 } })
  await info.attach('panels.json', { body: JSON.stringify(report, null, 2), contentType: 'application/json' })
  // The narrow-column summary, for review: how many panels show a short line, a description, or neither.
  console.log(`prompt-panel-260 ${JSON.stringify({ panels: report.length, short: report.filter((p) => p.short).length, description: report.filter((p) => p.description).length })}`)
  expect(report.length).toBeGreaterThan(10)
  expect(report.filter((panel) => panel.id === NO_ACTION)).toHaveLength(1)
  for (const panel of report) {
    expect.soft(panel.width, panel.id).toBe(260)
    expect.soft(panel.overflow, `${panel.id}: nothing runs past the column`).toBe(false)
    if (panel.id === NO_ACTION) expect.soft(panel.action, `${panel.id}: nothing to press`).toBeNull()
    else expect.soft(panel.action, `${panel.id}: the primary action stays`).toBe(true)
    if (panel.short) expect.soft(panel.description, `${panel.id}: the short line replaces the description`).toBe(false)
    else if (panel.description !== null) expect.soft(panel.description, `${panel.id}: without a short line the description stays`).toBe(true)
  }
})
