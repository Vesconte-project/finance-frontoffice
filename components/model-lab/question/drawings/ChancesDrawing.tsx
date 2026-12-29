'use client'

import ChartTable from '@/components/charts/ChartTable'
import SeriesChart, { type NamedLine } from '@/components/charts/SeriesChart'
import MissingValue from '@/components/ui/MissingValue'
import { drawn, inHundred, rowDay } from '@/lib/model-lab/question/numbers'
import type { Drawing, DrawingAbout, RowIs } from '@/lib/model-lab/question/types'
import { DRAWING_WORDS, capital, rowWord } from '@/lib/model-lab/question/words'
import DrawingKey from './DrawingKey'
import { scaleWords } from './places'
import styles from './drawings.module.css'

const usualText = (value: number | null) => (value === null ? <MissingValue key="usual" variant="label" reason={DRAWING_WORDS.notYet} /> : drawn(value, 'in_100', { places: 1 }))
type Chances = Extract<Drawing, { kind: 'chances' }>

/** A yes or no: the chance it said on each day, lighter where the answer is not known yet, over the times when it was so. */
export default function ChancesDrawing({ drawing, about, rowIs, apart }: { drawing: Chances; about: DrawingAbout; rowIs: RowIs; apart: Chances | null }) {
  const { day, value, usual, so, apart_from: cut } = drawing
  const now = usual[usual.length - 1]
  const said = about.title, share = about.b?.name ?? DRAWING_WORDS.usual
  const points = (of: Chances, known: boolean) => of.day.flatMap((date, index) => ((of.came[index] !== null) === known ? [{ date, value: of.value[index] }] : []))
  const waits = points(drawing, false)
  const lines: NamedLine[] = [
    { key: 'said', label: said, look: 'measure', points: points(drawing, true) }, ...(waits.length ? [{ key: 'waits', label: DRAWING_WORDS.waits, look: 'faded' as const, joins: 'said', points: waits }] : []),
    ...(apart ? [{ key: 'apart', label: said, look: 'measure' as const, points: points(apart, true) }, { key: 'apart-waits', label: DRAWING_WORDS.waits, look: 'faded' as const, joins: 'apart', points: points(apart, false) }] : []),
  ]
  const last = day.length - 1, end = lines.map((line) => line.points.at(-1)?.date ?? '').sort().at(-1)!
  const spans = [...so.map(([from, to]) => ({ from, to, label: about.so ?? DRAWING_WORDS.yes })), ...(cut ? [{ from: cut, to: apart ? end : day[last], label: DRAWING_WORDS.apart }] : [])]
  return (
    <div className={styles.so}>
      <DrawingKey items={[{ look: 'measure', label: said }, ...(waits.length ? [{ look: 'faded' as const, label: DRAWING_WORDS.waits }] : []), ...(so.length && about.so ? [{ look: 'so' as const, label: about.so }] : []), ...(now === null ? [] : [{ look: 'dashed' as const, label: share }])]} />
      <SeriesChart
        series={lines} unit={{ kind: 'index' }} ariaLabel={said} headline="none" fill="none" legend={false} ownDates write={inHundred} spans={spans.filter((span) => span.from <= span.to)}
        ends={[...(now === null ? [] : [{ key: 'usual', look: 'reference' as const, value: now, word: inHundred(now) }]), { key: 'said', look: 'measure', date: day[last], value: value[last], word: inHundred(value[last]) }]}
        scaled={scaleWords([0, 25, 50, 75, 100], 'in_100')} height="16rem"
      />
      <ChartTable caption={said} head={[capital(rowWord(rowIs, 1)), said, share, about.so ?? DRAWING_WORDS.came]} rows={() => [drawing, ...(apart ? [apart] : [])].flatMap((of) => of.day.map((date, index) => ({
        key: date, cells: [rowDay(date, rowIs), drawn(of.value[index], 'in_100', { places: 1 }), usualText(of.usual[index]), of.came[index] === null ? <MissingValue key="came" variant="label" reason={DRAWING_WORDS.notYet} /> : of.came[index] ? DRAWING_WORDS.yes : DRAWING_WORDS.no],
      })))} />
    </div>
  )
}
