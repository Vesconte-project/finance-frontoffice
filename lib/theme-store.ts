import {
  FORCED_COLORS,
  parseThemeChoice,
  themeAttribute,
  THEME_ATTRIBUTE,
  THEME_BAR_COLOR,
  THEME_META_PROPERTY,
  THEME_STORAGE_KEY,
  type Theme,
  type ThemeChoice,
} from './theme'

/*
 * The theme choice in the browser: one value for the page, kept in localStorage
 * and in memory. Memory is what the page reads, so a browser that blocks storage
 * still keeps the choice until the page is reloaded.
 */

const SWITCHING = 'data-theme-switching'
const DARK = '(prefers-color-scheme: dark)'

const listeners = new Set<() => void>()
let current: ThemeChoice | null = null

/** Null when the browser refuses to read storage. */
function stored(): ThemeChoice | null {
  try {
    return parseThemeChoice(window.localStorage.getItem(THEME_STORAGE_KEY))
  } catch {
    return null
  }
}

export function themeChoice(): ThemeChoice {
  current ??= stored() ?? 'system'
  return current
}

export function subscribeThemeChoice(listener: () => void): () => void {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}

export function setThemeChoice(choice: ThemeChoice): void {
  try {
    if (choice === 'system') window.localStorage.removeItem(THEME_STORAGE_KEY)
    else window.localStorage.setItem(THEME_STORAGE_KEY, choice)
  } catch {
    // Storage is blocked or full: the choice lasts for this page.
  }
  commit(choice)
}

function commit(choice: ThemeChoice): void {
  if (choice === themeChoice()) return
  const before = themeInForce()
  current = choice
  // Dark chosen where the browser is already dark changes no colour, so nothing fades.
  if (before === (attribute() ?? browserTheme())) paint()
  else change()
  listeners.forEach((listener) => listener())
}

const browserTheme = (): Theme => (window.matchMedia(DARK).matches ? 'dark' : 'light')

/** What the page should carry now: null for System, and under the reader's own forced palette. */
function attribute(): Theme | null {
  return window.matchMedia(FORCED_COLORS).matches ? null : themeAttribute(themeChoice())
}

/** Writes the current choice on the page: the attribute, and the metas the browser's own bars read. */
function paint(): void {
  const theme = attribute()
  const root = document.documentElement
  if (theme) root.setAttribute(THEME_ATTRIBUTE, theme)
  else root.removeAttribute(THEME_ATTRIBUTE)
  document.head.querySelectorAll(`meta[property="${THEME_META_PROPERTY}"]`).forEach((meta) => meta.remove())
  if (!theme) return
  for (const [name, content] of [['theme-color', THEME_BAR_COLOR[theme]], ['color-scheme', theme]]) {
    const meta = document.createElement('meta')
    meta.name = name
    meta.content = content
    meta.setAttribute('property', THEME_META_PROPERTY)
    document.head.prepend(meta)
  }
}

let holds = 0
/** Turns the page's own colour transitions off, so a change of theme does not ripple through them. */
function holdTransitions(): () => void {
  const root = document.documentElement
  holds += 1
  root.setAttribute(SWITCHING, '')
  let held = true
  return () => {
    if (!held) return
    held = false
    holds -= 1
    if (holds === 0) root.removeAttribute(SWITCHING)
  }
}

function afterTwoFrames(callback: () => void): void {
  window.requestAnimationFrame(() => window.requestAnimationFrame(callback))
}

/**
 * The whole page fades once from the old theme to the new (`data-theme-switching`
 * in app/globals.css). Reduced motion, a hidden tab and a browser without view
 * transitions change at once.
 */
function change(): void {
  const release = holdTransitions()
  if (
    typeof document.startViewTransition !== 'function'
    || document.hidden
    || window.matchMedia('(prefers-reduced-motion: reduce)').matches
  ) {
    paint()
    afterTwoFrames(release)
    return
  }
  // `paint` reads the latest choice, so a second press during the fade cannot be undone by the first.
  const fade = document.startViewTransition(paint)
  // A fade the browser skips still paints; only the picture of the old theme is lost.
  fade.ready.catch(() => {})
  fade.finished.catch(() => {}).then(release)
}

/** The theme on screen: the choice on <html>, else the browser's. */
export function themeInForce(): Theme {
  const root = document.documentElement
  const theme = root.getAttribute(THEME_ATTRIBUTE)
  if (theme === 'dark' || theme === 'light') return theme
  if (root.classList.contains('dark')) return 'dark'
  if (root.classList.contains('light')) return 'light'
  return browserTheme()
}

/** For a drawing that reads its colours once: called after the choice or the browser's theme changes. */
export function onThemeChange(callback: () => void): () => void {
  const scheme = window.matchMedia(DARK)
  const observer = new MutationObserver(callback)
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class', THEME_ATTRIBUTE] })
  scheme.addEventListener('change', callback)
  return () => {
    observer.disconnect()
    scheme.removeEventListener('change', callback)
  }
}

/**
 * Before React draws anything (instrumentation-client.ts). A page the server could not draw, a 404 or
 * an error, arrives as Next's own shell without the head script, and would show the browser's theme
 * first. Everywhere else the script has already put the choice on the page, and nothing is touched.
 */
export function showStoredTheme(): void {
  if (!document.documentElement.hasAttribute(THEME_ATTRIBUTE) && attribute()) paint()
}

/**
 * Keeps the page in step with the choice for as long as it is mounted
 * (components/theme/ThemeSync.tsx). At the start it puts an explicit choice back, for a
 * React that rebuilt <html> without it, and under System it clears one that was left there:
 * another tab can go back to System between the head script and this.
 */
export function startThemeSync(): () => void {
  if (themeChoice() !== 'system' || document.documentElement.hasAttribute(THEME_ATTRIBUTE)) paint()
  const reread = () => {
    const next = stored()
    if (next) commit(next)
  }
  // Another tab chose, or storage was cleared (`key` is null).
  const onStorage = (event: StorageEvent) => { if (event.key === null || event.key === THEME_STORAGE_KEY) reread() }
  // A page the back button restores slept through the event.
  const onPageShow = (event: PageTransitionEvent) => { if (event.persisted) reread() }
  // The browser itself changed theme under System. Its colours are already on their way, so they are sent to the end.
  const onScheme = () => {
    if (themeChoice() !== 'system') return
    document.getAnimations().forEach((animation) => { if (animation instanceof CSSTransition) animation.finish() })
  }
  const scheme = window.matchMedia(DARK)
  const forced = window.matchMedia(FORCED_COLORS)
  window.addEventListener('storage', onStorage)
  window.addEventListener('pageshow', onPageShow)
  scheme.addEventListener('change', onScheme)
  forced.addEventListener('change', paint)
  return () => {
    window.removeEventListener('storage', onStorage)
    window.removeEventListener('pageshow', onPageShow)
    scheme.removeEventListener('change', onScheme)
    forced.removeEventListener('change', paint)
  }
}
