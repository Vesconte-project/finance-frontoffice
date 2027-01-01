import '@/lib/early-input'

/**
 * What the reader presses or chooses in a tab before React holds that part of it. The server's page shows the controls
 * at once, and the code of the tab comes after: React drops what is pressed until then, and a list would show a choice
 * that nothing follows. Here it is kept, and passed on when the part answers.
 *
 * The listener is in the head of the page (`lib/early-input.ts`), before every other script: this file takes over what it
 * has heard so far, and hears the rest through it.
 *
 * Usage: `TabPlace`, which is around every tab, gives `heard` and `answers` to React; nothing else of a tab takes part.
 */
type Heard = Pick<Event, 'type' | 'target' | 'defaultPrevented'>
type Early = { part: HTMLElement; /** A press is passed on as often as it was made; of a value only the last counts. */ press: boolean; at: number; event: Heard }

/** Milliseconds between two tries, and how long a press is worth keeping: later, it would surprise. */
const AGAIN = 50, WORTH = 10_000
const PARTS = '[data-tab-place] :is(button, select, input, textarea)'
const TICKED = ['checkbox', 'radio']

let early: Early[] = [], passing = false, answered = false, timer: ReturnType<typeof setTimeout> | null = null

const partOf = (event: { target: EventTarget | null }) => (event.target instanceof Element ? event.target.closest<HTMLElement>(PARTS) : null)
const isTicked = (part: HTMLElement): part is HTMLInputElement => part instanceof HTMLInputElement && TICKED.includes(part.type)

function keep(part: HTMLElement, press: boolean, event: Heard) {
  if (!press) early = early.filter((one) => one.part !== part)
  early.push({ part, press, at: performance.now(), event })
  timer ??= setTimeout(tryAgain)
}

/** React has it: nothing of that part is left to pass on. */
export function heard(event: { target: EventTarget | null }) {
  if (passing) return
  const part = partOf(event)
  early = early.filter((one) => one.part !== part)
}
/** React holds the part that was asked. */
export function answers() { answered = true }

function pass({ part, press }: Early) {
  passing = true
  if (press && isTicked(part)) part.checked = !part.checked
  if (press) part.click()
  else if (part instanceof HTMLSelectElement) part.dispatchEvent(new Event('change', { bubbles: true }))
  else if (part instanceof HTMLInputElement || part instanceof HTMLTextAreaElement) {
    // React passes over a value that it has seen: it sees another, and then the reader's written past it.
    const { value } = part, kind = part instanceof HTMLInputElement ? HTMLInputElement : HTMLTextAreaElement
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
  if (event.type === 'input' ? !isTicked(part) : part instanceof HTMLButtonElement || isTicked(part)) keep(part, event.type === 'click', event)
}

if (typeof window !== 'undefined') {
  for (const event of window.__early ?? []) note(event)
  // The listener of the head goes on, and tells this one.
  window.__early = { push: note, [Symbol.iterator]: () => [][Symbol.iterator]() }
}
