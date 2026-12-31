/** On a page that is never idle it still draws, a few times a second: it is alive, and follows the height of what it stands behind. */
const AT_LEAST_MS = 250

/**
 * The next frame that comes once the browser has nothing better to do, for a picture that only turns slowly behind the page. React draws a
 * chosen view in small steps between frames: a canvas that asks for every frame takes the processor from it, and on a slow or busy
 * machine the new address stood seconds behind its answer. Returns what cancels it.
 *
 * Without `requestIdleCallback` it is the next frame.
 */
export function onIdleFrame(draw: (now: number) => void): () => void {
  let frame = 0
  const ask = () => { frame = requestAnimationFrame(draw) }
  if (typeof window.requestIdleCallback !== 'function') {
    ask()
    return () => cancelAnimationFrame(frame)
  }
  const idle = window.requestIdleCallback(ask, { timeout: AT_LEAST_MS })
  return () => { window.cancelIdleCallback(idle); cancelAnimationFrame(frame) }
}
