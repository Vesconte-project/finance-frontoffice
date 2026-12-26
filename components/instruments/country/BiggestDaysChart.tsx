'use client'

import ShowAll from '@/components/instruments/ShowAll'
import { lateRows } from '@/lib/instruments/rows'
import { useState } from 'react'
import MarkedLine from '@/components/charts/MarkedLine'
import type { BigDays, LineMark } from '@/lib/instruments/country'
import { changeTone, formatInstrumentChange, formatInstrumentDate } from '@/lib/instruments/format'
import type { InstrumentUnit } from '@/lib/instruments/view'
import styles from './Country.module.css'

/** The ten largest days up and down on the long line, each with what came out that day. */
export default function BiggestDaysChart({ days, unit }: { days: BigDays; unit: InstrumentUnit }) {
  const [active, setActive] = useState<string | null>(null)
  const list = (title: string, marks: readonly LineMark[], late = lateRows(marks.length)) => (
    <section>
      <h3>{title}</h3>
      <ShowAll late={late}>
        <ol className={styles.dayList}>
          {marks.map((mark, index) => (
            <li key={mark.key} data-late={late[index]} data-on={active === mark.key ? '' : undefined} data-quiet={mark.title === 'Nothing scheduled' ? '' : undefined} onPointerEnter={() => setActive(mark.key)} onPointerLeave={() => setActive(null)}>
              <time dateTime={mark.date}>{formatInstrumentDate(mark.date)}</time>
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
      <MarkedLine points={days.points} unit={unit} marks={[...days.up, ...days.down]} active={active} onActive={setActive} log={days.points.length > 1500} />
      <div className={styles.days}>
        {list('Largest falls', days.down)}
        {list('Largest rises', days.up)}
      </div>
    </>
  )
}
