import { useEffect, type RefObject } from 'react'
import { useScrollRuntime } from '@/components/motion/ScrollRuntime'

/** `data-scrolled` once the page left its top: from there on it passes under the site's header. */
export function useScrolled(stageRef: RefObject<HTMLElement | null>) {
  const { runtime } = useScrollRuntime()
  useEffect(() => {
    const stop = runtime.subscribeScroll(({ scroll }) => stageRef.current?.toggleAttribute('data-scrolled', scroll > 0))
    return () => {
      stop()
    }
  }, [runtime, stageRef])
}
