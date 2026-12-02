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
