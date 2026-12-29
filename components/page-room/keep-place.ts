import { PLACE_KEPT_EVENT } from './place-kept'

const CHARTS_SETTLE_MS = 500

/** The first thing the reader sees under `line`, and what holds it, outermost first. */
function readAt(line: number): Element[] {
  const held: Element[] = []
  let within: Element = document.body
  for (;;) {
    const next = within instanceof SVGElement ? undefined : [...within.children].find((child) => {
      const { bottom, height } = child.getBoundingClientRect()
      return height > 0 && bottom > line && !/fixed|sticky/.test(getComputedStyle(child).position)
    })
    if (!next) return held
    held.push(next)
    if (next.getBoundingClientRect().top >= line) return held
    within = next
  }
}

/**
 * Remembers what stands at the top of the reader's screen, under the header. The answer puts it
 * back there after the page has been laid out again.
 */
export function keepPlace(): () => void {
  if (window.scrollY <= 0) return () => {}
  const line = Math.max(0, document.querySelector('.site-header')?.getBoundingClientRect().bottom ?? 0)
  const places = readAt(line).map((element) => {
    const { top, height } = element.getBoundingClientRect()
    return { element, top, share: Math.min(1, Math.max(0, (line - top) / height)), height }
  }).reverse()
  /** Whether the place is back: a page still too short cannot scroll far enough. */
  const put = () => {
    // A drawing for the old width may have given way to another one: what held it stands for it.
    const place = places.find(({ element }) => element.isConnected && element.getBoundingClientRect().height > 0)
    if (!place) return true
    const offBy = () => {
      const { top, height } = place.element.getBoundingClientRect()
      return (top + place.share * height) - (place.top + place.share * place.height)
    }
    window.scrollBy({ top: offBy(), behavior: 'instant' })
    window.dispatchEvent(new Event(PLACE_KEPT_EVENT))
    return Math.abs(offBy()) <= 1
  }
  return () => {
    if (put()) return
    // Charts take their new height a little after the page.
    const heights = new ResizeObserver(() => { if (put()) heights.disconnect() })
    heights.observe(document.body)
    window.setTimeout(() => heights.disconnect(), CHARTS_SETTLE_MS)
  }
}
