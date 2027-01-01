import { expect, test, type Page } from '@playwright/test'
import { hydrated } from './fixtures/hydrated'
import { mount, serveComponent } from './fixtures/mount'

/** A choice made in a list before the page answers (`components/ui/Select.tsx`): it is taken once the page does, and nothing that nobody chose is. */

/** Holds the scripts of a page until they are let go. */
async function withoutScripts(page: Page) {
  let send = () => {}
  const held = new Promise<void>((resolve) => { send = resolve })
  await page.route(/\/_next\/static\/.*\.js/, async (route) => { await held; await route.continue().catch(() => undefined) })
  return () => send()
}
const list = (page: Page, name: string | RegExp) => page.getByRole('combobox', { name }).filter({ visible: true })

test('the same figure chosen in two lists that cannot both have it: one has it, and the other is at no figure that nobody chose', async ({ page }) => {
  const send = await withoutScripts(page), across = list(page, 'Horizontal'), up = list(page, 'Vertical')
  await page.goto('/countries?columns=market', { waitUntil: 'commit' })
  const drawn = await up.inputValue()
  await across.selectOption('unemployment')
  await up.selectOption('unemployment')
  send()
  await hydrated(page)
  await expect(page).toHaveURL(/\?columns=market&x=unemployment$/)
  await expect(across).toHaveValue('unemployment')
  await expect(up).toHaveValue(drawn)
})

test('a list that is hidden and shown again tells of nothing by itself', async ({ page }) => {
  await serveComponent(page, 'e2e/fixtures/list-in-a-part.tsx')
  await mount(page)
  const letter = page.getByRole('combobox', { name: 'Letter' }), told = page.locator('output')
  const again = async () => {
    await page.getByRole('button', { name: 'Hide' }).click()
    await expect(letter).toBeHidden()
    await page.getByRole('button', { name: 'Show' }).click()
    await expect(letter).toBeVisible()
    await page.waitForTimeout(100)
  }
  await letter.selectOption('b')
  await expect(told).toHaveText('b')
  await again()
  await expect(told, 'told once').toHaveText('b')
  await page.getByRole('button', { name: 'Take c' }).click()
  await expect(letter).toHaveValue('c')
  await again()
  await expect(told, 'the value of a button is no choice of the list').toHaveText('b')
  await expect(letter).toHaveValue('c')
})

test.describe('the inputs of the Feature Lab', () => {
  test.beforeEach(async ({ page, baseURL }) => {
    await page.context().addCookies([{ name: 'model_lab_preview', value: encodeURIComponent('plan=internal;catalogue=on;featureStats=map'), url: new URL(baseURL!).origin }])
  })
  const other = async (page: Page, name: RegExp) => (await list(page, name).locator('option').nth(1).getAttribute('value'))!
  const both = async (page: Page, family: string, timing: string) => {
    await expect(page).toHaveURL((url) => url.searchParams.get('family') === family && url.searchParams.get('timing') === timing, { timeout: 15_000 })
    await expect(list(page, /^Family/)).toHaveValue(family)
    await expect(list(page, /^Timing/)).toHaveValue(timing)
  }

  test('two lists chosen before the page answers are both kept', async ({ page }) => {
    const send = await withoutScripts(page)
    await page.goto('/lab/features', { waitUntil: 'commit' })
    const family = await other(page, /^Family/), timing = await other(page, /^Timing/)
    await list(page, /^Family/).selectOption(family)
    await list(page, /^Timing/).selectOption(timing)
    send()
    await both(page, family, timing)
  })

  test('a list chosen while another is on its way is added to it, and what is typed stays', async ({ page }) => {
    await page.goto('/lab/features')
    await hydrated(page)
    const family = await other(page, /^Family/), timing = await other(page, /^Timing/), box = page.getByRole('searchbox', { name: 'Find an input' })
    let send = () => {}
    const held = new Promise<void>((resolve) => { send = resolve })
    await page.route((url) => url.searchParams.get('q') === 'RS', async (route) => { await held; await route.continue().catch(() => undefined) })
    const asked = page.waitForRequest((request) => new URL(request.url()).searchParams.get('q') === 'RS')
    await box.fill('RS')
    await asked
    await list(page, /^Family/).selectOption(family)
    await list(page, /^Timing/).selectOption(timing)
    await expect(list(page, /^Family/), 'shown as chosen').toHaveValue(family)
    await box.pressSequentially('I ')
    await page.waitForTimeout(400)
    send()
    await both(page, family, timing)
    await expect(page).toHaveURL(/[?&]q=RSI(&|$)/)
    await expect(box).toHaveValue('RSI ')
  })
})
