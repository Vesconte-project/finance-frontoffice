import { useEffect, type RefObject } from 'react'
import { useScrollRuntime } from '@/components/motion/ScrollRuntime'

/** The site's header is over the page, and not at its top, from here down. */
const PAST_HEADER = 'chrome-past-fold'

/**
 * Says how the list's heading stands, for the style sheets: `data-stuck` when it reached the top
 * of the screen, `data-pinned` when rows pass under it.
 */
export function useListPosition(stageRef: RefObject<HTMLElement | null>) {
  const { runtime } = useScrollRuntime()
  useEffect(() => {
    const stop = runtime.subscribeScroll(() => {
      const stage = stageRef.current
      const heading = stage?.querySelector('[data-list-heading]')
      const list = stage?.querySelector('[data-list]')
      if (!stage || !heading || !list) return
      const past = document.documentElement.classList.contains(PAST_HEADER)
      const { top, bottom } = heading.getBoundingClientRect()
      stage.toggleAttribute('data-stuck', past && top < 4)
      stage.toggleAttribute('data-pinned', past && list.getBoundingClientRect().top < bottom - 1)
    })
    return () => {
      stop()
    }
  }, [runtime, stageRef])
}
