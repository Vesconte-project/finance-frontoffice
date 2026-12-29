/**
 * What the reader has chosen, and which of it already makes the order.
 *
 * Nothing is filled in: a figure waits for its direction, and from the second figure on for a
 * weight. Until every chosen figure has both, the last complete order stays.
 */
import type { FigureKey } from './contract'
import type { Direction, Rule } from './order'

export const MOST_FIGURES = 5
export type Slot = 1 | 2 | 3 | 4 | 5
export const SLOTS: readonly Slot[] = [1, 2, 3, 4, 5]

export type ChosenFigure = {
  key: FigureKey
  /** Its colour, kept until the figure is removed. */
  slot: Slot
  direction: Direction | null
  /** The weight box as the reader left it. */
  typed: string
  weight: number | null
  /** The last weight that counted: the order keeps it while the box is empty or wrong. */
  lastWeight: number | null
}

export type Choice = {
  /** In the order of the figures, A to Z. */
  chosen: readonly ChosenFigure[]
  /** The figures that make the order now. */
  counted: readonly FigureKey[]
}

export type Phase = 'blank' | 'choosing' | 'ordered'
export type Need = 'direction' | 'weight' | 'whole-weight'

export const NO_CHOICE: Choice = { chosen: [], counted: [] }

export function readWeight(typed: string): number | null {
  const text = typed.trim()
  const weight = Number(text)
  return /^\d{1,3}$/.test(text) && weight >= 1 && weight <= 100 ? weight : null
}

/** The next step a figure still needs. Every direction comes first, then the weights. */
export function needOf(figure: ChosenFigure, { chosen }: Pick<Choice, 'chosen'>): Need | null {
  if (!figure.direction) return 'direction'
  if (chosen.length < 2 || figure.weight !== null) return null
  return figure.typed ? 'whole-weight' : 'weight'
}

export const isComplete = (choice: Pick<Choice, 'chosen'>) =>
  choice.chosen.length > 0 && choice.chosen.every((figure) => needOf(figure, choice) === null)

/** The first figure that still needs something, directions before weights. */
export function nextNeed(choice: Choice): { figure: ChosenFigure; need: Need } | null {
  const figure = choice.chosen.find((one) => !one.direction) ?? choice.chosen.find((one) => needOf(one, choice))
  const need = figure && needOf(figure, choice)
  return figure && need ? { figure, need } : null
}

export function phaseOf({ chosen, counted }: Choice): Phase {
  if (chosen.length === 0) return 'blank'
  return counted.length > 0 ? 'ordered' : 'choosing'
}

/** Works out which figures make the order after a change. */
function settled(chosen: readonly ChosenFigure[], counted: readonly FigureKey[]): Choice {
  const sorted = [...chosen].sort((a, b) => (a.key < b.key ? -1 : 1))
  const keysOf = (figures: readonly ChosenFigure[]) => figures.map((figure) => figure.key)
  if (isComplete({ chosen: sorted })) return { chosen: sorted, counted: keysOf(sorted) }
  const kept = sorted.filter((figure) => counted.includes(figure.key))
  if (kept.length > 0) return { chosen: sorted, counted: keysOf(kept) }
  // The counted figures were all removed: what is left counts if it can make an order by itself.
  const ready = sorted.filter((figure) => figure.direction && figure.weight)
  const directed = sorted.filter((figure) => figure.direction)
  return { chosen: sorted, counted: keysOf(ready.length > 0 ? ready : directed.length === 1 ? directed : []) }
}

export function chooseFigure({ chosen, counted }: Choice, key: FigureKey): Choice {
  const slot = SLOTS.find((free) => !chosen.some((figure) => figure.slot === free))
  if (!slot || chosen.some((figure) => figure.key === key)) return { chosen, counted }
  return settled([...chosen, { key, slot, direction: null, typed: '', weight: null, lastWeight: null }], counted)
}

export function removeFigure({ chosen, counted }: Choice, key: FigureKey): Choice {
  return settled(chosen.filter((figure) => figure.key !== key), counted.filter((other) => other !== key))
}

export function setDirection({ chosen, counted }: Choice, key: FigureKey, direction: Direction): Choice {
  return settled(chosen.map((figure) => (figure.key === key ? { ...figure, direction } : figure)), counted)
}

/** Reads the weight boxes. The same choice comes back when nothing changed. */
export function readWeights(choice: Choice, typed: Readonly<Partial<Record<FigureKey, string>>>): Choice {
  const chosen = choice.chosen.map((figure) => {
    const text = typed[figure.key]?.trim() ?? figure.typed
    if (text === figure.typed) return figure
    const weight = readWeight(text)
    return { ...figure, typed: text, weight, lastWeight: weight ?? figure.lastWeight }
  })
  return chosen.every((figure, index) => figure === choice.chosen[index]) ? choice : settled(chosen, choice.counted)
}

/** The rules of the order: one figure alone needs no weight. */
export function rulesOf({ chosen, counted }: Choice): Rule[] {
  return chosen.flatMap((figure) =>
    figure.direction && counted.includes(figure.key)
      ? [{ key: figure.key, direction: figure.direction, weight: counted.length === 1 ? 1 : (figure.weight ?? figure.lastWeight ?? 1) }]
      : [],
  )
}

/** A stored choice, with the figures still offered; `gone` counts those that are not. */
export function restoreChoice(stored: readonly ChosenFigure[], offered: readonly FigureKey[], counted: readonly FigureKey[] = []) {
  const chosen = stored.filter((figure) => offered.includes(figure.key))
  return { choice: settled(chosen, counted.filter((key) => offered.includes(key))), gone: stored.length - chosen.length }
}
