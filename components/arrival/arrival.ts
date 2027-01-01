/** The event an arrival sends a fold that hides its target, to open it. */
export const FOLD_OPEN_EVENT = 'lab:fold-open'

/**
 * - `already_visible`: it was on screen, nothing moved;
 * - `empty`: its place is there, with nothing in it but "Being built";
 * - `not_on_this_page`: the page is drawn and has no such chapter;
 * - `timeout`: the page did not show its content;
 * - `cancelled`: the reader scrolled, pressed Esc or went elsewhere.
 */
export type JumpOutcome = 'done' | 'already_visible' | 'empty' | 'not_on_this_page' | 'timeout' | 'cancelled'

/** What of a chapter comes to the top of what can be seen: the chapter, or its main block alone. */
export type Shown = 'chapter' | 'block'

/** An element by its id, or a scroll position to return to. */
export type ArrivalTarget = { id: string; show?: Shown } | { top: number }

/** Scrolls through the page's scroll runtime, which owns any scroll in flight. */
export type Glide = (top: number, smooth: boolean) => void

/** The page is still on its way after this long: the arrival says so (as a swipe between tabs does) and goes on waiting. */
const TIMEOUT_MS = 10000
/** The target stays in place until the page has kept its size this long (streamed blocks). */
const SETTLE_MS = 2000
/** Steady this long, the arrival is announced; it still follows blocks that come later. */
const STEADY_MS = 200
/** A drawn page without the chapter does not have it; a new page may be between two loading marks. */
const ABSENT_MS = 300
/** A smooth scroll that has not ended by now is finished at once. */
const GLIDE_MS = 1500

/**
 * A phone's company header folds by a few pixels once the page scrolls, which moves the target and
 * can unfold it again. Moves this small are followed only so many times.
 */
const HEADER_FOLD_PX = 24
const HEADER_FOLLOWS = 2

const SCROLL_KEYS = new Set(['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End', ' ', 'Tab'])

/** The content of the page on screen, under its header, where the page says which it is. */
export const pageContent = () => document.querySelector<HTMLElement>('[data-arrival-part="content"]')
/** An address part as text; one that is not valid percent-encoding stays as it is. */
export function decoded(part: string): string {
  try { return decodeURIComponent(part) } catch { return part }
}
const currentPath = () => decoded(window.location.pathname)
const isLoading = (area: ParentNode) => area.querySelector('[data-ticker-research-loading]') !== null
const lastTop = () => Math.max(0, document.documentElement.scrollHeight - window.innerHeight)

/** Under this height nothing in a chapter stands out as its main block. */
const MIN_BLOCK_PX = 80
/** Room above a block brought to the top, for its mark; a phone's header is taller than a chapter's own margin counts. */
const BLOCK_MARGIN_PX = 28

/** The chapter's main block: the first part at least half as tall as the tallest one, else all of it. */
export function mainBlock(chapter: Element): Element {
  const main = chapter.querySelector('[data-chapter-main]')
  if (!main) return chapter
  const parts = [...main.children].map((part) => ({ part, height: part.getBoundingClientRect().height }))
  const tallest = Math.max(0, ...parts.map(({ height }) => height))
  if (tallest < MIN_BLOCK_PX) return main
  return parts.find(({ height }) => height >= tallest / 2)!.part
}

/** Where the target's top is on the screen, and where it rests, under the header. */
function placement(target: Element, show: Shown = 'chapter') {
  const margin = parseFloat(getComputedStyle(target).scrollMarginTop) || 0
  return show === 'block'
    ? { top: mainBlock(target).getBoundingClientRect().top, margin: margin + BLOCK_MARGIN_PX }
    : { top: target.getBoundingClientRect().top, margin }
}

function restingTop(target: Element, show?: Shown): number {
  const { top, margin } = placement(target, show)
  return Math.min(lastTop(), Math.max(0, window.scrollY + top - margin))
}

/** The drawn element with this id on the page's content; null while it loads or when it is not there. */
export function targetOnPage(id: string): HTMLElement | null {
  const area = pageContent() ?? document.body
  return isLoading(area) ? null : area.querySelector<HTMLElement>(`#${CSS.escape(id)}`)
}

/**
 * Its top is below the header and in the upper half of the screen (for a block, close to the
 * header, since the lower half may be covered), or the page cannot scroll it higher.
 */
export function inView(target: Element, show?: Shown): boolean {
  const { top, margin } = placement(target, show)
  const lowest = show === 'block' ? margin + window.innerHeight / 10 : window.innerHeight / 2
  return (top >= margin - 1 && top <= lowest) || Math.abs(restingTop(target, show) - window.scrollY) <= 1
}

/** Nothing in it but its heading, a note and "Being built". A chapter's detail column does not count. */
export function onlyBeingBuilt(target: Element): boolean {
  const main = target.querySelector('[data-chapter-main]') ?? target
  if (!main.querySelector('[data-being-built]')) return false
  const rest = main.cloneNode(true) as Element
  rest.querySelectorAll('[data-being-built], [data-being-built-badge], [data-chapter-note], h2, h3, h4').forEach((element) => element.remove())
  return !rest.textContent?.trim() && !rest.querySelector('svg, canvas, img')
}

let stopCurrent: (() => void) | null = null
let stopLate: (() => void) | null = null

/** Gives up an arrival that has not shown its target by its timeout: `late` stays unanswered. */
export const endLateArrival = () => stopLate?.()

/**
 * Brings a target of the page at `path` into view, the page being this one or one the router is
 * opening. It waits for the address, then for a loading mark to leave the page's content,
 * then for the target, and keeps the target in place while blocks above it still stream in. The
 * reader's own scroll ends it. A new arrival replaces the one before.
 *
 * A target that comes after `outcome` was `timeout` is placed all the same, and `late` tells how it
 * ended. It is not placed, and `late` is `cancelled`, when the reader has scrolled or pressed since.
 *
 * Across pages it scrolls natively, not through Lenis: right after a client navigation Lenis still
 * holds the last page's height and would stop short; a native jump is read by Lenis as the
 * reader's own. `glide` is for a target on the page already shown.
 */
export function arrive(path: string, target: ArrivalTarget, glide?: Glide): { outcome: Promise<JumpOutcome>; late: Promise<JumpOutcome>; cancel: () => void } {
  stopCurrent?.()
  const from = currentPath(), began = performance.now()
  let tell!: (outcome: JumpOutcome) => void
  let tellLate!: (outcome: JumpOutcome) => void
  const outcome = new Promise<JumpOutcome>((done) => { tell = done })
  const late = new Promise<JumpOutcome>((done) => { tellLate = done })
  let isLate = false
  let readerMoved = false
  let placed = false
  let gliding = 0
  let smallMoves = 0
  let frame = 0
  let absent = 0
  let steady = 0
  let settle = 0

  const stop = () => {
    window.clearTimeout(timeout)
    window.clearTimeout(gliding)
    window.clearTimeout(absent)
    window.clearTimeout(steady)
    window.clearTimeout(settle)
    cancelAnimationFrame(frame)
    mutations.disconnect()
    sizes.disconnect()
    folds.disconnect()
    for (const type of ['wheel', 'touchstart', 'pointerdown', 'keydown']) window.removeEventListener(type, onInput)
    if (stopCurrent === cancel) stopCurrent = null
    if (stopLate === stop) stopLate = null
  }
  // The first answer stands: ending an arrival already announced changes nothing.
  const end = (result: JumpOutcome) => { stop(); tell(result) }
  // A late target that never showed has nothing more to tell.
  const giveUp = () => (isLate && !placed ? stop() : end('cancelled'))
  const cancel = () => {
    if (gliding) glide?.(window.scrollY, false)
    giveUp()
  }
  const runLate = () => {
    if (isLate) return
    isLate = true
    stopLate = stop
    tell('timeout')
    tell = tellLate
  }
  const onInput = (event: Event) => {
    if (event instanceof KeyboardEvent && event.key !== 'Escape') {
      const typing = event.target instanceof HTMLElement && event.target.closest('input, textarea, select, [contenteditable]')
      if (typing || !SCROLL_KEYS.has(event.key)) return
    }
    if (isLate && !placed) readerMoved = true
    else cancel()
  }

  const announce = () => {
    const element = 'id' in target ? targetOnPage(target.id) : null
    // A place that still waits for its block says nothing yet; one that had nothing to show is gone.
    if (element?.hasAttribute('data-arrival-waits') && performance.now() - began < TIMEOUT_MS) return rest()
    if ('id' in target && !element) return tell('not_on_this_page')
    tell(element && onlyBeingBuilt(element) ? 'empty' : 'done')
  }

  const place = () => {
    if (currentPath() !== path) {
      // The router went somewhere else.
      if (currentPath() !== from) giveUp()
      return
    }
    const content = pageContent()
    if (isLoading(content ?? document)) {
      window.clearTimeout(absent)
      absent = 0
      return
    }
    const element = 'id' in target ? targetOnPage(target.id) : null
    if ('id' in target && !element) {
      absent ||= window.setTimeout(() => {
        // A page that failed, or a reached limit, draws no chapter at all: that says nothing about its places.
        const failed = content && !content.querySelector('[data-research-chapter]') && content.querySelector('[data-prompt-panel]:not([data-status="empty"])')
        if (failed) runLate()
        else end('not_on_this_page')
      }, content ? ABSENT_MS : SETTLE_MS)
      return
    }
    window.clearTimeout(absent)
    if (readerMoved) return end('cancelled')
    // A row folded on a phone opens its fold first, as the browser does for a full load.
    const fold = element?.closest('[data-fold]')
    if (element && fold && !element.checkVisibility()) {
      fold.dispatchEvent(new Event(FOLD_OPEN_EVENT))
      return // The opened fold resizes the page, and the row is placed on that frame.
    }
    const show = 'id' in target ? target.show : undefined
    const top = element ? restingTop(element, show) : Math.min(lastTop(), (target as { top: number }).top)
    if (!placed) {
      placed = true
      if (stopLate === stop) stopLate = null
      window.clearTimeout(timeout)
      if (glide) {
        const started = performance.now()
        gliding = window.setTimeout(function follow() {
          const goal = element ? restingTop(element, show) : top
          if (Math.abs(goal - window.scrollY) > 1 && performance.now() - started < GLIDE_MS) {
            gliding = window.setTimeout(follow, 50)
            return
          }
          gliding = 0
          glide(goal, false)
          rest()
        }, 50)
        glide(top, true)
        return
      }
    }
    if (gliding) return
    const off = Math.abs(top - window.scrollY)
    if (off > 1 && off <= HEADER_FOLD_PX && ++smallMoves > HEADER_FOLLOWS) return
    if (off > 1) window.scrollTo({ top, behavior: 'instant' })
    rest()
  }
  const rest = () => {
    window.clearTimeout(steady)
    window.clearTimeout(settle)
    steady = window.setTimeout(announce, STEADY_MS)
    settle = window.setTimeout(stop, SETTLE_MS)
  }
  const placeOnFrame = () => {
    cancelAnimationFrame(frame)
    frame = requestAnimationFrame(place)
  }

  const timeout = window.setTimeout(runLate, TIMEOUT_MS)
  const mutations = new MutationObserver(() => { if (!placed) placeOnFrame() })
  mutations.observe(document.body, { childList: true, subtree: true })
  const sizes = new ResizeObserver(placeOnFrame)
  sizes.observe(document.body)
  // The band of a phone folds as the page scrolls, and what stops under it then has another place: `SiteChromeMotion` writes its height there.
  const folds = new MutationObserver(placeOnFrame)
  folds.observe(document.documentElement, { attributes: true, attributeFilter: ['style'] })
  for (const type of ['wheel', 'touchstart', 'pointerdown', 'keydown']) window.addEventListener(type, onInput, { passive: true })
  stopCurrent = cancel
  placeOnFrame()
  return { outcome, late, cancel }
}
