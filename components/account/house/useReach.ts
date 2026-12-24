'use client'

import { useCallback, useEffect, useRef, useState, type MouseEvent } from 'react'
import { usePathname } from 'next/navigation'
import { useScrollRuntime } from '@/components/motion/ScrollRuntime'
import { accountTitle } from '@/lib/account/address'
import type { AccountPageProps } from '@/lib/account/model'
import { brandedTitle } from '@/lib/page-title'
import { panelAt, panelHref, sectionAt, type PanelKey } from './panels'

/** The panel the reader came for, and how many times one was asked for: asking again unfolds it again. */
export type Reached = Readonly<{ panel: PanelKey | null; times: number }>

/**
 * One page with a way to each of its panels. A section's address, a link of the index and the
 * browser's own Back all end the same way: the panel stands under the header, unfolded, with the
 * reading at its title. The address is written without asking the server for the page again, so the
 * tab's title is written with it.
 */
export function useReach({ section, base, query = '' }: Pick<AccountPageProps, 'section' | 'base' | 'query'>) {
  const { runtime, reducedMotion } = useScrollRuntime()
  const shown = sectionAt(usePathname(), base) ?? section
  const [reached, setReached] = useState<Reached>({ panel: shown === 'overview' ? null : shown, times: 0 })
  /** Where the page already stands (null is its top), so one move is never made twice. Undefined before the first. */
  const stands = useRef<PanelKey | null | undefined>(undefined)

  /** After the panel has unfolded: its title keeps its place, and what is under it has its height. */
  const reach = useCallback((panel: PanelKey, smooth: boolean) => {
    stands.current = panel
    setReached(({ times }) => ({ panel, times: times + 1 }))
    requestAnimationFrame(() => {
      const place = document.getElementById(panel)
      if (!place) return
      const clear = Number.parseFloat(getComputedStyle(place).scrollMarginTop) || 0
      place.querySelector<HTMLElement>('[data-panel-title]')?.focus({ preventScroll: true })
      runtime.scrollTo(Math.max(0, place.getBoundingClientRect().top + window.scrollY - clear), { smooth })
    })
  }, [runtime])

  const arrive = useCallback((panel: PanelKey | null) => {
    const { current } = stands
    if (current === panel) return
    if (panel) {
      reach(panel, false)
      return
    }
    stands.current = null
    if (current === undefined) return
    // Back at the plain page: no panel was asked for, so none is lit and the reading is at none.
    setReached(({ times }) => ({ panel: null, times }))
    const now = document.activeElement
    if (now instanceof HTMLElement && now.matches('[data-panel-title]')) now.blur()
    runtime.scrollTo(0, { smooth: false })
  }, [reach, runtime])

  // The page opened here, or a link of the site led to another section.
  useEffect(() => {
    if (stands.current !== undefined) document.title = brandedTitle(accountTitle(shown))
    const frame = requestAnimationFrame(() => arrive(panelAt(shown, window.location.hash)))
    return () => cancelAnimationFrame(frame)
  }, [shown, arrive])

  // Back and Forward: two places on the overview have one path, so the whole address is read.
  useEffect(() => {
    const moved = () => {
      const now = sectionAt(window.location.pathname, base)
      if (now) arrive(panelAt(now, window.location.hash))
    }
    window.addEventListener('popstate', moved)
    return () => window.removeEventListener('popstate', moved)
  }, [base, arrive])

  const follow = useCallback((panel: PanelKey) => (event: MouseEvent) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return
    event.preventDefault()
    const href = panelHref(panel, base, query)
    if (href !== `${window.location.pathname}${window.location.search}${window.location.hash}`) window.history.pushState(null, '', href)
    reach(panel, !reducedMotion)
  }, [base, query, reach, reducedMotion])

  return { reached, follow }
}
