import { expect, test, type Page } from '@playwright/test'
import { fixtureId } from '../lib/model-lab/fixtures/random'
import { hydrated } from './fixtures/hydrated'
import { streamed } from './fixtures/streaming'

/*
 * The growth chart of the Model Lab (components/model-lab/EquityChart.tsx) is shorter where its box is narrow. What the server sends
 * has that height already: nothing under it moves when the page's script starts.
 */

const run = (key: string) => fixtureId(key), SET = `/lab/runs/${run('results:set-1')}`
/** `shortest`: of its charts at these widths. Two runs compared have theirs behind a line on a phone, and as tall as elsewhere where it shows. */
const PAGES: readonly (readonly [what: string, path: string, state: string, shortest: number])[] = [
  ['a run', `/lab/runs/${run('test:one-3')}`, 'role=investor;detail=v2', 150],
  ['a set of runs', SET, 'role=investor;plan=pro;detail=v2;set=kept', 150],
  ['the latest run of a thesis', `/lab/theses/${run('thesis:cheap')}`, 'role=investor;plan=pro', 150],
  ['two runs compared', `/lab/compare?runs=${run('test:one-1')},${run('test:one-4')}`, 'role=investor;plan=pro', 250],
]
/** A phone, the widths about the one at which a chart changes, and wide. */
const WIDTHS = [320, 390, 479, 511, 512, 528, 560, 768, 1440]

for (const [what, path, state, shortest] of PAGES) test(`the growth chart keeps its height when the page's script starts, ${what}`, async ({ page }) => {
  await page.context().addCookies([{ name: 'model_lab_preview', value: encodeURIComponent(state), url: process.env.PLAYWRIGHT_BASE_URL?.trim() || 'http://localhost:3100' }])
  const charts = (on: Page) => on.getByRole('group', { name: /Arrow keys read each day\.$/ }).filter({ visible: true })
  const tall = async (on: Page) => {
    await expect(charts(on).first()).toBeVisible()
    const heights: Record<number, number[]> = {}
    for (const width of WIDTHS) {
      await on.setViewportSize({ width, height: 900 })
      await on.waitForFunction((wide) => innerWidth === wide, width)
      heights[width] = await charts(on).evaluateAll((boxes) => boxes.map((box) => Math.round(box.getBoundingClientRect().height)))
    }
    return heights
  }
  // As the server sends it: none of the page's own files run.
  const sent = await page.context().newPage()
  await sent.route(/\/_next\/static\/.*\.js/, (route) => route.abort())
  await sent.goto(path)
  await streamed(sent)
  const before = await tall(sent)
  await page.goto(path)
  await hydrated(page)
  expect(await tall(page)).toEqual(before)
  // The drawing fills its box.
  await page.setViewportSize({ width: 390, height: 900 })
  await expect.poll(() => charts(page).evaluateAll((boxes) => boxes.every((box) => { const svg = box.querySelector('svg')!, { width, height } = svg.viewBox.baseVal; return height === Math.round(box.getBoundingClientRect().height) && width === Math.round(box.getBoundingClientRect().width) }))).toBe(true)
  // Printed from a phone's window, the box is wider and the script does not measure it again: it keeps the height of its drawing.
  await page.emulateMedia({ media: 'print' })
  const printed = await charts(page).evaluateAll((boxes) => boxes.map((box) => {
    const block = box.parentElement!, screen = box.getBoundingClientRect().height
    block.style.width = '900px'
    const paper = box.getBoundingClientRect()
    block.style.width = ''
    return { wide: paper.width, grew: paper.height - screen }
  }))
  expect(printed).toEqual(printed.map(() => ({ wide: 900, grew: 0 })))
  expect(Math.min(...Object.values(before).flat()), 'the shortest').toBe(shortest)
})
