'use client'

import { useMemo, useState } from 'react'
import ChartTable from '@/components/charts/ChartTable'
import SeriesChart, { type NamedLine, type SeriesEnd } from '@/components/charts/SeriesChart'
import { useNarrow } from '@/components/account/house/useNarrow'
import { MISSING_REASON } from '@/lib/missing-value'
import MissingValue from '@/components/ui/MissingValue'
import { drawn, rowDay, written } from '@/lib/model-lab/question/numbers'
import type { Drawing, DrawingAbout, RowIs } from '@/lib/model-lab/question/types'
import { DRAWING_WORDS, allYears, capital, lastYears, rowWord } from '@/lib/model-lab/question/words'
import DrawingKey, { type KeyItem } from './DrawingKey'
import { scaleFor, scaleWords, yearsBefore, yearsBetween } from './places'
import styles from './drawings.module.css'

type Forecast = Extract<Drawing, { kind: 'forecast' }>
const UNIT = { kind: 'index' } as const

/**
 * What it said and what came, each at the day it is of. Months kept apart are a grey band: what it said stops at the
 * cut, and comes in inside the band only with what the final test opened (`apart`).
 */
export default function ForecastDrawing({ drawing, about, rowIs, apart }: { drawing: Forecast & { level: NonNullable<Forecast['level']> }; about: DrawingAbout; rowIs: RowIs; apart: Forecast | null }) {
  const { level, unit, title, apart_from: cut } = drawing
  // Without a day to come it speaks of the day it was said.
  const now = drawing.now && { ...drawing.now, until: drawing.now.until ?? drawing.said.on[drawing.said.on.length - 1] ?? level.day[level.day.length - 1] }
  const narrow = useNarrow()
  const [whole, setWhole] = useState(false)
  const first = level.day[0], newest = level.day[level.day.length - 1]
  const all = yearsBetween(first, newest), few = narrow && !cut ? 3 : 8
  const from = whole || all <= few ? first : yearsBefore(newest, few)
  const lines = useMemo(() => {
    const line = (key: string, { said }: Forecast): NamedLine => ({ key, label: title, look: 'measure', points: said.on.flatMap((on, index) => { const value = said.value[index]; return value === null ? [] : [{ date: said.until[index] ?? on, value }] }) })
    return [
      line('said', drawing), { key: 'level', label: about.a?.short ?? DRAWING_WORDS.came, look: 'ink' as const, points: level.day.flatMap((day, index) => (day === level.day[index + 1] ? [] : [{ date: day, value: level.value[index] }])) },
      ...(apart ? [line('apart', apart)] : []),
      ...(cut && now ? [{ key: 'now', label: title, look: 'measure' as const, points: [{ date: now.until, value: now.value }] }] : []),
    ]
  }, [drawing, about, apart, title, level, cut, now])
  const ends: SeriesEnd[] = [
    { key: 'level', look: 'ink', date: newest, value: level.value[level.value.length - 1] },
    ...(now ? [{ key: 'now', look: 'measure' as const, date: now.until, value: now.value, word: drawn(now.value, unit), miss: { low: now.low, high: now.high, words: [drawn(now.low, unit), drawn(now.high, unit)] as const } }] : []),
  ]
  const seen = [...lines.flatMap(({ points }) => points.flatMap(({ date, value }) => (date >= from ? [value] : []))), ...(now ? [now.low, now.high] : [])]
  const items: KeyItem[] = [
    { look: 'measure', label: title }, { look: 'ink', label: about.a?.short ?? DRAWING_WORDS.came },
    ...(now ? [{ look: 'miss' as const, label: DRAWING_WORDS.miss }] : []), ...(cut ? [{ look: 'apart' as const, label: DRAWING_WORDS.apart }] : []),
  ]
  const until = [newest, now?.until ?? '', ...lines.map(({ points }) => points.at(-1)?.date ?? '')].sort().at(-1)!
  const rows = [drawing, ...(apart ? [apart] : [])].flatMap(({ said }) => said.on.map((on, index) => ({ on, until: said.until[index], said: said.value[index], came: said.came[index], change: said.change[index], cameChange: said.came_change[index] })))
  const came = (value: number | null, write: (value: number) => string) => (value === null ? <MissingValue key="came" variant="label" subject={DRAWING_WORDS.came} reason={DRAWING_WORDS.notYet} /> : write(value))
  const told = (value: number | null, write: (value: number) => string) => (value === null ? <MissingValue key="said" variant="label" subject={DRAWING_WORDS.said} reason={MISSING_REASON.notKnown} /> : write(value))
  const inChange = (value: number) => written(value, drawing.said.change_unit, { signed: true })
  return (
    <div className={styles.apart} data-kept-apart={cut ?? undefined}>
      <DrawingKey items={items} end={all > few ? <button type="button" className={styles.years} aria-pressed={whole} aria-label={`${lastYears(few, all)}. ${allYears(all)}`} onClick={() => setWhole((now) => !now)}>{whole ? allYears(all) : lastYears(few, all)}</button> : allYears(all)} />
      <SeriesChart
        series={lines} unit={UNIT} ariaLabel={about.title} headline="none" fill="none" legend={false} ownDates write={(value) => written(value, unit)}
        dates={{ from: first, to: until }} ranges={[{ key: from, from, changes: [] }]} range={from}
        spans={cut ? [{ from: cut, to: newest, label: DRAWING_WORDS.apart }] : []} ends={ends} scaled={scaleWords(scaleFor(seen, 6), unit)} height="16.5rem"
      />
      <ChartTable caption={about.title} head={[capital(rowWord(rowIs, 1)), DRAWING_WORDS.until, DRAWING_WORDS.said, DRAWING_WORDS.came, DRAWING_WORDS.changeSaid, DRAWING_WORDS.changeCame]}
        rows={() => rows.map((row) => ({ key: row.on, cells: [rowDay(row.on, rowIs), row.until ? rowDay(row.until, rowIs) : DRAWING_WORDS.ownDay, told(row.said, (value) => written(value, unit)), came(row.came, (value) => written(value, unit)), told(row.change, inChange), came(row.cameChange, inChange)] }))} />
    </div>
  )
}
