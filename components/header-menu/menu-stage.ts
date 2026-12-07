/**
 * What the header's menu panel is drawing: the menu in view and, for a moment
 * after a switch, the one on its way out.
 *
 * Pure, so the rules a new menu inherits are tested without a browser
 * (tests/header-menu.test.ts). The panel stacks both menus in one place; CSS
 * moves them (globals.css, "menu switch").
 */
export type MenuEntry<T extends { key: string }> = {
  menu: T
  /**
   * One per arrival. The panel keys the menu's element on it, so a menu that
   * comes back during a switch is a fresh element with a fresh entrance, never
   * the leaving one pulled back mid-fade.
   */
  id: number
  /** How it arrived: the panel opened, or it replaced another menu. Fixed for the entry. */
  via: 'open' | 'switch'
}

export type MenuStage<T extends { key: string }> = {
  /** The menu in view, or null once the panel has finished closing. */
  current: MenuEntry<T> | null
  /** The menu leaving after a switch, until it settles. Never the current one. */
  leaving: MenuEntry<T> | null
  /** Bumped by every change, so a settle scheduled for an older switch is ignored. */
  step: number
}

export function emptyStage<T extends { key: string }>(): MenuStage<T> {
  return { current: null, leaving: null, step: 0 }
}

/**
 * Shows `menu`. With `switching` (another menu is open) the current one starts
 * leaving; otherwise the panel is opening and nothing leaves. Only one menu
 * leaves at a time: a press during a switch drops the menu already halfway
 * out, and going back to it brings in a fresh copy instead of stacking one.
 */
export function showMenu<T extends { key: string }>(stage: MenuStage<T>, menu: T, switching: boolean): MenuStage<T> {
  if (stage.current?.menu.key === menu.key) {
    return stage.current.menu === menu ? stage : { ...stage, current: { ...stage.current, menu } }
  }
  const step = stage.step + 1
  if (!switching || !stage.current) return { current: { menu, id: step, via: 'open' }, leaving: null, step }
  return { current: { menu, id: step, via: 'switch' }, leaving: stage.current, step }
}

/** The switch made at `step` has finished: its leaving menu goes. */
export function settleMenu<T extends { key: string }>(stage: MenuStage<T>, step: number): MenuStage<T> {
  return stage.step === step && stage.leaving ? { ...stage, leaving: null } : stage
}

/** The panel has finished closing. */
export function clearMenu<T extends { key: string }>(stage: MenuStage<T>): MenuStage<T> {
  return stage.current || stage.leaving ? { current: null, leaving: null, step: stage.step + 1 } : stage
}
