'use client'

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import Play from '../Play'
import scene from '../Scene.module.css'
import type { Day } from './calls'
import Calls from './Calls'
import styles from './Day.module.css'

/** Where the window's middle is, in per cent of the way: past it the reader sees more of yesterday's page than of today's. */
const MIDDLE = 74

/**
 * The evening comes over the city from the east, and over the window on its way: under it stands today's page of the
 * model, before it yesterday's. The reader moves its edge by hand, or with the window's own choice of the day.
 */
export default function Evening({ id, plates, heads, credit }: { id: string; plates: Record<Day, ReactNode>; heads: Record<Day, ReactNode>; credit: ReactNode }) {
  const [edge, move] = useState<{ at: number; by: 'hand' | 'choice' } | null>(null)
  const day: Day = edge && edge.at > MIDDLE ? 'Yesterday' : 'Today'
  const stage = useRef<HTMLDivElement>(null)
  const chosen = useRef(false)

  // The window is there twice, once for each day: the keyboard goes on in the one that is now seen.
  useEffect(() => {
    if (!chosen.current) return
    chosen.current = false
    stage.current?.querySelector<HTMLElement>(`[data-day="${day}"] [role="radio"][aria-checked="true"]`)?.focus({ preventScroll: true })
  }, [day])

  const choose = (next: Day) => {
    if (next === day) return
    chosen.current = true
    move({ at: next === 'Yesterday' ? 100 : 36, by: 'choice' })
  }

  return (
    <Play className={`${scene.scene} ${styles.scene}`} aria-labelledby={id} start={0.55} lasts={4100}>
      <div
        ref={stage}
        className={`${scene.stage} ${styles.stage}`}
        data-shown={day}
        data-by={edge?.by}
        data-end={edge && (edge.at > 90 ? 'right' : edge.at < 14 ? 'left' : undefined)}
        style={edge ? ({ '--at': `${edge.at}%` } as CSSProperties) : undefined}
      >
        {(['Yesterday', 'Today'] as const).map((each) => (
          <div key={each} className={styles.day} data-day={each} data-theme-preview={each === 'Today' ? 'dark' : 'light'}>
            {heads[each]}
            <div className={styles.plan}>{plates[each]}</div>
            <div className={`${scene.window} ${styles.window}`} inert={each !== day}><Calls day={each} onDay={choose} /></div>
            <span className={styles.name} aria-hidden="true">{each}</span>
          </div>
        ))}
        <i className={styles.start} data-start />
        <i className={styles.edge} data-theme-preview="dark" />
        <input
          className={styles.range}
          type="range"
          min={5}
          max={100}
          step={0.1}
          value={edge?.at ?? 36}
          onChange={(event) => move({ at: Number(event.target.value), by: 'hand' })}
          aria-label="The evening’s edge"
          aria-valuetext={`${day}’s calls`}
        />
        <span className={styles.handle} data-theme-preview="dark" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M9 7l-5 5 5 5M15 7l5 5-5 5" /></svg></span>
      </div>
      {credit}
    </Play>
  )
}
