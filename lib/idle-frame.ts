/** On a page that is never idle it still draws, a few times a second: it is alive, and follows the height of what it stands behind. */
const AT_LEAST_MS = 250
/** At rest a picture turns slowly enough for half the frames of a screen: the next one that comes after this. */
const REST_MS = 20
/** One frame of a screen: a machine that is done with the picture in less has it as often as that. */
const SCREEN_MS = 1000 / 60
/** On a slower one, for each part of the time that a frame took, the parts it then leaves to the page. */
const LEFT_TO_PAGE = 4

/**
 * How long after the start of its last frame a picture asks for the next, when that one took `took`: with what the browser did to
 * show it, and what the page had to do meanwhile. So a view the reader chose is not held back by it on a slow machine.
 */
export const restAfter = (took: number) => (took <= SCREEN_MS ? REST_MS : Math.min(AT_LEAST_MS, took * (1 + LEFT_TO_PAGE)))

/**
 * The next frame that comes once the browser has nothing better to do, for a picture that only turns slowly behind the page. React draws a
 * chosen view in small steps between frames: a canvas that asks for every frame takes the processor from it, and on a slow or busy
 * machine the new address stood seconds behind its answer. `since` is when the last one began. Returns what cancels it.
 *
 * Without `requestIdleCallback` it waits for its rest alone.
 */
export function onIdleFrame(draw: (now: number) => void, since: number): () => void {
  let frame = 0, rest = 0
  const ask = () => {
    const took = performance.now() - since
    rest = window.setTimeout(() => { frame = requestAnimationFrame(draw) }, restAfter(took) - took)
  }
  if (typeof window.requestIdleCallback !== 'function') {
    ask()
    return () => { window.clearTimeout(rest); cancelAnimationFrame(frame) }
  }
  const idle = window.requestIdleCallback(ask, { timeout: AT_LEAST_MS })
  return () => { window.cancelIdleCallback(idle); window.clearTimeout(rest); cancelAnimationFrame(frame) }
}
