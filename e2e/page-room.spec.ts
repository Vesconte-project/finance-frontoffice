import { build } from 'esbuild'
import { expect, test, type Page } from '@playwright/test'
import { ANSWER } from './fixtures/companies-page'
import { hydrated } from './fixtures/hydrated'

/*
 * The room a company page gives to a column at its right, and the mark on the block a move shows.
 * The real modules run in the real page with a plain column of the same place and size, so the
 * page is what is tested here, whatever the column holds.
 */
const ROOM = 390
/** Every figure of this one is drawn on its Overview. */
const WITH_FIGURES = `/stocks/${ANSWER.companies.find((company) => company.name === 'Larkvane Steel')!.symbol}`

type Room = {
  moveRoom: (open: boolean, change: () => void, options?: { animate?: boolean }) => Promise<void>
  markPlace: (chapter: string | null) => void
}
declare global {
  interface Window { room: Room; setRoom: (open: boolean, options?: { animate?: boolean }) => Promise<void> }
}

const bundle = build({
  stdin: {
    contents: "export { moveRoom } from '@/components/page-room/page-room'; export { markPlace } from '@/components/arrival/mark'",
    resolveDir: process.cwd(), loader: 'ts',
  },
  bundle: true, write: false, format: 'iife', globalName: 'room', outdir: 'out', tsconfig: 'tsconfig.json',
}).then(({ outputFiles }) => ({
  js: outputFiles.find(({ path }) => path.endsWith('.js'))!.text,
  css: outputFiles.find(({ path }) => path.endsWith('.css'))!.text,
}))

async function openPage(page: Page, path: string) {
  await page.goto(path)
  await hydrated(page)
  const { js, css } = await bundle
  await page.evaluate(`${js};window.room = room`)
  await page.evaluate((css) => {
    const sheet = new CSSStyleSheet()
    sheet.replaceSync(css)
    document.adoptedStyleSheets.push(sheet)
    const column = document.createElement('aside')
    column.dataset.pageRoomColumn = ''
    column.style.cssText = 'position: fixed; z-index: 80; inset: 0 0 0 auto; width: 390px; background: var(--surface); display: none'
    const close = column.appendChild(document.createElement('button'))
    close.textContent = 'Close the column'
    close.style.cssText = 'position: absolute; inset: 300px 0 auto 0; height: 100px'
    close.onclick = () => { void window.setRoom(false) }
    document.body.append(column)
    window.setRoom = (open, options) => window.room.moveRoom(open, () => { column.style.display = open ? 'block' : 'none' }, options)
  }, css)
}

/** Every box of the header, the page and its foot, once the page has settled. */
async function boxes(page: Page) {
  const read = () => page.evaluate(() => [...document.querySelectorAll('.app-shell *, .site-footer *')]
    .filter((element) => !element.closest('svg') && !element.closest('[data-assistant-bar], [data-assistant-panel]'))
    .map((element) => {
      const { left, top, width, height } = element.getBoundingClientRect()
      return `${element.tagName} ${[left, top + window.scrollY, width, height].map(Math.round).join(' ')}`
    }))
  let last = await read()
  await expect.poll(async () => {
    const before = last
    await page.waitForTimeout(600)
    last = await read()
    return last.join() === before.join()
  }).toBe(true)
  return last
}

const topOf = (page: Page, selector: string) => page.locator(selector).evaluate((element) => element.getBoundingClientRect().top)
/** How many parts of the page are on their way, the column not counted. */
const moving = (page: Page) => page.evaluate(() => document.getAnimations()
  .filter(({ effect }) => /^::view-transition-group\(page-room-\d/.test((effect as KeyframeEffect | null)?.pseudoElement ?? '')).length)

for (const width of [1200, 1440]) {
  test(`at ${width} px the page beside the column is the page of a window ${ROOM} px narrower`, async ({ page }) => {
    test.slow()
    for (const path of ['/stocks/QAS', WITH_FIGURES, '/stocks/QAS/fundamentals', '/stocks/QAENDED', '/stocks/QASUSP']) {
      await page.setViewportSize({ width: width - ROOM, height: 900 })
      await openPage(page, path)
      const narrow = await boxes(page)
      await page.setViewportSize({ width, height: 900 })
      const wide = await boxes(page)

      await page.evaluate(() => window.setRoom(true, { animate: false }))
      await expect.poll(() => boxes(page), { message: path, timeout: 15_000 }).toEqual(narrow)
      const right = (selector: string) => page.locator(selector).first().evaluate((element) => element.getBoundingClientRect().right)
      expect(await right('.site-header')).toBe(width - ROOM)
      expect(await right('.site-footer')).toBe(width - ROOM)
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)

      await page.evaluate(() => window.setRoom(false, { animate: false }))
      await expect.poll(() => boxes(page), { message: `${path}, closed`, timeout: 15_000 }).toEqual(wide)
    }
  })
}

test('a drawing keeps to its box all the way', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await openPage(page, '/stocks/QAS')
  await page.evaluate(() => { void window.setRoom(true) })
  await expect.poll(() => moving(page), { intervals: [20] }).toBeGreaterThan(4)
  const heights = await page.evaluate(() => {
    for (const animation of document.getAnimations()) animation.pause()
    const drawings = [...document.querySelectorAll<HTMLElement>('[style*="page-room-drawing"]')]
    return [0, 100, 130, 300, 559].flatMap((time) => {
      for (const animation of document.getAnimations()) animation.currentTime = time
      return drawings.flatMap(({ style }) => ['old', 'new'].map((picture) => {
        const height = (part: string) => parseFloat(getComputedStyle(document.documentElement, `::view-transition-${part}(${style.viewTransitionName})`).height)
        return Math.abs(height(picture) - height('image-pair'))
      }))
    })
  })
  expect(heights.length).toBeGreaterThan(9)
  expect(Math.max(...heights)).toBeLessThanOrEqual(1)
})

for (const path of ['/stocks/QAS/financials', '/stocks/QAS/valuation']) test(`the line under the current tab moves with the tab's name at ${path}`, async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 900 })
  await openPage(page, path)
  for (const open of [true, false]) {
    await page.evaluate((to) => { void window.setRoom(to) }, open)
    await expect.poll(() => moving(page), { intervals: [20] }).toBeGreaterThan(4)
    const apart = await page.evaluate(async () => {
      const tab = document.querySelector('[data-stock-research-nav] a[aria-current="page"]')!
      const name = (element: Element) => (element.closest('[style*="view-transition-name"]') as HTMLElement).style.viewTransitionName
      const [line, link] = [document.querySelector('[data-stock-research-nav] [data-page-room-part]')!, tab].map(name)
      const left = (part: string) => {
        const { transform } = getComputedStyle(document.documentElement, `::view-transition-group(${part})`)
        return new DOMMatrix(transform).e
      }
      for (const animation of document.getAnimations()) animation.pause()
      const apart = [0, 60, 120, 250, 400, 559].map((time) => {
        for (const animation of document.getAnimations()) animation.currentTime = time
        return Math.round(Math.abs(left(line!) - left(link!)))
      })
      for (const animation of document.getAnimations()) animation.finish()
      return apart
    })
    expect(Math.max(...apart), `${open ? 'opens' : 'closes'}: ${apart}`).toBeLessThanOrEqual(2)
    await expect.poll(() => moving(page)).toBe(0)
  }
})

test('a card that changes column goes out whole, and comes in after the others made room, under what stands over the page', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 })
  await openPage(page, '/stocks/QAS/valuation')
  await page.locator('#peers').evaluate((element) => window.scrollTo({ top: element.getBoundingClientRect().top + window.scrollY - 160, behavior: 'instant' }))
  await boxes(page)
  for (const open of [true, false]) {
    await page.evaluate((to) => { void window.setRoom(to) }, open)
    await expect.poll(() => moving(page), { intervals: [20] }).toBeGreaterThan(4)
    const seen = await page.evaluate(() => {
      const css = (part: string, name: string) => getComputedStyle(document.documentElement, `::view-transition-${part}(${name})`)
      const pictures = document.getAnimations().filter(({ effect }) => (effect as KeyframeEffect).pseudoElement?.startsWith('::view-transition'))
      for (const animation of pictures) animation.pause()
      const late = [...document.querySelectorAll<HTMLElement>('[style*="page-room-late"]')].map(({ style }) => style.viewTransitionName)
      const out = pictures.map(({ effect }) => /^::view-transition-old\((page-room-\d+)\)/.exec((effect as KeyframeEffect).pseudoElement ?? '')?.[1])
        .filter((name): name is string => Boolean(name) && !document.querySelector(`[style*="view-transition-name: ${name};"]`))
      const pictured = (part: string) => pictures.map(({ effect }) => new RegExp(`^::view-transition-${part}\\((page-room-\\d+)\\)`).exec((effect as KeyframeEffect).pseudoElement ?? '')?.[1])
      const was = pictured('old')
      const early = pictured('new').filter((name) => name && !was.includes(name) && !late.includes(name))
      for (const animation of pictures) animation.currentTime = 200
      return { early, late: late.map((name) => [css('new', name).opacity, css('group', name).zIndex]), out: out.map((name) => css('old', name).clipPath) }
    })
    expect(seen.late.length).toBeGreaterThan(0)
    // Closing, the others move up over what comes into view.
    if (!open) expect(seen.early).toEqual([])
    expect(seen.late).toEqual(seen.late.map(() => ['0', 'auto']))
    expect(seen.out).toEqual(seen.out.map(() => 'none'))
    // One that is not to be seen moving ends this one.
    await page.evaluate((to) => window.setRoom(to, { animate: false }), open)
    await expect.poll(() => moving(page)).toBe(0)
  }
})

test('the readings beside the price chart change column as one part, and cross nothing on the way', async ({ page, context, baseURL }) => {
  // They stand there while the companies’ figures are closed.
  await context.addCookies([{ name: 'model_lab_preview', value: 'access=closed', url: baseURL! }])
  await page.setViewportSize({ width: 1200, height: 900 })
  await openPage(page, '/stocks/QAS')
  for (const open of [true, false]) {
    await page.evaluate((room) => { void window.setRoom(room) }, open)
    await expect.poll(() => moving(page), { intervals: [20] }).toBeGreaterThan(4)
    const seen = await page.evaluate(() => {
      for (const animation of document.getAnimations()) { animation.pause(); animation.currentTime = 200 }
      const within = (text: RegExp) => [...document.querySelectorAll('main span, main dt')].find((part) => text.test(part.textContent!) && part.checkVisibility())!.closest<HTMLElement>('[style*="view-transition-name"]')!.style.viewTransitionName
      const names = [within(/^Research score$/), within(/^RSI \(14 days\)/)]
      const opacity = getComputedStyle(document.documentElement, `::view-transition-new(${names[1]})`).opacity
      for (const animation of document.getAnimations()) animation.finish()
      return { together: names[0] === names[1], opacity }
    })
    expect(seen).toEqual({ together: true, opacity: '0' })
    await expect.poll(() => moving(page)).toBe(0)
  }
})

test('a drawing that has another form in a wide page gives way to it at once', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await openPage(page, '/stocks/QAS/financials')
  const forms = page.locator('#sales-flow svg')
  await page.evaluate(() => window.setRoom(true))
  await boxes(page)
  await page.evaluate(() => { void window.setRoom(false) })
  await expect.poll(() => moving(page), { intervals: [20] }).toBeGreaterThan(4)
  expect(await forms.count()).toBeGreaterThan(0)
  const seen = await forms.evaluateAll((all) => {
    for (const animation of document.getAnimations()) { animation.pause(); animation.currentTime = 200 }
    const names = new Set(all.filter((form) => form.checkVisibility() && form.getBoundingClientRect().height > 100).map((form) => form.closest<HTMLElement>('[style*="view-transition-name"]')?.style.viewTransitionName))
    return [...names].map((name) => name && getComputedStyle(document.documentElement, `::view-transition-new(${name})`).opacity)
  })
  expect(seen).toEqual(seen.map(() => '1'))
  expect(seen.length).toBeGreaterThan(0)
  // It grows as what stands beside it makes room, so that neither is drawn over the other.
  const over = await forms.evaluateAll((all) => {
    const root = document.documentElement
    const group = (part: HTMLElement) => {
      const { width, transform, clipPath } = getComputedStyle(root, `::view-transition-group(${part.style.viewTransitionName})`)
      const left = new DOMMatrix(transform).e
      const cut = /^inset\(\S+ (-?[\d.]+)px/.exec(clipPath)?.[1]
      return { left, right: left + parseFloat(width) - Number(cut ?? 0) }
    }
    const form = all.filter((one) => one.checkVisibility() && one.getBoundingClientRect().height > 100).map((one) => one.closest<HTMLElement>('[style*="view-transition-name"]')!)[0]
    const beside = [...document.querySelectorAll<HTMLElement>('#sales-flow [style*="view-transition-name"]')].filter((one) => one.checkVisibility() && one.getBoundingClientRect().left >= form.getBoundingClientRect().right
      && one.getBoundingClientRect().bottom > form.getBoundingClientRect().top)
    return [100, 140, 200, 260, 330, 420].flatMap((time) => {
      for (const animation of document.getAnimations()) animation.currentTime = time
      return beside.map((one) => group(form).right - group(one).left)
    })
  })
  expect(over.length).toBeGreaterThan(0)
  expect(Math.max(...over)).toBeLessThanOrEqual(1)
})

for (const width of [390, 1050, 1440]) test(`at ${width} px each chapter of Methodology has a row of its own`, async ({ page }) => {
  await page.setViewportSize({ width, height: 900 })
  await openPage(page, '/stocks/QAS/methodology')
  const chapters = await page.locator('[data-arrival-part="content"] section').evaluateAll((sections) =>
    sections.map((section) => section.getBoundingClientRect()).map(({ top, bottom, width }) => ({ top, bottom, width })))
  expect(chapters.length).toBeGreaterThan(4)
  for (const [index, { top }] of chapters.entries()) if (index) expect(top).toBeGreaterThanOrEqual(chapters[index - 1].bottom - 1)
})

test('while it opens, the page behind the parts reaches the column', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await openPage(page, '/stocks/QAS')
  await page.evaluate(() => { void window.setRoom(true) })
  await expect.poll(() => moving(page), { intervals: [20] }).toBeGreaterThan(4)
  const seen = await page.evaluate(() => {
    for (const animation of document.getAnimations()) { animation.pause(); animation.currentTime = 500 }
    return ['old', 'new'].map((picture) => getComputedStyle(document.documentElement, `::view-transition-${picture}(root)`).opacity)
  })
  expect(seen).toEqual(['1', '0'])
})

for (const width of [1280, 1440]) test(`while it opens at ${width} px, all that is on view is on its way with the rest`, async ({ page }) => {
  test.slow()
  await page.setViewportSize({ width, height: 900 })
  const counts: Record<string, number> = {}
  for (const tab of ['', '/fundamentals', '/financials', '/valuation', '/rankings', '/events', '/relationships', '/business', '/ownership', '/methodology']) {
    await openPage(page, `/stocks/QAS${tab}`)
    await page.evaluate(() => { void window.setRoom(true) })
    await expect.poll(() => moving(page), { intervals: [20] }).toBeGreaterThan(4)
    const { behind, over, crossing } = await page.evaluate(() => {
      for (const animation of document.getAnimations()) animation.pause()
      const texts = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
      const behind: string[] = []
      while (texts.nextNode()) {
        const text = texts.currentNode
        const holder = text.parentElement!
        if (!text.nodeValue!.trim() || holder.closest('script, style, svg, [data-page-room-column], .sr-only') || !holder.checkVisibility({ visibilityProperty: true, opacityProperty: true })) continue
        const range = document.createRange()
        range.selectNodeContents(text)
        const { top, bottom, left, right, width } = range.getBoundingClientRect()
        if (width <= 1 || bottom <= 0 || top >= window.innerHeight || right <= 0 || left >= document.body.clientWidth) continue
        if (!holder.closest('[style*="view-transition-name"]')) behind.push(text.nodeValue!.trim())
      }
      // A part goes at most to the side of its own column.
      const at = (time: number) => {
        for (const animation of document.getAnimations()) animation.currentTime = time
        // The assistant's own button is no part of the page: here, without its panel, it stays where it is.
        return [...document.querySelectorAll<HTMLElement>('[style*="view-transition-name"]')].filter((part) => !part.closest('[data-assistant]')).map(({ style }) => {
          const { transform, width } = getComputedStyle(document.documentElement, `::view-transition-group(${style.viewTransitionName})`)
          return transform === 'none' ? null : new DOMMatrix(transform).e + parseFloat(width) / 2
        })
      }
      const [from, to] = [at(0), at(559)]
      const over = getComputedStyle(document.documentElement, '::view-transition-group(page-room-column)').zIndex
      return { behind, over, crossing: from.filter((x, index) => x !== null && to[index] !== null && Math.abs(x / window.innerWidth - to[index]! / document.body.clientWidth) > 0.35).length }
    })
    expect(behind, tab).toEqual([])
    expect(crossing, tab).toBe(0)
    expect(over).toBe('2')
    counts[tab] = await moving(page)
  }
  // Each part costs work on every frame.
  expect(Math.max(...Object.values(counts)), JSON.stringify(counts)).toBeLessThan(60)
})

test('under 1200 px the page keeps its width', async ({ page }) => {
  await page.setViewportSize({ width: 1199, height: 900 })
  await openPage(page, '/stocks/QAS/fundamentals')
  await page.evaluate(() => window.setRoom(true))
  expect(await page.evaluate(() => document.body.clientWidth)).toBe(1199)
})

test('the page moves as one with the column, and what the reader was reading stays there', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await openPage(page, '/stocks/QAS/fundamentals')
  // In the middle of a chapter, and near the end, where a page not yet at its full height is too short.
  for (const [chapter, past] of [['#free-cash-flow', 0], ['#dividends', 120]] as const) {
    await page.locator(chapter).evaluate((element, by) => window.scrollTo({ top: element.getBoundingClientRect().top + window.scrollY + by, behavior: 'instant' }), past)
    await boxes(page)
    const before = await topOf(page, chapter)
    for (const open of [true, false]) {
      await page.evaluate((to) => { void window.setRoom(to) }, open)
      await expect.poll(() => moving(page)).toBeGreaterThan(4)
      await expect.poll(() => moving(page)).toBe(0)
      expect(await page.evaluate(() => document.body.clientWidth)).toBe(open ? 1440 - ROOM : 1440)
      await boxes(page)
      expect(Math.abs(await topOf(page, chapter) - before), `${chapter} ${open ? 'opened' : 'closed'}`).toBeLessThanOrEqual(4)
    }
  }
})

test('a second press ends the first movement and the last one asked for wins', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await openPage(page, '/stocks/QAS')
  const widths = await page.evaluate(async () => {
    const seen: number[] = []
    for (const presses of [[true, false], [true, false, true]]) {
      await Promise.all(presses.map((open) => window.setRoom(open)))
      seen.push(document.body.clientWidth)
    }
    void window.setRoom(false)
    await new Promise((done) => setTimeout(done, 200))
    await window.setRoom(true)
    return [...seen, document.body.clientWidth]
  })
  expect(widths).toEqual([1440, 1440 - ROOM, 1440 - ROOM])
  // One that is not to be seen moving ends the one on screen too.
  await page.evaluate(() => { void window.setRoom(false) })
  await expect.poll(() => moving(page), { intervals: [20] }).toBeGreaterThan(4)
  await page.evaluate(() => {
    for (const animation of document.getAnimations()) animation.pause()
    void window.setRoom(true, { animate: false })
  })
  await expect.poll(() => moving(page), { timeout: 2_000 }).toBe(0)
  await expect(page.locator('html')).not.toHaveAttribute('data-page-room-moving')
  await expect(page.locator('[style*="view-transition-name"]')).toHaveCount(0)
})

test('a press while the page moves counts', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await openPage(page, '/stocks/QAS')
  await page.evaluate(() => { void window.setRoom(true) })
  await expect.poll(() => moving(page), { intervals: [20] }).toBeGreaterThan(4)
  // Holds the pictures half-way, so that a slow machine still presses during the movement.
  await page.evaluate(() => { for (const animation of document.getAnimations()) animation.pause() })
  await page.mouse.click(1300, 350)
  await expect.poll(() => page.evaluate(() => document.body.clientWidth)).toBe(1440)
})

test.describe('with reduced motion', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce' } })
  test('the page changes at once', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await openPage(page, '/stocks/QAS')
    const [width, moves] = await page.evaluate(() => {
      void window.setRoom(true)
      return [document.body.clientWidth, document.documentElement.hasAttribute('data-page-room-moving')]
    })
    expect(width).toBe(1440 - ROOM)
    expect(moves).toBe(false)
  })
})

test('the expanded chart covers the column; a header menu stays in the page', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await openPage(page, '/stocks/QAS')
  await page.evaluate(() => window.setRoom(true, { animate: false }))
  const onColumn = () => page.evaluate(() => Boolean(document.elementFromPoint(1300, 450)?.closest('[data-page-room-column]')))

  await page.getByRole('button', { name: 'Today' }).click()
  const menu = page.locator('.site-header__backdrop')
  await expect(menu).toBeVisible()
  expect(await menu.evaluate((element) => element.getBoundingClientRect().right)).toBeLessThanOrEqual(1440 - ROOM)
  expect(await onColumn()).toBe(true)
  await page.keyboard.press('Escape')

  await page.getByRole('button', { name: 'Expand chart' }).click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await expect.poll(onColumn).toBe(false)
})

test.describe('the mark', () => {
  const mark = (page: Page) => page.locator('[data-place-mark]')
  /** How far the mark's edges are from the block's: the first tall part of the chapter. */
  const apart = (page: Page, chapter: string) => page.evaluate((id) => {
    const main = document.querySelector(`#${id} [data-chapter-main]`)!
    const mark = document.querySelector('[data-place-mark]')!.getBoundingClientRect()
    const box = [...main.children].find((child) => child.getBoundingClientRect().height > 100)!.getBoundingClientRect()
    return Math.max(...(['left', 'top', 'right', 'bottom'] as const).map((side) => Math.abs(mark[side] - box[side])))
  }, chapter)

  test('stands on the main block, follows it and takes no press', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await openPage(page, '/stocks/QAS/fundamentals')
    await page.evaluate(() => window.room.markPlace('revenue'))
    await expect.poll(() => apart(page, 'revenue')).toBeLessThanOrEqual(1)
    await expect(mark(page)).toHaveAttribute('aria-hidden', 'true')
    await page.evaluate(() => window.setRoom(true, { animate: false }))
    await expect.poll(() => apart(page, 'revenue')).toBeLessThanOrEqual(1)
    await page.setViewportSize({ width: 390, height: 844 })
    await expect.poll(() => apart(page, 'revenue')).toBeLessThanOrEqual(1)
    const { pressed, clipped } = await mark(page).evaluate((element) => {
      element.scrollIntoView({ block: 'center', behavior: 'instant' })
      const { left, top } = element.firstElementChild!.getBoundingClientRect()
      return { pressed: Boolean(document.elementFromPoint(left + 15, top + 15)?.closest('[data-place-mark]')), clipped: left < 0 }
    })
    expect(pressed).toBe(false)
    expect(clipped).toBe(false)
  })

  test('follows a block of words too, a little apart from what has no border', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await openPage(page, '/stocks/QAS/ownership')
    await page.evaluate(() => window.room.markPlace('who-owns'))
    await expect.poll(() => apart(page, 'who-owns')).toBeCloseTo(14, 0)
    await page.evaluate(() => window.setRoom(true, { animate: false }))
    await expect.poll(() => apart(page, 'who-owns')).toBeCloseTo(14, 0)
    // Neither the outline nor the star is over words, or out of the page.
    for (const width of [1440, 390]) {
      await page.setViewportSize({ width, height: 844 })
      for (const chapter of ['who-owns', 'buybacks']) {
        await page.evaluate((id) => window.room.markPlace(id), chapter)
        await expect.poll(() => page.evaluate((id) => {
          const mark = document.querySelector('[data-place-mark]')!
          const [line, star] = [mark, mark.firstElementChild!].map((part) => part.getBoundingClientRect())
          const words = document.createTreeWalker(document.getElementById(id)!, NodeFilter.SHOW_TEXT)
          const covered: string[] = []
          while (words.nextNode()) {
            const range = document.createRange()
            range.selectNodeContents(words.currentNode)
            for (const box of range.getClientRects()) {
              if (!box.width || !words.currentNode.nodeValue!.trim()) continue
              const inside = box.top >= line.top && box.bottom <= line.bottom && box.left >= line.left && box.right <= line.right
              const outside = box.bottom <= line.top || box.top >= line.bottom || box.right <= line.left || box.left >= line.right
              const underStar = box.right > star.left && box.left < star.right && box.bottom > star.top && box.top < star.bottom
              if ((!inside && !outside) || underStar) covered.push(words.currentNode.nodeValue!)
            }
          }
          return { covered, inPage: line.left >= 0 && line.right <= document.body.clientWidth && star.right <= document.body.clientWidth }
        }, chapter), { message: `${chapter} at ${width}` }).toEqual({ covered: [], inPage: true })
      }
    }
  })

  test('there is one at a time, and it goes when asked and with the page', async ({ page }) => {
    await openPage(page, '/stocks/QAS/fundamentals')
    await page.evaluate(() => { window.room.markPlace('revenue'); window.room.markPlace('dividends') })
    await expect(mark(page)).toHaveCount(1)
    await page.evaluate(() => window.room.markPlace(null))
    await expect(mark(page)).toHaveCount(0)
    await page.evaluate(() => window.room.markPlace('revenue'))
    await expect(mark(page)).toHaveCount(1)
    await page.getByRole('navigation').getByRole('link', { name: 'Valuation', exact: true }).first().click()
    await expect(page).toHaveURL(/\/valuation/)
    await expect(mark(page)).toHaveCount(0)
  })
})

test('a page without the assistant carries no room, no column and no mark', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/stocks/QAS/fundamentals')
  await hydrated(page)
  const found = await page.evaluate(() => ({
    width: document.body.clientWidth,
    header: document.querySelector('.site-header')!.getBoundingClientRect().width,
    shapes: document.querySelectorAll('[data-page-room-column], [data-place-mark], [data-assistant-panel], [data-assistant-bar]').length,
    rules: [...document.styleSheets].flatMap((sheet) => [...sheet.cssRules]).filter(({ cssText }) => cssText.includes('data-page-room')).length,
  }))
  expect(found).toEqual({ width: 1440, header: 1440, shapes: 0, rules: 0 })
})
