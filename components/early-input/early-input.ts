import { nameOf, ONE_OF, PRESSED, SIGN, WORTH, type EarlyEvent } from '@/lib/early-input'

/**
 * What the reader presses or chooses before React holds that part of the page. The server's page shows the controls at once, and the
 * code comes after: React drops what is pressed until then, and a slider would stand at a place that nothing follows. Here it is kept,
 * and passed on when the part answers, in the order it was made.
 *
 * The listener is in the head of the page (`lib/early-input.ts`), before every other script: this file takes over what it has heard so
 * far, and hears the rest through it.
 *
 * A button pressed again before the page answers was pressed once: a reader who sees nothing happen presses again, and what opens would
 * close. Of a row of which one thing is chosen only the last press counts, and a tick box stays as it was left.
 *
 * Neither React's listener on the page nor its mark on a control says that a press was heard: both are there while the page is not
 * React's yet, and a press is then dropped. Only React's own handlers say it, on the body of every page (`SiteBody`).
 *
 * React can also take a part over within the reader's own event, and then sees no change of a value: that one is heard only when React says
 * that it changed to it. A part that was React's before the event heard all there was to hear: nothing of it is kept, whatever the event.
 * What is written in a field is never changed here: React is only told to look at it. A list keeps its own choice (`BareSelect`).
 */
type Told = { type: string; target: EventTarget | null }
type Early = {
  part: HTMLElement | SVGElement
  kind: 'press' | 'key' | 'value'
  /** What was chosen: nothing of a button. */
  value: string | boolean | null
  event: EarlyEvent
  /** It was React's already, and nothing from before that waited: if React hears the event, it has heard all. */
  known: boolean
  /** React has said once that it holds the part. */
  held: boolean
  /** A press before this one was passed on since: that can have changed the query, which is then the reader's own doing. */
  follows: boolean
}

/** Milliseconds between two tries. */
const AGAIN = 50
/** The keys that move within a drawing or a row of choices. What the others do, the browser says by a click or a new value. */
const KEYS = /^(Arrow(Left|Right|Up|Down)|Home|End|PageUp|PageDown)$/
const TICKED = ['checkbox', 'radio']

/** The boxes and choices of which React has said a change: it hears all the others too, and says them at the click, before the browser does. */
const told = new WeakSet<Element>()

let early: Early[] = [], passing = false, answered = false, timer: ReturnType<typeof setTimeout> | null = null

const isTicked = (part: Element): part is HTMLInputElement => part instanceof HTMLInputElement && TICKED.includes(part.type)
const isTyped = (part: Element): part is HTMLInputElement | HTMLTextAreaElement => part instanceof HTMLTextAreaElement || (part instanceof HTMLInputElement && ![...TICKED, 'password'].includes(part.type))
const valueOf = (part: Element) => (isTicked(part) ? part.checked : isTyped(part) ? part.value : null)
/** React has made it, or is about to take it over: not so a field that another script puts on the page, as that of the sign-in. */
const isReacts = (part: Element) => Object.keys(part).some((key) => key.startsWith('__reactProps$'))
/** A key is of where the reader is: what it does can take the focus and the page there. In a row the key before it has moved the focus on. */
function isAt(part: Element): boolean {
  const { top, bottom } = part.getBoundingClientRect()
  return (part.closest(ONE_OF) ?? part).contains(document.activeElement) && bottom > 0 && top < window.innerHeight
}
/** React tells a change when what is in the part is not what it saw there last: here it is told what it saw. */
const saw = (part: Element, value: string) => (part as { _valueTracker?: { setValue: (value: string) => void } })._valueTracker?.setValue(value)
/** A button that sends its form does so by itself, scripts or not. */
const sends = (part: HTMLButtonElement) => part.form !== null && part.type === 'submit'

/** What of the page an event is of, if it is one to keep. */
function partOf({ type, target }: Told): Pick<Early, 'part' | 'kind'> | null {
  if (!(target instanceof Element) || target.closest('[data-in-person]')) return null
  if (type === 'keydown') return target.matches('button, [tabindex]:not(input, textarea, select, a)') ? { part: target as HTMLElement | SVGElement, kind: 'key' } : null
  // The browser says `input` of a box or a choice only when it has changed: not so a click.
  if (isTicked(target)) return type === 'input' ? { part: target, kind: 'value' } : null
  if (isTyped(target)) return type === 'click' ? null : { part: target, kind: 'value' }
  const part = type === 'click' ? target.closest<HTMLButtonElement>(PRESSED) : null
  return part && !sends(part) ? { part, kind: 'press' } : null
}
/** Whether two presses are of a row of which one thing is chosen. */
function isOneOf(one: Element, other: Element): boolean {
  if (one === other) return true
  if (one instanceof HTMLInputElement && other instanceof HTMLInputElement) return one.type === 'radio' && other.type === 'radio' && one.name !== '' && one.name === other.name && one.form === other.form
  const row = one.closest(ONE_OF)
  return row !== null && row === other.closest(ONE_OF)
}

const unsign = (part: Element) => { for (const sign of part.getAnimations?.() ?? []) if (sign.id === SIGN) sign.cancel() }
function drop(which: (one: Early) => boolean) {
  for (const one of early) if (which(one)) unsign(one.part)
  early = early.filter((one) => !which(one))
}

/**
 * React has the event: nothing of that control, or of its row, is left to pass on. Only a value can be unheard still, when the event itself
 * had React take the part over: React then finds it already changed (`changed`).
 */
export function heard(event: Told) {
  const of = passing ? null : partOf(event)
  if (!of) return
  drop((one) => one.kind === of.kind && (of.kind === 'press' ? isOneOf(one.part, of.part) : one.part === of.part && (of.kind === 'key' || one.known)))
  unsign(of.part)
}
/** React has a change, of the value that was chosen or of the old one. */
export function changed({ target }: Told) {
  if (passing) return
  if (!(target instanceof Element) || !isTicked(target)) return drop((one) => one.part === target && one.value === valueOf(one.part))
  told.add(target)
  // The reader's latest choice: what waited of this box, or of its group, was before it.
  drop((one) => one.kind === 'value' && isOneOf(one.part, target))
}
/** React holds the part that was asked. */
export function answers() { answered = true }

function pass({ part, kind, value, event }: Early) {
  passing = true
  try {
    if (kind === 'key') {
      const { key, code, shiftKey, altKey, ctrlKey, metaKey } = event as KeyboardEvent
      part.dispatchEvent(new KeyboardEvent('keydown', { key, code, shiftKey, altKey, ctrlKey, metaKey, bubbles: true, cancelable: true }))
    } else if (kind === 'press') (part as HTMLElement).click()
    else if (isTicked(part)) {
      // Put back to what the page was drawn with, it was not chosen.
      if (value === part.defaultChecked) part.checked = value
      else { part.checked = part.defaultChecked; part.click() }
    } else if (isTyped(part) && part.value === value && value !== part.defaultValue) {
      // React passes over a value that it has seen: it is told that it saw the first one. The field is not written in.
      saw(part, part.defaultValue)
      part.dispatchEvent(new Event('input', { bubbles: true }))
    }
  } finally { passing = false }
}

/** Too late, gone, changed, left, taken by something of the site for itself (as a press that closes a menu), or of a page that the reader has left. */
const isOver = ({ part, kind, event, follows }: Early) => performance.now() - event.timeStamp > WORTH || !part.isConnected || event.defaultPrevented
  || (kind === 'press' && (!part.matches(PRESSED) || nameOf(part) !== event.name)) || (kind === 'key' && !isAt(part))
  || (follows ? event.from?.split('?')[0] !== window.location.pathname : event.from !== window.location.pathname + window.location.search)

function tryAgain() {
  timer = null
  drop(isOver)
  const [first] = early
  if (!first) return
  answered = false
  // No control of the site does anything with this one: it only asks React whether it holds the part.
  first.part.dispatchEvent(new MouseEvent('auxclick', { bubbles: true }))
  // React speaks for the page around a part that is not its own: that one is left alone.
  if (answered && !isReacts(first.part)) drop((one) => one === first)
  // A part that React has only just taken over has not run what it does on its start, as finding its way to the address: it answers twice.
  const ready = answered && first.held && early[0] === first
  first.held = answered
  // One at a time: the next press counts from what this one did.
  if (ready) {
    drop((one) => one === first)
    for (const one of early) one.follows = true
    pass(first)
  }
  if (early.length) timer = setTimeout(tryAgain, ready ? 0 : AGAIN)
}

function note(event: EarlyEvent) {
  const { type, target } = event
  // A box that is put back while its tick still waits is as its part knows it: told of a change, the part would take it for the tick.
  if (!passing && type === 'click' && target instanceof Element && isTicked(target) && target.checked === target.defaultChecked && early.some((one) => one.part === target)) saw(target, String(target.checked))
  // A click that the site makes is not the reader's.
  const of = passing || (event.type === 'click' && !event.isTrusted) ? null : partOf(event)
  if (!of || (of.kind === 'key' && !KEYS.test((event as KeyboardEvent).key))) return
  if (of.kind === 'press' && early.some((one) => one.kind === 'press' && one.part === of.part)) return
  if (told.has(of.part)) return
  // React marks a box before it holds it, and may find it changed by then: of one, only its own word counts (`told`).
  const known = !isTicked(of.part) && isReacts(of.part) && !early.some((one) => one.part === of.part && !one.known)
  if (of.kind !== 'key') drop((one) => one.kind === of.kind && isOneOf(one.part, of.part))
  early.push({ ...of, value: valueOf(of.part), event, known, held: false, follows: false })
  timer ??= setTimeout(tryAgain)
}

if (typeof window !== 'undefined') {
  for (const event of window.__early ?? []) note(event)
  // The listener of the head goes on, and tells this one.
  window.__early = { push: note, [Symbol.iterator]: () => [][Symbol.iterator]() }
}
