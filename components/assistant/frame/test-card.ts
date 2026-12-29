import { BUTTONS, TEST } from './copy'
import { DOWN, button, element, icon } from './dom'
import type { LabTest } from './protocol'

/*
 * The card of a prepared Model Lab test. What it says of the test is the tool's, handed over by the
 * page: nothing the model wrote is on it, and the page alone knows the address its button opens.
 */

const MOST_STOCKS = 3

function row(name: string, value: string): HTMLElement {
  const item = element('li', 'row')
  item.append(element('span', '', name), element('strong', '', value))
  return item
}

function named(stocks: string[]): string {
  const rest = stocks.length - MOST_STOCKS
  return rest > 1 ? `${stocks.slice(0, MOST_STOCKS).join(', ')} and ${rest} more` : stocks.join(', ')
}

/** `question` is the one that prepared it; without a `roomy` panel, what to know before running opens with a press. */
export function testCard(test: LabTest, { question, roomy, open }: { question: number; roomy: boolean; open: () => void }): HTMLElement {
  const card = element('section', 'test')
  card.dataset.test = test.id
  card.dataset.question = String(question)
  const facts = element('ul')
  const said = new Set(test.what.split(/[\s,]+/))
  if (!test.stocks.every((stock) => said.has(stock))) facts.append(row(TEST.stocks, named(test.stocks)))
  if (test.tests > 1) facts.append(row(TEST.tests, String(test.tests)))
  if (test.price) facts.append(row(TEST.price, test.price))
  const act = element('div', 'act')
  act.append(button('primary', BUTTONS.openTest, open))
  const before = element(roomy ? 'div' : 'details', 'before')
  if (!roomy) {
    const summary = element('summary', '', TEST.before)
    summary.append(icon(DOWN))
    before.append(summary)
  }
  before.append(...[test.trades, test.time, test.chosenToday].map((text) => element('p', '', text)))
  card.append(element('p', 'note'), element('p', 'what', test.what), facts, act)
  if (test.toRun) card.append(element('p', 'note to-run', test.toRun))
  card.append(before)
  return card
}

/** The tests of the last question that prepared any are the ones at hand; those before fold to what they test. */
export function markCurrent(within: ParentNode) {
  const cards = [...within.querySelectorAll<HTMLElement>('.test')]
  for (const card of cards) {
    const current = card.dataset.question === cards.at(-1)!.dataset.question
    const name = current ? TEST.current : TEST.earlier
    card.classList.toggle('earlier', !current)
    if (!current) card.removeAttribute('data-held')
    card.setAttribute('aria-label', name)
    card.querySelector('.note')!.textContent = name
    card.querySelector('button')!.className = current ? 'primary' : 'plain'
  }
}

/** What the button of a card needs above it before it is held: the first two lines of what the test is. */
function opening(card: HTMLElement): { top: number; bottom: number; lines: number; act: number } {
  const what = card.querySelector('.what')!
  const words = document.createRange()
  words.selectNodeContents(what)
  const { top, bottom, height } = words.getBoundingClientRect()
  return { top, bottom, lines: Math.min(height, 2 * parseFloat(getComputedStyle(what).lineHeight)), act: card.querySelector('.act')!.getBoundingClientRect().height }
}
const lastLine = (log: HTMLElement) => log.getBoundingClientRect().bottom - parseFloat(getComputedStyle(log).paddingBottom)

/** How much further to scroll for the first test at hand of a question to show its button, never past the top of its card; without one, no place of its own. */
export function toButton(log: HTMLElement, within: ParentNode): number {
  const card = within.querySelector<HTMLElement>('.test:not(.earlier)')
  if (!card) return -Infinity
  const { top, lines, act } = opening(card)
  return Math.min(top + lines + act - lastLine(log), card.getBoundingClientRect().top - log.getBoundingClientRect().top)
}

/**
 * The button of a test at hand stays at the end of the view while its card goes on below it, once
 * two lines of what the test is are read above it. Until then it stands in its place.
 */
export function holdButtons(log: HTMLElement) {
  const { top } = log.getBoundingClientRect()
  const end = lastLine(log)
  for (const card of log.querySelectorAll<HTMLElement>('.test:not(.earlier)')) {
    const box = opening(card)
    const seen = Math.min(box.bottom, end - box.act) - Math.max(box.top, top)
    card.toggleAttribute('data-held', seen >= box.lines - 2)
  }
}
