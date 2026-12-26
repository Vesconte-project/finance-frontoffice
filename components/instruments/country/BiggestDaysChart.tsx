'use client'

import ShowAll from '@/components/instruments/ShowAll'
import { lateRows } from '@/lib/instruments/rows'
import { useState } from 'react'
import MarkedLine, { wedge } from '@/components/charts/MarkedLine'
import { markDate, type BigDays, type LineMark } from '@/lib/instruments/country'
import { changeTone, formatInstrumentChange } from '@/lib/instruments/format'
import type { InstrumentUnit } from '@/lib/instruments/view'
import styles from './Country.module.css'

/** Five years. A line of more is drawn by equal percent changes, or its first decades would lie flat. */
const LONG = 5 * 365.25 * 86_400_000

/** The ten largest days up and down on the long line, each with what came out that day. */
export default function BiggestDaysChart({ days, unit }: { days: BigDays; unit: InstrumentUnit }) {
  const [active, setActive] = useState<string | null>(null)
  const list = (title: string, tone: 'up' | 'down', marks: readonly LineMark[], late = lateRows(marks.length)) => (
    <section>
      <h3><svg viewBox="-7 -7 14 14" data-tone={tone} aria-hidden="true"><path d={wedge(tone, 6)} /></svg>{title}</h3>
      <ShowAll late={late}>
        <ol className={styles.dayList}>
          {marks.map((mark, index) => (
            <li key={mark.key} data-late={late[index]} data-on={active === mark.key ? '' : undefined} data-quiet={mark.quiet ? '' : undefined} onPointerEnter={() => setActive(mark.key)} onPointerLeave={() => setActive(null)}>
              <time dateTime={mark.date}>{markDate(mark)}</time>
              <span>{mark.title}</span>
              <strong data-tone={changeTone(formatInstrumentChange({ value: mark.change!, unit: 'percent' }), 'price')}>{formatInstrumentChange({ value: mark.change!, unit: 'percent' })}</strong>
            </li>
          ))}
        </ol>
      </ShowAll>
    </section>
  )
  return (
    <>
      <MarkedLine points={days.points} gaps={days.gaps} unit={unit} marks={[...days.up, ...days.down]} active={active} onActive={setActive} log={Date.parse(days.points[days.points.length - 1].date) - Date.parse(days.points[0].date) > LONG} />
      <div className={styles.days}>
        {list('Largest falls', 'down', days.down)}
        {list('Largest rises', 'up', days.up)}
      </div>
    </>
  )
}
