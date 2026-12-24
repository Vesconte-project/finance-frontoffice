'use client'

import { useEffect, useRef, useState, type ReactNode } from 'react'

/** The line under the title. While the pointer or the keyboard rests on a name of the chart, it says that company's sales. */
export default function Reading({ className, children }: { className: string; children: ReactNode }) {
  const ref = useRef<HTMLParagraphElement>(null)
  const [says, setSays] = useState<string>()

  useEffect(() => {
    const chart = ref.current?.closest('section')
    if (!chart) return
    const nameAt = (target: EventTarget | null) => (target instanceof Element ? target.closest('a[data-says]') : null)
    const read = () => {
      const name = chart.querySelector('a[data-says]:hover') ?? chart.querySelector('a[data-says]:focus-visible')
      setSays(name?.getAttribute('data-says') ?? undefined)
    }
    const change = (event: Event) => { if (nameAt(event.target)) read() }
    // On leaving, the browser has not yet moved the focus when it says so.
    const leave = (event: Event) => { if (nameAt(event.target)) window.requestAnimationFrame(read) }
    chart.addEventListener('pointerover', change)
    chart.addEventListener('pointerout', leave)
    chart.addEventListener('focusin', change)
    chart.addEventListener('focusout', leave)
    return () => {
      chart.removeEventListener('pointerover', change)
      chart.removeEventListener('pointerout', leave)
      chart.removeEventListener('focusin', change)
      chart.removeEventListener('focusout', leave)
    }
  }, [])

  // The names carry the same words as their own labels, so nothing is announced twice.
  return <p ref={ref} className={className}>{says ?? children}</p>
}
