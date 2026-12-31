import { expect, test, type Page } from '@playwright/test'
import { THEME_STORAGE_KEY } from '../lib/theme'
import { aiToolsFixture } from './fixtures/ai-access.mjs'
import { openFeatures } from './fixtures/features'
import { connectAI, openRouter } from './fixtures/openrouter'
import { signIn } from './fixtures/signed-in'
import { hydrated } from './fixtures/hydrated'

/*
 * The assistant and the chat's frame are drawn in the theme the page has: the reader's choice, or
 * the browser's where they chose none. The frame is a page of its own and is told by this one.
 */

const SURFACE = { light: 'rgb(255, 255, 255)', dark: 'rgb(23, 33, 48)' }
const TEXT = { light: 'rgb(11, 18, 32)', dark: 'rgb(236, 230, 218)' }

const panel = (page: Page) => page.locator('[data-assistant-panel]')
const frameBody = (page: Page) => page.frameLocator('[data-assistant-panel] iframe').locator('body')

async function expectTheme(page: Page, theme: 'light' | 'dark') {
  await expect(panel(page)).toHaveCSS('background-color', SURFACE[theme])
  await expect(panel(page)).toHaveCSS('color', TEXT[theme])
  await expect(frameBody(page)).toHaveCSS('background-color', SURFACE[theme])
  await expect(frameBody(page)).toHaveCSS('color', TEXT[theme])
}

/** The reader's choice, made in another tab of the same browser. */
async function choose(page: Page, choice: 'light' | 'dark' | null) {
  const other = await page.context().newPage()
  await other.goto('/robots.txt')
  await other.evaluate(([key, value]) => (value ? localStorage.setItem(key!, value) : localStorage.removeItem(key!)), [THEME_STORAGE_KEY, choice])
  await other.close()
}

for (const width of [1440, 390]) test(`the panel and the conversation follow the reader’s theme while they are open, ${width} px`, async ({ page, context, baseURL }) => {
  await page.setViewportSize({ width, height: 900 })
  await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' })
  await openFeatures(context, baseURL)
  await signIn(context)
  await context.route('**/api/platform/ai/tools', (route) => route.fulfill({ json: aiToolsFixture() }))
  await openRouter(context, [{ text: ['An answer that stays.'] }])
  await choose(page, 'light')
  await page.goto('/stocks/QAS')
  await hydrated(page)
  await page.getByRole('button', { name: 'Go to a section or ask', exact: true }).click()
  await panel(page).getByRole('button', { name: 'Connect', exact: true }).click()
  const frame = page.frameLocator('[data-assistant-panel] iframe')
  await expect(frame.getByRole('button', { name: 'Connect OpenRouter' })).toBeVisible()
  // Light chosen on a dark browser, from the frame's first step on.
  await expectTheme(page, 'light')
  await connectAI(context, frame)
  await expect(panel(page).getByText('Your AI. Not advice.')).toBeVisible()
  const field = panel(page).getByRole('combobox')
  await expect(field).toBeFocused()
  await field.fill('Something to answer about this?')
  await field.press('Enter')
  await expect(frame.locator('article')).toContainText('An answer that stays.')

  await choose(page, 'dark')
  await expectTheme(page, 'dark')
  await choose(page, 'light')
  await expectTheme(page, 'light')
  // No choice: the browser's own, also when it changes.
  await choose(page, null)
  await expectTheme(page, 'dark')
  await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'reduce' })
  await expectTheme(page, 'light')
  await expect(frame.locator('article')).toContainText('An answer that stays.')
})
