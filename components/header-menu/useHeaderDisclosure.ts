'use client'

import { useCallback, useEffect, useRef, useState, type RefObject } from 'react'
import { usePathname } from 'next/navigation'
import { useScrollRuntime } from '@/components/motion/ScrollRuntime'
import { applyBackdropMode, watchBackdropCost } from '@/components/header-menu/backdrop-cost'
import { setHeaderMenuOpen } from '@/components/header-menu/menu-open-signal'
import { clearMenu, emptyStage, settleMenu, showMenu, type MenuStage } from '@/components/header-menu/menu-stage'

/* Matches the panel's own height transition, so the last menu stays mounted
   while it collapses. */
const CLOSE_UNMOUNT_MS = 440
/* Just past --menu-switch-out (globals.css), when the leaving menu is checked. */
const SWITCH_SETTLE_MS = 180
const COMPACT_QUERY = '(max-width: 767px)'
/* The menu in view, never the one leaving behind it. */
const FOCUSABLE = '[data-menu-layer="current"] :is(a[href], button:not([disabled]))'

type DisclosureMenu = { key: string }

/**
 * State and dismissal rules for the header's disclosures: the expanding menus
 * and, on compact screens, the search folded into the bar.
 *
 * One disclosure is open at a time. It closes on an outside press, Escape, a route
 * change, real scrolling, or keyboard focus leaving the header. On compact screens the open panel fills most of
 * the viewport, so the page underneath is locked through the shared scroll
 * runtime instead of being closed by the first touch scroll.
 */
export function useHeaderDisclosure<T extends DisclosureMenu>({
  menus,
  rowRef,
  panelRef,
}: {
  menus: T[]
  rowRef: RefObject<HTMLElement | null>
  panelRef: RefObject<HTMLElement | null>
}) {
  const { runtime } = useScrollRuntime()
  const pathname = usePathname()
  const [openKey, setOpenKey] = useState<string | null>(null)
  const [stage, setStage] = useState<MenuStage<T>>(emptyStage)
  const clearTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const returnFocus = useRef<HTMLElement | null>(null)
  const focusPanelOnOpen = useRef(false)

  const close = useCallback((options?: { restoreFocus?: boolean }) => {
    setOpenKey(null)
    if (options?.restoreFocus) returnFocus.current?.focus()
    returnFocus.current = null
  }, [])

  const toggle = useCallback(
    (key: string, trigger: HTMLElement, viaKeyboard: boolean) => {
      if (openKey === key) {
        close({ restoreFocus: viaKeyboard })
        return
      }
      if (clearTimer.current) clearTimeout(clearTimer.current)
      returnFocus.current = trigger
      // Keys without a menu (the search field) manage their own content and
      // focus; the menu panel keeps whatever it last showed while it closes.
      const menu = menus.find((m) => m.key === key)
      focusPanelOnOpen.current = viaKeyboard && !!menu
      if (menu) {
        // From one open menu to another the panel switches in place; from
        // closed (or from the search) it opens.
        const switching = menus.some((m) => m.key === openKey)
        setStage((current) => showMenu(current, menu, switching))
      }
      setOpenKey(key)
    },
    [close, menus, openKey]
  )

  // A menu already showing takes its fresh data (the account email and mark
  // arriving after Clerk loads) without replaying its entrance. Adjusted during
  // render, as the route change below is; it settles once the data matches.
  const shown = stage.current
  const fresh = shown ? menus.find((m) => m.key === shown.menu.key) : undefined
  if (fresh && fresh !== shown?.menu) setStage(showMenu(stage, fresh, false))

  // Keep the last menu mounted through the close transition. The compact
  // search closes the menu panel too, so the next menu opens afresh.
  const hasMenu = !!stage.current
  const menuOpen = menus.some((m) => m.key === openKey)
  useEffect(() => {
    if (!menuOpen && hasMenu) {
      clearTimer.current = setTimeout(() => setStage(clearMenu), CLOSE_UNMOUNT_MS)
    }
    return () => {
      if (clearTimer.current) clearTimeout(clearTimer.current)
    }
  }, [menuOpen, hasMenu])

  // The leaving menu goes once its exit has played. The CSS owns the timing:
  // past the expected duration, a menu whose exit is still running (a slow
  // frame, a paused capture) is given a little longer; with no exit at all it
  // goes on time.
  const { leaving, step } = stage
  useEffect(() => {
    if (!leaving) return
    let timer: ReturnType<typeof setTimeout>
    const done = () => {
      const layer = panelRef.current?.querySelector<HTMLElement>('[data-menu-layer="leaving"]')
      if (layer?.getAnimations?.().some((animation) => animation.playState !== 'finished')) {
        timer = setTimeout(done, 50)
        return
      }
      setStage((current) => settleMenu(current, step))
    }
    timer = setTimeout(done, SWITCH_SETTLE_MS)
    return () => clearTimeout(timer)
  }, [leaving, step, panelRef])

  // A keyboard user lands on the first destination; a pointer user keeps
  // their place and is not shown a focus ring they did not ask for.
  const currentId = stage.current?.id
  useEffect(() => {
    if (!openKey || !focusPanelOnOpen.current) return
    focusPanelOnOpen.current = false
    // The first one drawn: some screens hide a variant (the account card on phones).
    const targets = panelRef.current?.querySelectorAll<HTMLElement>(FOCUSABLE) ?? []
    Array.from(targets).find((node) => node.getClientRects().length > 0)?.focus()
  }, [openKey, currentId, panelRef])

  // Any navigation, including one started outside the header, closes it.
  const [lastPathname, setLastPathname] = useState(pathname)
  if (lastPathname !== pathname) {
    setLastPathname(pathname)
    setOpenKey(null)
  }

  // Whether this device blurs the page behind a menu or only dims it.
  useEffect(() => {
    applyBackdropMode(document.documentElement)
  }, [])

  // The blurred, dimmed page behind the open menu, and the compact-screen
  // scroll lock. The page is only locked where the panel covers most of it.
  // Keyed on open or not, never on which: a switch between menus is not a
  // closing and an opening, so it neither wakes the paused canvases, nor
  // counts as another opening for the backdrop's cost, nor unlocks the page.
  const anyOpen = !!openKey
  useEffect(() => {
    setHeaderMenuOpen(anyOpen)
    if (!anyOpen) return
    const root = document.documentElement
    const stopWatching = watchBackdropCost(root)
    const release = window.matchMedia(COMPACT_QUERY).matches ? runtime.acquireLock() : null
    return () => {
      stopWatching()
      setHeaderMenuOpen(false)
      release?.()
    }
  }, [anyOpen, runtime])

  // Close on outside press / Escape / real scroll.
  useEffect(() => {
    if (!openKey) return
    // pointerdown, not mousedown: iOS only synthesizes mouse events for
    // elements it considers clickable, so a tap on the dimmed page never closed.
    // The close waits for the press to finish, though: closing on pointerdown
    // lifted the backdrop before the click, so the same tap landed on whatever
    // was underneath (the homepage constellation zoomed into a node). While the
    // menu is still open the click hits the backdrop and is spent there. The
    // timeout covers presses that never produce a click (iOS, cancelled taps).
    let pendingClose: (() => void) | null = null
    const onDown = (e: PointerEvent) => {
      if (rowRef.current?.contains(e.target as Node) || pendingClose) return
      const timer = window.setTimeout(() => finish(), 700)
      const onClickAfter = (event: MouseEvent) => {
        event.preventDefault()
        finish()
      }
      const finish = () => {
        window.clearTimeout(timer)
        window.removeEventListener('click', onClickAfter, true)
        pendingClose = null
        close()
      }
      pendingClose = () => {
        window.clearTimeout(timer)
        window.removeEventListener('click', onClickAfter, true)
      }
      window.addEventListener('click', onClickAfter, true)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      close({ restoreFocus: !!rowRef.current?.contains(document.activeElement) })
    }
    // Close on real scrolling, not on any scroll event. Lenis drives the page
    // through window.scrollTo inside a continuous rAF, so opening the menu —
    // which resizes the header and can trigger a Lenis resize — lands a
    // zero-delta scroll event on the frame right after opening. Closing on that
    // is what made the first click only expand the bar.
    const openedAt = window.scrollY
    const onScroll = () => {
      if (Math.abs(window.scrollY - openedAt) > 24) close()
    }
    // Tabbing past the last destination lands on the blurred page: close, so
    // the focused element is never hidden behind the backdrop. Focus that goes
    // nowhere (a press on the page, another window) has its own rules above.
    const row = rowRef.current
    const onFocusOut = (e: FocusEvent) => {
      const next = e.relatedTarget
      if (!(next instanceof Node) || row?.contains(next) || panelRef.current?.contains(next)) return
      close()
    }
    window.addEventListener('pointerdown', onDown)
    window.addEventListener('keydown', onKey)
    window.addEventListener('scroll', onScroll, { passive: true })
    row?.addEventListener('focusout', onFocusOut)
    return () => {
      pendingClose?.()
      window.removeEventListener('pointerdown', onDown)
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('scroll', onScroll)
      row?.removeEventListener('focusout', onFocusOut)
    }
  }, [openKey, rowRef, panelRef, close])

  return { openKey, stage, toggle, close }
}
