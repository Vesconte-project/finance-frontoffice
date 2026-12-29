import type { FigureKey } from '@/lib/companies/contract'
import { flyClouds, spotsOf, TRIP_MS, type DrawnCloud } from './fly-clouds'

/*
 * One movement of 420 ms when the page changes shape: the clouds travel to their columns, the
 * names to their line, and the list follows. Every part is measured before the change and
 * played from there after it.
 */
const EASING = 'cubic-bezier(.22, 1, .36, 1)'
/** The rows of the order that move or appear one after the other; the rest are below the screen. */
const ROWS = 14
const ROW_STAGGER_MS = 12

type Point = { left: number; top: number }

export const LEG = 'data-leg'
export const COMPANY = 'data-company'

const pageTop = (element: Element) => element.getBoundingClientRect().top + window.scrollY

/** The names and controls that travel, each by its own id; a hidden one has no place. */
function legsOf(stage: HTMLElement): Map<string, { element: HTMLElement; point: Point }> {
  const legs = new Map<string, { element: HTMLElement; point: Point }>()
  for (const element of stage.querySelectorAll<HTMLElement>(`[${LEG}]`)) {
    const box = element.getBoundingClientRect()
    if (box.width) legs.set(element.getAttribute(LEG)!, { element, point: { left: box.left, top: box.top + window.scrollY } })
  }
  return legs
}

function rowsOnScreen(stage: HTMLElement): Map<string, number> {
  const tops = new Map<string, number>()
  for (const row of stage.querySelectorAll<HTMLElement>(`[${COMPANY}]`)) {
    const { top, bottom } = row.getBoundingClientRect()
    if (bottom > 0 && top < window.innerHeight) tops.set(row.getAttribute(COMPANY)!, top)
  }
  return tops
}

export function createGlide() {
  const moves: Animation[] = []
  let endFlight = () => undefined as void

  const run = (element: Element, x: number, y: number) => {
    if (Math.abs(x) + Math.abs(y) <= 1) return
    moves.push(element.animate([{ transform: `translate(${x}px, ${y}px)` }, { transform: 'none' }], { duration: TRIP_MS, easing: EASING }))
  }

  const stop = () => {
    endFlight()
    endFlight = () => undefined
    moves.splice(0).forEach((move) => move.cancel())
  }

  return {
    stop,
    /** Whether something on the page is still on its way. */
    moving: () => moves.some((move) => move.playState === 'running'),
    /**
     * Measures the page before a change. The function it returns plays the movement after it:
     * `figures` when they change place too, `order` when the companies have a new one.
     */
    begin(stage: HTMLElement, drawn: ReadonlyMap<FigureKey, DrawnCloud>, figures: boolean) {
      stop()
      const list = stage.querySelector<HTMLElement>('[data-list-columns]')!
      const listTop = pageTop(list)
      const legs = figures ? legsOf(stage) : null
      const clouds = figures ? spotsOf(drawn) : null
      const rows = rowsOnScreen(stage)
      return ({ canvas, order }: { canvas: HTMLCanvasElement; order: { symbols: readonly string[]; wasOrdered: boolean } | null }) => {
        if (legs && clouds) {
          const shift = listTop - pageTop(list)
          const now = legsOf(stage)
          endFlight = flyClouds(canvas, clouds, spotsOf(drawn))
          run(list, 0, shift)
          for (const [id, { element, point }] of now) {
            const from = legs.get(id)
            // What stands in the list's heading already moves with the list.
            if (from) run(element, from.point.left - point.left, from.point.top - point.top - (list.contains(element) ? shift : 0))
          }
        }
        if (order) moves.push(...followOrder(stage, order.symbols, order.wasOrdered ? rows : new Map()))
      }
    },
  }
}

/** Each row comes from where it was, or appears if it was not on screen. */
function followOrder(stage: HTMLElement, symbols: readonly string[], tops: ReadonlyMap<string, number>): Animation[] {
  return symbols.slice(0, ROWS).flatMap((symbol, turn) => {
    const item = stage.querySelector(`[${COMPANY}="${CSS.escape(symbol)}"]`)
    const row = item?.querySelector('[data-row]')
    if (!item || !row) return []
    const from = tops.get(symbol)
    const by = from === undefined ? 0 : from - item.getBoundingClientRect().top
    if (from !== undefined && Math.abs(by) < 1) return []
    const frames = from === undefined
      ? [{ opacity: 0.2, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }]
      : [{ transform: `translateY(${by}px)` }, { transform: 'none' }]
    return [row.animate(frames, { duration: TRIP_MS, delay: from === undefined ? turn * ROW_STAGGER_MS : 0, easing: EASING, fill: 'backwards' })]
  })
}
