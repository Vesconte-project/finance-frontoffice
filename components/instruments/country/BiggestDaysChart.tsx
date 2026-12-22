'use client'

import { useState } from 'react'
import MarkedLine from '@/components/charts/MarkedLine'
import type { BigDays, LineMark } from '@/lib/instruments/country'
import { changeTone, formatInstrumentChange, formatInstrumentDate } from '@/lib/instruments/format'
import type { InstrumentUnit } from '@/lib/instruments/view'
import styles from './Country.module.css'

/** The ten largest days up and down on the long line, each with what came out that day. */
export default function BiggestDaysChart({ days, unit }: { days: BigDays; unit: InstrumentUnit }) {
  const [active, setActive] = useState<string | null>(null)
  const list = (title: string, marks: readonly LineMark[]) => (
    <section>
      <h3>{title}</h3>
      <ol className={styles.dayList}>
        {marks.map((mark) => (
          <li key={mark.key} data-on={active === mark.key ? '' : undefined} data-quiet={mark.title === 'Nothing scheduled' ? '' : undefined} onPointerEnter={() => setActive(mark.key)} onPointerLeave={() => setActive(null)}>
            <time dateTime={mark.date}>{formatInstrumentDate(mark.date)}</time>
            <span>{mark.title}</span>
            <strong data-tone={changeTone(mark.change!, 'price')}>{formatInstrumentChange({ value: mark.change!, unit: 'percent' })}</strong>
          </li>
        ))}
      </ol>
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
