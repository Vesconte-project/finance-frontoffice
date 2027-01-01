import '@/lib/early-input'

/**
 * What the reader presses or chooses in a tab before React holds that part of it. The server's page shows the controls
 * at once, and the code of the tab comes after: React drops what is pressed until then, and a list would show a choice
 * that nothing follows. Here it is kept, and passed on when the part answers.
 *
 * The listener is in the head of the page (`lib/early-input.ts`), before every other script: this file takes over what it
 * has heard so far, and hears the rest through it.
 *
 * React can also take a part over within the reader's own event: it then puts the old value back and sees no change. So a
 * value is kept as it was chosen, and is heard only when React says that it changed to it.
 *
 * Usage: `TabPlace`, which is around every tab, gives `heard`, `changed` and `answers` to React; nothing else of a tab takes part.
 */
type Heard = Pick<Event, 'type' | 'target' | 'defaultPrevented'> & Partial<Pick<KeyboardEvent, 'key' | 'code' | 'shiftKey' | 'altKey' | 'ctrlKey' | 'metaKey'>>
type Early = { part: HTMLElement | SVGElement; /** A press is passed on as often as it was made; of a value only the last counts. */ press: boolean; /** What was chosen: nothing of a button. */ value: string | boolean | null; at: number; event: Heard }

/** Milliseconds between two tries, and how long a press is worth keeping: later, it would surprise. */
const AGAIN = 50, WORTH = 10_000
const PARTS = '[data-tab-place] :is(button, select, input, textarea)'
/** The keys that move within a drawing or a row of choices. What the others do, the browser says by a click or a new value. */
const KEYS = /^(Arrow(Left|Right|Up|Down)|Home|End|PageUp|PageDown)$/
const TICKED = ['checkbox', 'radio']

let early: Early[] = [], passing = false, answered = false, timer: ReturnType<typeof setTimeout> | null = null

const partOf = ({ type, target }: { type: string; target: EventTarget | null }) => (!(target instanceof Element) ? null : type !== 'keydown' ? target.closest<HTMLElement>(PARTS) : target instanceof HTMLInputElement || target instanceof HTMLSelectElement || target instanceof HTMLTextAreaElement || !target.closest('[data-tab-place]') ? null : target as HTMLElement | SVGElement)
const isTicked = (part: Element): part is HTMLInputElement => part instanceof HTMLInputElement && TICKED.includes(part.type)

const valueOf = (part: Element) => (isTicked(part) ? part.checked : part instanceof HTMLSelectElement || part instanceof HTMLInputElement || part instanceof HTMLTextAreaElement ? part.value : null)

function keep(part: Early['part'], event: Heard) {
  const value = valueOf(part), press = value === null
  if (!press) early = early.filter((one) => one.part !== part)
  early.push({ part, press, value, at: performance.now(), event })
  timer ??= setTimeout(tryAgain)
}

/** React has a press, of a button or a key: nothing of that part is left to pass on. */
export function heard(event: { type: string; target: EventTarget | null }) {
  const part = passing ? null : partOf(event)
  if (part) early = early.filter((one) => one.part !== part || !one.press)
}
/** React has a change, of the value that was chosen or of the old one. */
export function changed(event: { type: string; target: EventTarget | null }) {
  const part = passing ? null : partOf(event)
  if (part) early = early.filter((one) => one.part !== part || one.value !== valueOf(part))
}
/** React holds the part that was asked. */
export function answers() { answered = true }

function pass({ part, value, event }: Early) {
  passing = true
  if (event.type === 'keydown') {
    const { key, code, shiftKey, altKey, ctrlKey, metaKey } = event, from = document.activeElement
    part.dispatchEvent(new KeyboardEvent('keydown', { key, code, shiftKey, altKey, ctrlKey, metaKey, bubbles: true, cancelable: true }))
    // In a row of choices a key takes the focus along: the next one was meant for where it is by then.
    const to = document.activeElement
    if (from === part && to !== from && (to instanceof HTMLElement || to instanceof SVGElement)) early = early.map((one) => (one.part === part && one.event.type === 'keydown' ? { ...one, part: to } : one))
  } else if (isTicked(part)) { part.checked = value !== true; part.click() } else if (value === null) (part as HTMLElement).click()
  else if (part instanceof HTMLSelectElement) { part.value = String(value); part.dispatchEvent(new Event('change', { bubbles: true })) } else if (part instanceof HTMLInputElement || part instanceof HTMLTextAreaElement) {
    // React passes over a value that it has seen: it sees another, and then the reader's written past it.
    const kind = part instanceof HTMLInputElement ? HTMLInputElement : HTMLTextAreaElement
    part.value = part.defaultValue
    Object.getOwnPropertyDescriptor(kind.prototype, 'value')!.set!.call(part, value)
    part.dispatchEvent(new Event('input', { bubbles: true }))
  }
  passing = false
}

function tryAgain() {
  timer = null
  // A press that something of the site took for itself, as one that closes a menu, was meant for that.
  early = early.filter(({ event }) => !event.defaultPrevented)
  for (const one of [...early]) {
    answered = false
    // No control of the site does anything with this one: it only asks React whether it holds the part.
    if (one.part.isConnected) one.part.dispatchEvent(new MouseEvent('auxclick', { bubbles: true }))
    if (!answered && one.part.isConnected && performance.now() - one.at < WORTH) continue
    early = early.filter((other) => other !== one)
    // One at a time: the next press counts from what this one did.
    if (answered) { pass(one); break }
  }
  if (early.length) timer = setTimeout(tryAgain, answered ? 0 : AGAIN)
}

function note(event: Heard) {
  const part = passing ? null : partOf(event)
  if (!part) return
  if (event.type === 'keydown' ? KEYS.test(event.key ?? '') : event.type === 'input' ? !isTicked(part) : part instanceof HTMLButtonElement || isTicked(part)) keep(part, event)
}

if (typeof window !== 'undefined') {
  for (const event of window.__early ?? []) note(event)
  // The listener of the head goes on, and tells this one.
  window.__early = { push: note, [Symbol.iterator]: () => [][Symbol.iterator]() }
}
