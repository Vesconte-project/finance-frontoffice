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

/** One option of a control inside a block. */
export type ChoiceOption<T extends string = string> = { key: T; label: string }

/** The options of a list whose first one keeps everything. */
export const everyOption = (names: readonly string[]): ChoiceOption[] => ['All', ...names].map((name) => ({ key: name, label: name }))

/** The options of a table that gives each key its label. */
export const optionsOf = <T extends string>(table: Readonly<Record<T, { label: string }>>): ChoiceOption<T>[] =>
  (Object.keys(table) as T[]).map((key) => ({ key, label: table[key].label }))
