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
    const look = () => {
      const stage = stageRef.current
      const heading = stage?.querySelector('[data-list-heading]')
      const list = stage?.querySelector('[data-list]')
      if (!stage || !heading || !list) return
      const past = document.documentElement.classList.contains(PAST_HEADER)
      const { top, bottom } = heading.getBoundingClientRect()
      stage.toggleAttribute('data-stuck', past && top < 4)
      stage.toggleAttribute('data-pinned', past && list.getBoundingClientRect().top < bottom - 1)
    }
    const stop = runtime.subscribeScroll(look)
    // The site's header comes and goes after the last scroll, and the heading takes its place after that: at once with reduced motion, or else once it has slid there.
    const header = new MutationObserver(look)
    header.observe(document.documentElement, { attributeFilter: ['class'] })
    const onSlid = ({ propertyName }: TransitionEvent) => {
      if (propertyName === 'top') look()
    }
    const stage = stageRef.current
    stage?.addEventListener('transitionend', onSlid)
    return () => {
      stop()
      header.disconnect()
      stage?.removeEventListener('transitionend', onSlid)
    }
  }, [runtime, stageRef])
}
