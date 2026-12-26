'use client'

import { useEffect, useRef } from 'react'
import type { Answer } from './answers'
import { flow } from './flow'
import styles from './TodaySorted.module.css'

/** The past as sand: much of it comes to a company the model is sure of, little to the others, each stream into its own row of the window. */
export default function Stream({ answers, chosen }: { answers: readonly Answer[]; chosen: string | null }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  // Which stream is lit; the sand itself is laid anew only for another day or size.
  const lit = useRef(-1)
  const again = useRef<(() => void) | null>(null)

  useEffect(() => {
    lit.current = answers.findIndex(({ name }) => name === chosen)
    again.current?.()
  }, [answers, chosen])

  useEffect(() => {
    const sheet = canvas.current
    const field = sheet?.parentElement
    const pen = sheet?.getContext('2d', { alpha: false })
    if (!sheet || !field || !pen) return
    let sand: ReturnType<typeof flow> | null = null
    const { fontFamily: family } = getComputedStyle(field)
    let ready = false
    const box = (name: string) => field.querySelector<HTMLElement>(`[data-box='${name}']`)!
    const paint = () => {
      if (!ready) return
      const style = getComputedStyle(field)
      const colour = (name: string) => style.getPropertyValue(name).trim()
      const dots = Math.min(2, window.devicePixelRatio)
      const [width, height] = [Math.round(field.clientWidth * dots), Math.round(field.clientHeight * dots)]
      if (sheet.width !== width || sheet.height !== height) { sheet.width = width; sheet.height = height }
      if (!sand) {
        const [row, from] = [box('row'), box('from')]
        sand = flow(answers, {
          width: field.clientWidth, edge: row.offsetLeft + row.offsetWidth, ends: Number.parseFloat(colour('--ends')), row: row.offsetHeight,
          tops: answers.map((_, at) => row.offsetTop + at * row.offsetHeight), family,
          from: from.offsetHeight ? [from.offsetTop, from.offsetTop + from.offsetHeight] : null, many: Number(colour('--grains')), grain: Number(colour('--grain')),
        })
      }
      sand.draw(pen, { bg: colour('--bg'), won: colour('--won'), lost: colour('--lost'), wonRead: colour('--won-read'), lostRead: colour('--lost-read'), row: colour('--text-muted') }, dots, lit.current)
    }
    again.current = paint
    // The numbers are drawn in the site's typeface, so it has to be there.
    void document.fonts.load(`500 40px ${family}`).catch(() => null).then(() => { ready = true; paint() })
    const size = new ResizeObserver(() => { sand = null; paint() })
    size.observe(field)
    const root = new MutationObserver(paint)
    root.observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'data-theme'] })
    const scheme = window.matchMedia('(prefers-color-scheme: dark)')
    scheme.addEventListener('change', paint)
    return () => { again.current = null; size.disconnect(); root.disconnect(); scheme.removeEventListener('change', paint) }
  }, [answers])

  return (
    <div className={styles.stream}>
      <canvas ref={canvas} role="img" aria-label="Past examples run like sand into the rows and write there how sure the model is: much sand to the companies that are in, little to those that are out" />
      {['row', 'from'].map((name) => <i key={name} data-box={name} className={styles.box} aria-hidden="true" />)}
    </div>
  )
}
