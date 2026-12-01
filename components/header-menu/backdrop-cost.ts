/**
 * The blur behind an open header menu is its costly half. A device that cannot
 * afford it keeps the dim alone: html[data-header-backdrop='dim'] (globals.css).
 *
 * Two signals decide. A device that reports very little memory or very few
 * cores starts on the dim. Any other device is watched while a menu opens: if
 * most frames of that moment miss 40 fps, the blur is dropped for the rest of
 * the session, so the next opening is smooth. A frame that slow leaves few
 * samples in the window, so one is enough for a verdict.
 *
 * data-header-backdrop='blur' pins the blur and skips the watch (browser QA
 * captures, whose software compositing is slower than any real GPU).
 */
const STORAGE_KEY = 'vesconte:header-backdrop'
const SAMPLE_MS = 400
const SLOW_FRAME_MS = 25
const MIN_FRAMES = 1
/* A gap this long means the tab was hidden, not that the device is slow. */
const HIDDEN_GAP_MS = 1000

type DeviceHints = Navigator & { deviceMemory?: number }

function dimOnly(root: HTMLElement) {
  root.dataset.headerBackdrop = 'dim'
  try {
    window.sessionStorage.setItem(STORAGE_KEY, 'dim')
  } catch {
    // Storage can be blocked; the attribute still holds for this page.
  }
}

/** Sets the dim-only mode up front when the device or this session already calls for it. */
export function applyBackdropMode(root: HTMLElement) {
  if (root.dataset.headerBackdrop) return
  const hints = navigator as DeviceHints
  const weak = (hints.deviceMemory !== undefined && hints.deviceMemory <= 2)
    || (navigator.hardwareConcurrency > 0 && navigator.hardwareConcurrency <= 2)
  let remembered = false
  try {
    remembered = window.sessionStorage.getItem(STORAGE_KEY) === 'dim'
  } catch {
    remembered = false
  }
  if (weak || remembered) root.dataset.headerBackdrop = 'dim'
}

/**
 * Watches the frames right after a menu opens. Returns a stop function for
 * when the menu closes first; a hidden tab produces no frames and no verdict.
 */
export function watchBackdropCost(root: HTMLElement): () => void {
  if (root.dataset.headerBackdrop) return () => {}
  const intervals: number[] = []
  let frame = 0
  let start = 0
  let last = 0
  const tick = (now: number) => {
    if (start === 0) {
      start = now
    } else {
      intervals.push(now - last)
    }
    last = now
    if (now - start < SAMPLE_MS) {
      frame = requestAnimationFrame(tick)
      return
    }
    // The first interval carries the opening's own render; judge the rest.
    const rest = intervals.slice(1)
    if (rest.length < MIN_FRAMES || rest.some((interval) => interval > HIDDEN_GAP_MS)) return
    const slow = rest.filter((interval) => interval > SLOW_FRAME_MS).length
    if (slow * 2 > rest.length) dimOnly(root)
  }
  frame = requestAnimationFrame(tick)
  return () => cancelAnimationFrame(frame)
}
