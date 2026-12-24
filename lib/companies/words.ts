/**
 * The sentences around the figures and the list. The names, periods and reasons of the figures
 * themselves are in `figures.ts`.
 */
import { MOST_FIGURES, needOf, type Choice, type ChosenFigure, type Phase } from './choice'
import { FIGURE_WORDS } from './figures'
import type { Direction, Standing } from './order'

export const TITLE = 'Build your ranking'
export const TITLE_ORDERED = 'Your ranking'
export const LEDE = 'Choose your figures. Set your weights. The order is yours.'
export const LEDE_PHONE = 'Choose figures. Set weights. The order is yours.'
export const LEDE_ORDERED = 'Your order updates as you choose.'
export const FIVE_AT_MOST = 'Five figures at most. Remove one to add another.'
export const BAR_KEY = 'Longer bar: nearer first'
export const NOT_SAVED = 'This browser blocked saving.'
export const OWN_SHARES = 'We own shares in at least one company shown on this site.'
export const OWN_ORDER = 'You chose the figures and the order.'
export const NOBODY = 'No company has every figure. Remove one to see an order.'

/** "How the order works", folded beside the list. */
export const METHOD = [
  'Each figure gives a company a number from 0 to 100: the share of the other companies behind it, in your direction. Equal companies count half.',
  'Your weights average those numbers. The highest average comes first.',
  'Companies missing a chosen figure are listed after the others.',
  'Numbers are rounded to be shown. The order uses them whole.',
] as const

export const DIRECTION_WORD: Record<Direction, string> = { high: 'Higher', low: 'Lower' }
export const countCompanies = (count: number) => (count === 1 ? '1 company' : `${count} companies`)
export const directionFirst = (direction: Direction) => `${DIRECTION_WORD[direction]} first`

export const noLongerOffered = (count: number) =>
  count === 1 ? 'One saved figure is no longer offered.' : `${count} saved figures are no longer offered.`

/**
 * The words beside the title. The bars' key and what the page is about give way to what the
 * reader has to know now.
 */
export function ledeOf({ phase, size, folded, chosen, counted, offered }: {
  phase: Phase
  size: 'desk' | 'tablet' | 'phone'
  folded: boolean
  chosen: number
  counted: number
  /** How many figures the page offers: with five or fewer nobody can want a sixth. */
  offered: number
}): string | null {
  const full = chosen === MOST_FIGURES && offered > MOST_FIGURES
  if (phase !== 'ordered') return full ? FIVE_AT_MOST : size === 'phone' ? LEDE_PHONE : LEDE
  // On a computer the line of names says it, where the plus signs were.
  if (full && size !== 'desk' && !folded) return FIVE_AT_MOST
  if (size === 'phone') return folded ? null : LEDE_ORDERED
  return counted > 1 ? BAR_KEY : null
}

/** The step a figure still needs, beside its control. While another has no direction, no weight is asked for. */
export function stepWords(figure: ChosenFigure, choice: Pick<Choice, 'chosen'>): string | null {
  switch (needOf(figure, choice)) {
    case 'direction':
      return 'Choose a direction'
    case 'whole-weight':
      return 'Whole number, 1 to 100'
    case 'weight':
      return choice.chosen.some((other) => !other.direction) ? null : 'Add a weight from 1 to 100'
    case null:
      return null
  }
}

/** In a column the step is the label of the box itself. */
export function weightLabel(figure: ChosenFigure, { chosen }: Pick<Choice, 'chosen'>): string {
  if (chosen.length < 2 || figure.weight !== null) return 'Weight'
  return figure.typed ? 'Whole, 1 to 100' : 'Weight, 1 to 100'
}

/** "Higher than 597 of 612", and "Same as 311" when others have the very same value. */
export function standingWords({ others, behind, same }: Standing, direction: Direction): { ahead: string; equal: string | null } {
  const count = behind === 0 ? `none of ${others}` : behind === others ? `all ${others}` : `${behind} of ${others}`
  return { ahead: `${DIRECTION_WORD[direction]} than ${count}`, equal: same > 0 ? `Same as ${same}` : null }
}

/** What a screen reader hears after a change that did not move the order: what each figure still needs. */
export function stepsAloud(choice: Choice): string {
  return choice.chosen
    .filter((figure) => needOf(figure, choice) !== null)
    .map((figure) => `${FIGURE_WORDS[figure.key].name}: ${stepWords(figure, choice) ?? 'Not counted'}`)
    .join('. ')
}
