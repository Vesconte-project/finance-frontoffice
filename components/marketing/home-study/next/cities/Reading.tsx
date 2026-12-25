'use client'

import { useEffect, useRef, useState, type ComponentPropsWithoutRef } from 'react'
import { useScrollRuntime } from '@/components/motion/ScrollRuntime'
import styles from './City.module.css'

const NAME = '[data-says]'

/**
 * The line under the title. While the reader rests on a name of the map, by pointer, keyboard or finger, it says that
 * company's sales. As one/manhattan/Reading.tsx, which knows only names that are links: a finger on one of those leaves
 * the page, on one that `waits` for its page it stays until the next touch. The map is about as high as the screen, so for
 * the keyboard and the finger, which may stand where the line is out of view, the page brings it in.
 */
export default function Reading({ children, ...line }: ComponentPropsWithoutRef<'p'>) {
  const ref = useRef<HTMLParagraphElement>(null)
  const [rests, setRests] = useState<string>()
  const { reducedMotion, runtime } = useScrollRuntime()

  useEffect(() => {
    const map = ref.current?.closest('section')
    if (!map) return
    let touched: Element | null = null
    const nameAt = (target: EventTarget | null) => (target instanceof Element ? target.closest(NAME) : null)
    const read = () => {
      const name = touched ?? map.querySelector(`${NAME}:hover`) ?? map.querySelector(`${NAME}:focus-visible`)
      setRests(name?.getAttribute('data-says') ?? undefined)
    }
    /** The title and its amount come in as far as the name stays in view; for a finger, which has let go of the name, at least the line does. */
    const bring = (name: Element, finger: boolean) => {
      const says = ref.current?.getBoundingClientRect()
      const words = ref.current?.parentElement?.getBoundingClientRect()
      const own = name.querySelector('text')?.getBoundingClientRect()
      // The site's bar stays over the top of the page.
      const top = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0
      const foot = window.innerHeight - 12
      if (!says || !words || !own || (says.top >= top && says.bottom <= foot)) return
      const below = says.bottom > foot
      let by = Math.max(own.bottom - foot, Math.min(own.top - top, below ? words.bottom - foot : words.top - top))
      if (finger) by = below ? Math.max(by, says.bottom - foot) : Math.min(by, says.top - top)
      runtime.scrollTo(window.scrollY + by, { smooth: finger && !reducedMotion })
    }
    const change = (event: Event) => { if (nameAt(event.target)) read() }
    const focus = (event: Event) => {
      const name = nameAt(event.target)
      if (!name) return
      read()
      // The browser first brings the name itself into view.
      window.requestAnimationFrame(() => { if (name.matches(':focus-visible')) bring(name, false) })
    }
    // On leaving, the browser has not yet moved the focus when it says so.
    const leave = (event: Event) => { if (nameAt(event.target)) window.requestAnimationFrame(read) }
    const touch = ({ pointerType, target }: PointerEvent) => {
      const name = pointerType === 'mouse' ? null : nameAt(target)
      const was = touched
      touched = name && map.contains(name) && name.hasAttribute('data-waits') ? name : null
      if (touched === was) return
      was?.removeAttribute('data-touched')
      touched?.setAttribute('data-touched', '')
      read()
      if (touched) bring(touched, true)
    }
    map.addEventListener('pointerover', change)
    map.addEventListener('pointerout', leave)
    map.addEventListener('focusin', focus)
    map.addEventListener('focusout', leave)
    document.addEventListener('pointerup', touch)
    return () => {
      map.removeEventListener('pointerover', change)
      map.removeEventListener('pointerout', leave)
      map.removeEventListener('focusin', focus)
      map.removeEventListener('focusout', leave)
      document.removeEventListener('pointerup', touch)
      touched?.removeAttribute('data-touched')
    }
  }, [reducedMotion, runtime])

  // The names carry the same words as their own labels, so nothing is announced twice.
  return <p ref={ref} {...line}>{rests ? <span className={styles.says}>{rests}</span> : children}</p>
}
