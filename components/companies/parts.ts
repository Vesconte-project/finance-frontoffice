/*
 * The parts of the page have a name (`data-at`), so the focus finds a figure's control after the
 * figure moved from the rail to its column.
 */

/** The part itself, or the option that answers to the Tab key inside a control of options. */
export function focusPart(stage: HTMLElement, name: string): void {
  const part = stage.querySelector<HTMLElement>(`[data-at="${name}"]`)
  const option = part?.querySelector<HTMLElement>('[role="radio"][tabindex="0"]')
  ;(option ?? part)?.focus({ preventScroll: true })
}

export function nameOfFocus(stage: HTMLElement): string | null {
  const active = document.activeElement
  return active && stage.contains(active) ? (active.closest('[data-at]')?.getAttribute('data-at') ?? null) : null
}

/** The entry of the browser's history the page is in: a refresh and Back come to the same one, a new visit to another. */
export function visitOf(): string {
  const { companiesVisit } = (window.history.state ?? {}) as { companiesVisit?: string }
  if (companiesVisit) return companiesVisit
  const visit = String(Date.now())
  window.history.replaceState({ ...window.history.state, companiesVisit: visit }, '')
  return visit
}

/** How far down the page goes so that a part stands under the list's heading, or in the middle of the screen. */
export function bringIntoView(part: HTMLElement, to: 'start' | 'middle'): number {
  const { top, height } = part.getBoundingClientRect()
  const above = to === 'start' ? parseFloat(getComputedStyle(part).scrollMarginTop) || 0 : Math.max(0, (window.innerHeight - height) / 2)
  return Math.max(0, window.scrollY + top - above)
}
