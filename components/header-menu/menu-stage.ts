/**
 * What the header's menu panel is drawing: the menu in view and, for a moment
 * after a switch, the one on its way out.
 *
 * Pure, so the rules a new menu inherits are tested without a browser
 * (tests/header-menu.test.ts). The panel stacks both menus in one place; CSS
 * moves them (globals.css, "menu switch").
 */
export type MenuStage<T extends { key: string }> = {
  /** The menu in view, or null once the panel has finished closing. */
  current: T | null
  /** The menu leaving after a switch, until it settles. Never the current one. */
  leaving: T | null
  /**
   * Where the new menu's trigger sits against the old one's: 1 to its right,
   * -1 to its left, 0 when the panel opened rather than switched. Exposed to CSS
   * as data-direction; the motion is vertical today and ignores it.
   */
  direction: -1 | 0 | 1
  /** Bumped by every change, so a settle scheduled for an older switch is ignored. */
  step: number
}

export function emptyStage<T extends { key: string }>(): MenuStage<T> {
  return { current: null, leaving: null, direction: 0, step: 0 }
}

/**
 * Shows `menu`. With `switching` (another menu is open) the current one starts
 * leaving; otherwise the panel is opening and nothing leaves. Only one menu
 * leaves at a time: a press during a switch drops the menu already halfway out,
 * and going back to it brings it in again instead of stacking a copy.
 */
export function showMenu<T extends { key: string }>(
  stage: MenuStage<T>,
  menu: T,
  order: readonly string[],
  switching: boolean
): MenuStage<T> {
  if (stage.current?.key === menu.key) {
    return stage.current === menu ? stage : { ...stage, current: menu }
  }
  const step = stage.step + 1
  if (!switching || !stage.current) return { current: menu, leaving: null, direction: 0, step }
  const from = order.indexOf(stage.current.key)
  const to = order.indexOf(menu.key)
  const direction = from < 0 || to < 0 || from === to ? 0 : to > from ? 1 : -1
  return { current: menu, leaving: stage.current, direction, step }
}

/** The switch made at `step` has finished: its leaving menu goes. */
export function settleMenu<T extends { key: string }>(stage: MenuStage<T>, step: number): MenuStage<T> {
  return stage.step === step && stage.leaving ? { ...stage, leaving: null } : stage
}

/** The panel has finished closing. */
export function clearMenu<T extends { key: string }>(stage: MenuStage<T>): MenuStage<T> {
  return stage.current || stage.leaving ? { current: null, leaving: null, direction: 0, step: stage.step + 1 } : stage
}
