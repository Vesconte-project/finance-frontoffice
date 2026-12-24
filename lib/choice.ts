/**
 * A navigation control with fewer than two options does not render, on every page:
 * tab rows, segmented controls, selects and switchers. With one option there is
 * nothing to choose, and the page title already says where the reader is.
 * `docs/design/design-system.md`, "Navigation" (founder, 2026-12-02, FV-29).
 */
export const MIN_CHOICES = 2

/** Whether a control with these options gives the reader a choice, and so renders. */
export function offersChoice(options: readonly unknown[]): boolean {
  return options.length >= MIN_CHOICES
}

type ChoiceState = {
  count: number
  /** The selected option, or -1 while nothing is selected. */
  selected: number
  /** The option with the focus; it is where a key starts from while nothing is selected. */
  focused: number
  isDisabled?: (index: number) => boolean
}

/**
 * Where a key takes a single-choice control. The arrows go round, Home and End go to the ends,
 * and an option that cannot be chosen is stepped over. The option reached is selected too, except
 * while nothing is selected: then a key only moves the focus, so it never makes the first choice.
 * Null when the key is not one of the control's.
 */
export function stepChoice(key: string, { count, selected, focused, isDisabled = () => false }: ChoiceState): { index: number; select: boolean } | null {
  const current = Math.max(0, selected < 0 ? focused : selected)
  // With none enabled in that direction it stays put.
  const step = (from: number, by: number): number => {
    for (let i = 1; i <= count; i += 1) {
      const index = (from + by * i + count * i) % count
      if (!isDisabled(index)) return index
    }
    return current
  }
  const to = (index: number) => ({ index, select: selected >= 0 && index !== selected })
  if (count === 0) return null
  if (key === 'ArrowRight' || key === 'ArrowDown') return to(step(current, 1))
  if (key === 'ArrowLeft' || key === 'ArrowUp') return to(step(current, -1))
  if (key === 'Home') return to(step(-1, 1))
  if (key === 'End') return to(step(count, -1))
  return null
}

/** One option of a control inside a block. */
export type ChoiceOption<T extends string = string> = { key: T; label: string }

/** The options of a list whose first one keeps everything. */
export const everyOption = (names: readonly string[]): ChoiceOption[] => ['All', ...names].map((name) => ({ key: name, label: name }))

/** The options of a table that gives each key its label. */
export const optionsOf = <T extends string>(table: Readonly<Record<T, { label: string }>>): ChoiceOption<T>[] =>
  (Object.keys(table) as T[]).map((key) => ({ key, label: table[key].label }))
