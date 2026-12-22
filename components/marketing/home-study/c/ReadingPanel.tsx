'use client'

import type { ReactNode } from 'react'
import MissingValue from '@/components/ui/MissingValue'
import { pointing } from './pointing'
import { useGlide } from './use-glide'
import styles from './ReadingPanel.module.css'

export type Reading = {
  key: string
  label: string
  value: string
  /** A second, quieter value: a sector, a place. */
  note?: string
  /** Where it stands on its own scale, 0 to 1. */
  at: number
  /** A stretch of the scale drawn behind the mark. */
  band?: readonly [number, number]
  /** The same reading at another time, to compare with. */
  before?: number
  /** Said where the value would stand; nothing is then placed on the scale. */
  missing?: string
  /** The others on the same scale. */
  marks?: readonly number[]
  tone: string
  /** Its colour names it elsewhere on the table. */
  swatch?: boolean
}

const ROWS = 6

/** The readings beside every drawing: the same scales, moved to what is under the lens. */
export default function ReadingPanel({ title, meta, readings, foot, source, chosen, pointed, onChoose, onPoint, verb }: {
  title: string
  meta: string
  readings: readonly Reading[]
  foot?: ReactNode
  source: ReactNode
  chosen: string | null
  pointed: string | null
  onChoose: (key: string) => void
  onPoint: (key: string | null) => void
  /** What choosing a reading does, for its spoken name. */
  verb?: string
}) {
  const places = useGlide(Array.from({ length: ROWS }, (_, row) => {
    const reading = readings[row]
    return reading ? [reading.at, reading.band?.[0] ?? 0, reading.band?.[1] ?? 0] : [0, 0, 0]
  }).flat())
  const percent = (value: number) => `${(Math.max(0, Math.min(1, value)) * 100).toFixed(2)}%`
  return (
    <aside className={styles.panel} aria-label={title}>
      <header className={styles.head}>
        <h3>{title}</h3>
        <span>{meta}</span>
      </header>
      <ul className={styles.readings} onPointerLeave={() => onPoint(null)}>
        {readings.map((reading, row) => (
          <li key={row}>
            <button
              type="button"
              className={styles.reading}
              data-tone={reading.tone}
              data-lit={pointed === reading.key || undefined}
              aria-pressed={chosen === reading.key}
              aria-label={`${verb ? `${verb} ` : ''}${reading.label}: ${reading.missing ?? reading.value}${reading.note ? `, ${reading.note}` : ''}`}
              onPointerMove={(event) => { if (pointing(event)) onPoint(reading.key) }}
              onFocus={() => onPoint(reading.key)}
              onBlur={() => onPoint(null)}
              onClick={() => onChoose(reading.key)}
            >
              <span className={styles.words}>
                <strong>{reading.swatch ? <i aria-hidden="true" /> : null}{reading.label}</strong>
                {reading.note ? <span className={styles.note}>{reading.note}</span> : null}
                <span className={styles.value}>{reading.missing ? <MissingValue reason={reading.missing} variant="label" /> : reading.value}</span>
              </span>
              <span className={styles.scale} aria-hidden="true">
                {reading.band ? <span className={styles.band} style={{ left: percent(places[row * 3 + 1]), width: percent(places[row * 3 + 2] - places[row * 3 + 1]) }} /> : null}
                {reading.marks?.map((mark, index) => <span key={index} className={styles.other} style={{ left: percent(mark) }} />)}
                {reading.before === undefined ? null : <span className={styles.before} style={{ left: percent(reading.before) }} />}
                {reading.missing ? null : <span className={styles.dot} style={{ left: percent(places[row * 3]) }} />}
              </span>
            </button>
          </li>
        ))}
      </ul>
      {foot ? <p className={styles.foot}>{foot}</p> : null}
      <div className={styles.source}>{source}</div>
    </aside>
  )
}
