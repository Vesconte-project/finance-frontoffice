/**
 * The blur behind an open header menu is its costly half. A device that cannot
 * afford it keeps the dim alone: html[data-header-backdrop='dim'] (globals.css).
 *
 * Two signals decide. A device that reports very little memory or very few
 * cores starts on the dim. Any other device is watched while a menu opens: an
 * opening is slow when most of its frames miss 40 fps. One slow opening can be
 * a hiccup (the panel's own first layout, a page script, a busy tab), so the
 * blur is dropped only after the second one in the session; from then on the
 * dim alone holds for the rest of the session.
 *
 * A verdict needs at least MIN_FRAMES frames. The watch keeps sampling past
 * SAMPLE_MS until it has them, up to MAX_SAMPLE_MS; a device too slow to
 * render that many frames by then counts as slow.
 *
 * data-header-backdrop='blur' pins the blur and skips the watch (browser QA
 * captures, whose software compositing is slower than any real GPU).
 */
export const BACKDROP_STORAGE_KEY = 'vesconte:header-backdrop'
export const SLOW_OPENINGS_KEY = 'vesconte:header-backdrop-slow'
const SAMPLE_MS = 400
const MAX_SAMPLE_MS = 1200
const SLOW_FRAME_MS = 25
export const MIN_FRAMES = 8
export const SLOW_OPENINGS_TO_DIM = 2
/* A gap this long means the tab was hidden, not that the device is slow. */
const HIDDEN_GAP_MS = 1000

type DeviceHints = Navigator & { deviceMemory?: number }

/* Counted here too, so a browser that blocks storage still decides within the page. */
let slowOpeningsInPage = 0

function readStorage(key: string): string | null {
  try {
    return window.sessionStorage.getItem(key)
  } catch {
    return null
  }
}

function writeStorage(key: string, value: string) {
  try {
    window.sessionStorage.setItem(key, value)
  } catch {
    // Storage can be blocked; the attribute and the in-page count still hold.
  }
}

function dimOnly(root: HTMLElement) {
  root.dataset.headerBackdrop = 'dim'
  writeStorage(BACKDROP_STORAGE_KEY, 'dim')
}

/** Records one slow opening; the second in a session drops the blur. */
function recordSlowOpening(root: HTMLElement) {
  const stored = Number(readStorage(SLOW_OPENINGS_KEY)) || 0
  const count = Math.max(stored, slowOpeningsInPage) + 1
  slowOpeningsInPage = count
  writeStorage(SLOW_OPENINGS_KEY, String(count))
  if (count >= SLOW_OPENINGS_TO_DIM) dimOnly(root)
}

/** Sets the dim-only mode up front when the device or this session already calls for it. */
export function applyBackdropMode(root: HTMLElement) {
  if (root.dataset.headerBackdrop) return
  const hints = navigator as DeviceHints
  const weak = (hints.deviceMemory !== undefined && hints.deviceMemory <= 2)
    || (navigator.hardwareConcurrency > 0 && navigator.hardwareConcurrency <= 2)
  if (weak || readStorage(BACKDROP_STORAGE_KEY) === 'dim') root.dataset.headerBackdrop = 'dim'
}

/**
 * Judges the frame intervals of one opening: 'slow', 'fine', or null when
 * there is no fair verdict (a hidden tab).
 */
export function judgeOpening(intervals: number[], timedOut: boolean): 'slow' | 'fine' | null {
  if (intervals.some((interval) => interval > HIDDEN_GAP_MS)) return null
  if (intervals.length < MIN_FRAMES) return timedOut ? 'slow' : null
  const slow = intervals.filter((interval) => interval > SLOW_FRAME_MS).length
  return slow * 2 > intervals.length ? 'slow' : 'fine'
}

/**
 * Watches the frames right after a menu opens. Returns a stop function for
 * when the menu closes first; a stopped or hidden watch gives no verdict.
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
    const elapsed = now - start
    // The first interval carries the opening's own render; judge the rest.
    const judged = intervals.slice(1)
    const timedOut = elapsed >= MAX_SAMPLE_MS
    if (!timedOut && (elapsed < SAMPLE_MS || judged.length < MIN_FRAMES)) {
      frame = requestAnimationFrame(tick)
      return
    }
    if (judgeOpening(judged, timedOut) === 'slow') recordSlowOpening(root)
  }
  frame = requestAnimationFrame(tick)
  return () => cancelAnimationFrame(frame)
}
