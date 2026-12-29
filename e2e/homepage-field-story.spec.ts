import { expect, test, type Page } from '@playwright/test'

type Point = { x: number; y: number }
type Dot = Point & { radius: number }
declare global {
  interface Window {
    homeFieldArcs: Dot[]
    homeFieldLinkEnds: Point[]
    homeFocusGeometry: { dots: Point[]; linkEnds: Point[] }
  }
}

async function recordCanvasDots(page: Page) {
  await page.addInitScript(() => {
    const state = window
    state.homeFieldArcs = []
    state.homeFieldLinkEnds = []
    state.homeFocusGeometry = { dots: [], linkEnds: [] }
    const { clearRect, arc, moveTo, lineTo } = CanvasRenderingContext2D.prototype
    CanvasRenderingContext2D.prototype.clearRect = function (...args) {
      if (this.canvas.id === 'hc-bg') {
        state.homeFieldArcs = []
        state.homeFieldLinkEnds = []
      }
      if (this.canvas.id === 'hc-focusFront') state.homeFocusGeometry = { dots: [], linkEnds: [] }
      return clearRect.apply(this, args)
    }
    CanvasRenderingContext2D.prototype.arc = function (...args) {
      const [x, y, radius] = args
      if (this.canvas.id === 'hc-bg') state.homeFieldArcs.push({ x, y, radius })
      if (this.canvas.id === 'hc-focusFront') {
        state.homeFocusGeometry.dots.push(new DOMPoint(x, y).matrixTransform(this.getTransform()))
      }
      return arc.apply(this, args)
    }
    CanvasRenderingContext2D.prototype.moveTo = function (x, y) {
      if (this.canvas.id === 'hc-bg') state.homeFieldLinkEnds.push({ x, y })
      return moveTo.call(this, x, y)
    }
    CanvasRenderingContext2D.prototype.lineTo = function (x, y) {
      if (this.canvas.id === 'hc-bg') state.homeFieldLinkEnds.push({ x, y })
      if (this.canvas.id === 'hc-focusFront' && Math.abs(this.lineWidth - 1.4) < 0.0001 && typeof this.strokeStyle === 'string') {
        state.homeFocusGeometry.linkEnds.push(new DOMPoint(x, y).matrixTransform(this.getTransform()))
      }
      return lineTo.call(this, x, y)
    }
  })
}

test('a particle opens above the hero and closes where the page was', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await recordCanvasDots(page)
  await page.goto('/')
  await expect(page.locator('[data-field-story]')).toHaveAttribute('data-field-story-live', '')
  const dialog = page.getByRole('dialog')
  const expectFocus = async () => {
    await expect(dialog).toBeVisible()
    await expect(dialog.getByRole('button', { name: 'Back to the network' })).toBeFocused()
    await expect(dialog.locator('#hc-focusDim')).toHaveCSS('opacity', '1')
    await expect(dialog.locator('#hc-focusFront')).toHaveCSS('opacity', '1')
    await expect(dialog.getByRole('link', { name: /Open full page/ })).toHaveAttribute('href', /^\/stocks\//)
  }
  const scrollPosition = () => page.evaluate(() => scrollY)
  await expect.poll(() => page.evaluate(() => window.homeFieldArcs.length)).toBeGreaterThan(120)
  // The field links each particle to a few near ones, but a particle can draw
  // none (the links nearby are all taken), and opened it has no link to check.
  // Take one the field draws a link from, once the links have faded in.
  let heroDot: Dot | undefined
  await expect.poll(async () => heroDot = await page.evaluate(() =>
    window.homeFieldArcs
      .filter(({ x, y, radius }) => y > 130 && y < innerHeight - 110
        && x > 36 && x < innerWidth - 36 && radius >= 1.5
        && window.homeFieldLinkEnds.some(end => Math.hypot(end.x - x, end.y - y) < 0.5)
        && !document.elementFromPoint(x, y)?.closest('a,button,input,header,nav,[data-dock-search]'))
      .sort((a, b) => b.radius - a.radius)[0]
  )).toBeDefined()
  if (!heroDot) throw new Error('no linked particle in the hero')
  await page.mouse.move(heroDot.x, heroDot.y)
  expect(await page.evaluate(({ x, y }) => {
    const target = document.elementFromPoint(x, y)
    return target && getComputedStyle(target).cursor
  }, heroDot)).toBe('default')
  await page.mouse.click(heroDot.x, heroDot.y)
  await expectFocus()
  await expect.poll(() => page.evaluate(() => {
    const { dots, linkEnds } = window.homeFocusGeometry
    return linkEnds.length > 0 && linkEnds.every(end => dots.some(dot => Math.hypot(dot.x - end.x, dot.y - end.y) < 1))
  })).toBe(true)
  expect(await scrollPosition()).toBe(0)
  await page.keyboard.press('Escape')
  await expect(dialog).toBeHidden()
  expect(await scrollPosition()).toBe(0)
})

const SECTIONS = ['home-ring', 'city-new-york', 'home-idea', 'home-day', 'home-close'] as const

for (const viewport of [{ width: 390, height: 844 }, { width: 980, height: 1943 }, { width: 1440, height: 900 }]) {
  test(`the sections follow the hero in order, with every picture, at ${viewport.width}px`, async ({ page }) => {
    const missing: string[] = []
    page.on('response', (response) => { if (response.status() >= 400 && response.url().includes('/home/')) missing.push(response.url()) })
    test.setTimeout(90_000)
    await page.setViewportSize(viewport)
    // A fixed moment, so the page has the same city every day.
    await page.goto('/?at=2027-03-09T15:00Z')
    let above = 0
    for (const id of SECTIONS) {
      const heading = page.locator(`#${id}`)
      // Down the page as a reader goes, a part of a screen at a time.
      await expect.poll(async () => {
        const seen = await heading.evaluate((element) => { const { top, bottom } = element.getBoundingClientRect(); return top >= 0 && bottom <= innerHeight })
        if (!seen) await page.mouse.wheel(0, viewport.height / 3)
        return seen
      }, { message: id, timeout: 20_000, intervals: [250] }).toBe(true)
      const top = await heading.evaluate((element) => element.getBoundingClientRect().top + window.scrollY)
      expect(top, id).toBeGreaterThan(above)
      above = top
    }
    await expect(page.getByRole('contentinfo')).toHaveCount(1)
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0)
    expect(missing).toEqual([])
  })
}

test('each day of the example has its own answers', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/')
  const day = page.locator('section[aria-labelledby="home-day"]')
  await day.scrollIntoViewIfNeeded()
  const answers = day.locator('li')
  await expect(answers).toHaveCount(8)
  const today = await answers.allInnerTexts()
  await day.getByRole('radio', { name: 'Mon' }).click()
  await expect.poll(() => answers.allInnerTexts()).not.toEqual(today)
})
