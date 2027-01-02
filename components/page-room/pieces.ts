/** Stands over the page wherever it is scrolled, as the button of the assistant. */
const fixed = (element: Element) => getComputedStyle(element).position === 'fixed'

/** Stands over what scrolls under it now: a sticky part does only once it holds. */
function drawnOver(element: Element): boolean {
  const { position, top } = getComputedStyle(element)
  return position === 'fixed' || (position === 'sticky' && element.getBoundingClientRect().top <= parseFloat(top) + 1)
}

/** A panel: something with a border around it. */
function framed(element: Element): boolean {
  const style = getComputedStyle(element)
  return parseFloat(style.borderLeftWidth) > 0 && parseFloat(style.borderRightWidth) > 0 && parseFloat(style.borderTopWidth) > 0
}

/** Whether one of `parts` is a drawing that fills a good part of the element's height, not an icon. */
const drawing = (element: Element, parts: Iterable<Element>) => [...parts].some((part) => part.matches('svg, canvas')
  && part.getBoundingClientRect().height > element.getBoundingClientRect().height / 3)

const hasText = (element: Element) => [...element.childNodes].some((node) => node.nodeType === Node.TEXT_NODE && node.nodeValue?.trim())

/** A plain box around one panel: the panel is the part. */
const wraps = (element: Element) => element.children.length === 1 && framed(element.firstElementChild!)

/** Its parts reach from side to side. One that holds them at one side only moves them apart from the other. */
function filled(element: Element): boolean {
  const boxes = [...element.children].map((part) => part.getBoundingClientRect()).filter(({ width }) => width > 0)
  return Math.max(...boxes.map(({ right }) => right)) - Math.min(...boxes.map(({ left }) => left)) > element.clientWidth * 0.8
}

/** How far outside the screen, in heights of it, a part may be and still come into it on the way. */
const NEAR = 0.5
/** A part that moves this much of the page's width across it has changed column. */
const ACROSS = 0.3

const NAME = 'view-transition-name'
const CLASS = 'view-transition-class'
/** As strong as the rules of page-room.css, which these come after. */
const MOVING = 'html[data-page-room-moving]'

/** The nearest thing on view around an element that is not, or null for one that left the page. */
function placeOf(element: Element): Element | null {
  let place = element.parentElement
  while (place && !place.checkVisibility()) place = place.parentElement
  return place
}

/** Where the middle of an element stands across the page, from 0 to 1. */
function across(element: Element): number {
  const { left, width } = element.getBoundingClientRect()
  return (left + width / 2) / document.body.clientWidth
}

/**
 * The parts of the page that keep their shape when its width changes, on screen or `near` enough to
 * come into it: panels, and what is narrower than half the page. Anything wider without a frame is
 * looked into, and so is a plain box around parts that are `known`; those stay as they are. So is
 * one without a size, which may hold what stands over the page. What is hidden from assistive
 * technology is a part when it has words, as the legend of a chart. What carries `data-page-room-part`
 * is always one, such as readings that change column together.
 */
function pieces(within: Element, near: number, known: ReadonlyMap<Element, unknown> = new Map(), found: Element[] = []): Element[] {
  const margin = window.innerHeight * near
  for (const child of within.children) {
    if (known.has(child)) continue
    if (getComputedStyle(child).display === 'contents') {
      pieces(child, near, known, found)
      continue
    }
    const box = child.getBoundingClientRect()
    if (!box.width && !box.height && fixed(child)) {
      pieces(child, near, known, found)
      continue
    }
    if (box.width <= 1 || box.height <= 1 || box.bottom <= -margin || box.top >= window.innerHeight + margin || !child.checkVisibility({ visibilityProperty: true, opacityProperty: true })) continue
    if ((child.ariaHidden === 'true' && !child.matches('[data-page-room-part]') && !child.textContent?.trim()) || child.matches('[data-page-room-column]')) continue
    const whole = child.matches('[data-page-room-part]') || drawing(child, child.children) || framed(child) || hasText(child) || !child.children.length
      || (box.width < document.body.clientWidth / 2 && filled(child) && !wraps(child) && ![...known.keys()].some((part) => child.contains(part)))
      || (drawnOver(child) && !child.matches('.site-header'))
      || (child.matches('[data-site-header-row]') && document.documentElement.classList.contains('chrome-scrolled'))
    if (whole) found.push(child)
    else pieces(child, near, known, found)
  }
  return found
}

/**
 * Names the parts on screen, so that the browser moves each to its new place on its own. `changed`
 * is called once the page has its new width: a part that changed column goes out where it was and
 * comes in where it is once the others have made room. What is on screen only now comes in with the
 * rest when the page got narrower (`narrower`), and after them when it got wider and they move up;
 * but another form of the same thing, such as a drawing for a wide page, comes in as the one before goes out,
 * no wider than that one was, and grows as what stands beside it makes room.
 */
export function namePieces(): { changed: (narrower: boolean) => void; forget: () => void } {
  const named = new Map<HTMLElement, { own: string; at: number; right: number }>()
  /** The box of each card is its group's, so that its border keeps its width while its size changes. */
  const boxes = new Map<string, string>()
  const growing: string[] = []
  const sheet = new CSSStyleSheet()
  let count = 0
  const name = (piece: HTMLElement, kinds: string[]) => {
    const own = `page-room-${count++}`
    named.set(piece, { own, at: across(piece), right: piece.getBoundingClientRect().right })
    piece.style.setProperty(NAME, own)
    piece.style.setProperty(CLASS, kinds.join(' ') || 'none')
    return own
  }
  const html = (parts: Element[]) => parts.filter((part): part is HTMLElement => part instanceof HTMLElement)
  const draw = () => sheet.replaceSync([...boxes.values(), ...growing].join('\n'))

  for (const piece of html(pieces(document.body, NEAR))) {
    const isCard = framed(piece)
    const isDrawing = piece.clientWidth >= document.body.clientWidth / 2 && drawing(piece, piece.querySelectorAll('svg, canvas'))
    const isOver = drawnOver(piece) || Boolean(piece.closest('.site-header'))
    const own = name(piece, [...(isOver ? ['page-room-over'] : []), ...(isCard ? ['page-room-card'] : []), ...(isDrawing ? ['page-room-drawing'] : [])])
    if (!isCard) continue
    const { backgroundColor, borderTopWidth, borderTopStyle, borderTopColor, borderTopLeftRadius } = getComputedStyle(piece)
    boxes.set(own, `${MOVING}::view-transition-group(${own}) { box-sizing: border-box; border: ${borderTopWidth} ${borderTopStyle} ${borderTopColor}; border-radius: ${borderTopLeftRadius}; background: ${backgroundColor}; }
${MOVING}::view-transition-image-pair(${own}) { inset: -${borderTopWidth}; }`)
  }
  draw()
  document.adoptedStyleSheets.push(sheet)
  return {
    changed(narrower) {
      const elsewhere: HTMLElement[] = []
      const gone = new Map<Element, number>()
      for (const [piece, { own, at, right }] of named) {
        const stays = piece.checkVisibility()
        // What stands over the page has no column, and nothing to wait for.
        if (stays && (Math.abs(across(piece) - at) <= ACROSS || fixed(piece))) continue
        // It goes out whole: its box is in its picture again.
        if (boxes.has(own)) boxes.set(own, `${MOVING}::view-transition-old(${own}) { clip-path: none; }`)
        if (stays) elsewhere.push(piece)
        else gone.set(piece, right)
      }
      const came = html(pieces(document.body, 0, named))
      for (const piece of elsewhere) name(piece, ['page-room-late'])
      // The place of a part that is gone, where no other part is: what comes in there is that part in its new form.
      // Each with how far across the page the part that is gone reached.
      const places = new Map<Element, number>()
      for (const [piece, right] of gone) {
        const place = placeOf(piece)
        if (place && ![...named.keys()].some((other) => place.contains(other) && !gone.has(other))) places.set(place, Math.max(right, places.get(place) ?? 0))
      }
      for (const piece of came) {
        const reached = [...places].find(([place]) => place.contains(piece))?.[1]
        const waits = !narrower && reached === undefined
        const own = name(piece, fixed(piece) ? ['page-room-over'] : waits ? ['page-room-late'] : [])
        const more = reached === undefined ? 0 : piece.getBoundingClientRect().right - reached
        if (more > 0) growing.push(`${MOVING}::view-transition-group(${own}) { --page-room-more: ${more}px; animation-name: page-room-grow; }`)
      }
      draw()
    },
    forget() {
      for (const { style } of named.keys()) {
        style.removeProperty(NAME)
        style.removeProperty(CLASS)
      }
      document.adoptedStyleSheets = document.adoptedStyleSheets.filter((other) => other !== sheet)
    },
  }
}
