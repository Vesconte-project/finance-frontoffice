'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import SegmentedControl from '@/components/ui/SegmentedControl'
import { ccbysa } from '../../next/sources/links'
import SourcesLink from '../../next/sources/SourcesLink'
import Credit from '../../one/Credit'
import { IN, OUT, STOCKS } from './day'
import styles from './Day.module.css'
import { Stop, useStop } from './Journey'
import Plate from './Plate'
import { WORDS } from './said'
import Words from './Words'

const DAYS = ['Yesterday', 'Today'] as const
type Day = (typeof DAYS)[number]
/** How long the edge of the night takes from the top of the view to its foot (Day.module.css, --night-fallen). */
const FALLS = 2600

/**
 * The night comes down over the city, whose map has the east at the top, and goes on down the page: as its edge passes a
 * row, the row has its answer for the new day. Back to yesterday the edge goes up again.
 */
export default function DayStop({ at }: { at: number }) {
  const { state, play, still } = useStop(at)
  const [day, setDay] = useState<Day>('Today')
  const touched = useRef(false)
  useEffect(() => {
    const timer = window.setTimeout(() => { if (!touched.current) setDay(play ? 'Today' : 'Yesterday') }, play && !still ? 1100 : 0)
    return () => window.clearTimeout(timer)
  }, [play, still])
  const choose = useCallback((to: Day) => {
    touched.current = true
    setDay(to)
  }, [])

  const night = day === 'Today'
  return (
    <Stop
      at={at}
      address="/lab/models"
      label="A model’s answers for the day, an example"
      title="front-b-day"
      words={null}
      credit={<Credit short={<>São Paulo. Prefeitura de São Paulo, {ccbysa}. <SourcesLink id="sao-paulo" of="São Paulo" /></>}>São Paulo. Data: Prefeitura de São Paulo, GeoSampa, {ccbysa}; Google. <SourcesLink id="sao-paulo" of="São Paulo" /></Credit>}
      place={(
        <>
          <div className={styles.sky} data-theme-preview="light">
            <Plate file="next-city-sao-paulo" wide="desk" narrow="phone" size={[1920, 856]} className={styles.plate} only="light" />
            <Words id="front-b-day" {...WORDS.day} heard={!night} />
          </div>
          <div className={`${styles.sky} ${styles.night}`} data-theme-preview="dark" data-fallen={night ? '' : undefined}>
            <Plate file="next-city-sao-paulo" wide="desk" narrow="phone" size={[1920, 856]} className={styles.plate} only="dark" />
            <Words id="front-b-day" {...WORDS.day} heard={night} />
          </div>
        </>
      )}
      front={<div className={styles.edge} data-fallen={night ? '' : undefined} aria-hidden="true"><i /></div>}
    >
      <ModelPage day={day} onDay={choose} here={state === 'open'} />
    </Stop>
  )
}

const FROM = 40
const TO = 65
const along = (sure: number) => `${((sure - FROM) / (TO - FROM)) * 100}%`

function Answer({ is }: { is: boolean }) {
  return (
    <span className={styles.answer} data-in={is ? '' : undefined}>
      <svg viewBox="0 0 10 10" width="11" height="11" aria-hidden="true">{is ? <path d="M5 1 9.5 9h-9z" fill="currentColor" /> : <circle cx="5" cy="5" r="3.6" fill="none" stroke="currentColor" strokeWidth="1.3" />}</svg>
      {is ? 'In' : 'Out'}
    </span>
  )
}

function ModelPage({ day, onDay, here }: { day: Day; onDay: (day: Day) => void; here: boolean }) {
  const ref = useRef<HTMLDivElement>(null)
  const night = day === 'Today'

  /** When the edge passes each row, from where the rows are. */
  useEffect(() => {
    const root = ref.current
    const view = root?.closest('section')?.querySelector('[data-place]')?.firstElementChild
    if (!root || !view || !here) return
    const measure = () => {
      const { top } = view.getBoundingClientRect(), high = view.clientHeight
      // While the window unfolds the page already stands where it will.
      root.querySelectorAll<HTMLElement>('[data-row]').forEach((row) => {
        const { top: from, height } = row.getBoundingClientRect()
        const far = Math.min(1, Math.max(0, (from + height / 2 - top) / high))
        row.style.setProperty('--down', `${Math.round(far * FALLS)}ms`)
        row.style.setProperty('--back', `${Math.round((1 - far) * FALLS)}ms`)
      })
    }
    measure()
    const timer = window.setTimeout(measure, 700)
    window.addEventListener('resize', measure)
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener('resize', measure)
    }
  }, [here])

  const count = STOCKS.filter(({ is }) => is[night ? 1 : 0]).length
  return (
    <div ref={ref} className={styles.page} data-day={night ? 'today' : 'yesterday'}>
      <div className={styles.head}>
        <p>Will my 6 stocks beat SPY over 10 trading days?</p>
        <em>Example</em>
      </div>
      <div className={styles.count}>
        <p><strong>{count} in,</strong> of {STOCKS.length}</p>
        <SegmentedControl options={DAYS} value={day} onChange={onDay} ariaLabel="Day" />
      </div>
      <div className={styles.table}>
        <div className={styles.scale} aria-hidden="true"><span /><p><i style={{ left: along(OUT) }}>{OUT}%</i><i style={{ left: along(IN) }}>{IN}%</i></p><span>Sure</span><span>{day}</span></div>
        <ul>
          {STOCKS.map(({ symbol, name, sure, is }) => (
            <li key={symbol} data-row>
              <p className={styles.name}>{name}<span>{symbol}</span></p>
              <div className={styles.line} aria-hidden="true">
                <i className={styles.band} style={{ left: along(OUT), width: `${((IN - OUT) / (TO - FROM)) * 100}%` }} />
                <i className={styles.was} style={{ left: along(sure[0]) }} />
                <i className={styles.dot} data-in={is[night ? 1 : 0] ? '' : undefined} style={{ left: along(sure[night ? 1 : 0]) }} />
              </div>
              {(['yesterday', 'today'] as const).map((of, index) => (
                <p key={of} className={styles.reading} data-of={of} aria-hidden={(index === 1) !== night}><span>{sure[index]}%</span><Answer is={is[index]} /></p>
              ))}
            </li>
          ))}
        </ul>
      </div>
      <p className={styles.rule}>In at {IN}% or more. Out under {OUT}%. Between, no change.</p>
    </div>
  )
}
