/*
 * The reader's theme choice, as plain data. System is the default and means no
 * attribute: CSS then follows the browser, live and without a script. Only Light
 * and Dark put `data-theme` on <html> (app/globals.css). The browser side is
 * lib/theme-store.ts.
 */

export const THEME_CHOICES = ['system', 'light', 'dark'] as const
export type ThemeChoice = (typeof THEME_CHOICES)[number]
export type Theme = 'light' | 'dark'

export const THEME_STORAGE_KEY = 'vesconte_theme_v1'
export const THEME_ATTRIBUTE = 'data-theme'
/** The reader's own high-contrast palette. It follows their system, so under it the page does too, whatever was chosen. */
export const FORCED_COLORS = '(forced-colors: active)'
/**
 * The `property` of the two metas an explicit choice adds. It marks them as ours, and it has to be
 * `property`: React adopts a <meta> it finds in the head when name, content and property all match one
 * it renders, and then fails to take away an element we have already replaced.
 */
export const THEME_META_PROPERTY = 'theme-choice'

/** The page background of each theme (`--bg` in app/globals.css), for the browser's own bars. */
export const THEME_BAR_COLOR: Readonly<Record<Theme, string>> = { light: '#F2F3F5', dark: '#0F1620' }

/** Anything that is not exactly `light` or `dark` is System, so stored text never reaches the page. */
export function parseThemeChoice(raw: unknown): ThemeChoice {
  return raw === 'light' || raw === 'dark' ? raw : 'system'
}

/** The value of `data-theme`, or null for no attribute. */
export function themeAttribute(choice: ThemeChoice): Theme | null {
  return choice === 'system' ? null : choice
}

/**
 * Runs in <head> before the first paint. A browser takes the first `theme-color`
 * and `color-scheme` that applies, so an explicit choice puts its own two ahead
 * of the pair the layout serves for System, and never edits that pair.
 */
export function themeBootScript(): string {
  const s = JSON.stringify
  return `(function(){try{var d=document,t=localStorage.getItem(${s(THEME_STORAGE_KEY)});if(t!=="light"&&t!=="dark"||matchMedia(${s(FORCED_COLORS)}).matches)return;`
    + `d.documentElement.setAttribute(${s(THEME_ATTRIBUTE)},t);`
    + `[["theme-color",${s(THEME_BAR_COLOR)}[t]],["color-scheme",t]].forEach(function(p){var m=d.createElement("meta");`
    + `m.name=p[0];m.content=p[1];m.setAttribute("property",${s(THEME_META_PROPERTY)});d.head.prepend(m)})}catch(e){}})()`
}

/** Whether the footer carries the control: the homepage keeps its own ending, and the account page has its own control. */
export function themeControlInFooter(pathname: string | null): boolean {
  return pathname !== null && pathname !== '/' && !/^\/(qa\/)?account(\/|$)/.test(pathname)
}
