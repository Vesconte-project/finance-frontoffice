'use client'

import ChartTable from '@/components/charts/ChartTable'
import SeriesChart, { type NamedLine } from '@/components/charts/SeriesChart'
import { formatFullDay } from '@/lib/format-date'
import { written } from '@/lib/model-lab/question/numbers'
import type { Drawing, DrawingAbout } from '@/lib/model-lab/question/types'
import { DRAWING_WORDS } from '@/lib/model-lab/question/words'
import DrawingKey from './DrawingKey'
import { scaleFor, scaleWords } from './places'
import styles from './drawings.module.css'

type After = Extract<Drawing, { kind: 'after' }>

/** What came after each time it happened, as a dot at its day; across them their average and the usual of the other days. */
export default function AfterDrawing({ drawing, about, apart }: { drawing: After; about: DrawingAbout; apart: After | null }) {
  const { day, value, usual, unit, sent, of, apart_from: cut } = drawing
  const points = (from: After) => from.day.map((date, index) => ({ date, value: from.value[index] }))
  const dots: NamedLine[] = [drawing, ...(apart ? [apart] : [])].map((from, index) => ({ key: index ? 'apart' : 'each', label: DRAWING_WORDS.eachTime, look: 'solid', draw: 'dots', points: points(from) }))
  // The average is only placed, never written: the page has it from the server. Without every dot it would be another one.
  const average = sent === of && value.length ? value.reduce((sum, one) => sum + one, 0) / value.length : null
  const end = [...day, ...(apart?.day ?? [])].sort().at(-1)!
  const signed = value.some((one) => one < 0)
  const name = about.b?.name ?? about.title
  return (
    <div className={styles.apart}>
      <DrawingKey items={[{ look: 'inkDot', label: DRAWING_WORDS.eachTime }, ...(average === null ? [] : [{ look: 'measure' as const, label: DRAWING_WORDS.average }]), { look: 'greyDashed', label: DRAWING_WORDS.usual }, ...(cut && apart ? [{ look: 'apart' as const, label: DRAWING_WORDS.apart }] : [])]} />
      <p className={styles.axis}><span className={styles.wide}>{name}</span><span className={styles.narrow}>{about.b?.short ?? name}</span></p>
      <SeriesChart
        series={dots} unit={{ kind: 'index' }} ariaLabel={about.title} headline="none" fill="none" legend={false} ownDates write={(one) => written(one, unit, { signed })}
        spans={cut && apart ? [{ from: cut, to: end, label: DRAWING_WORDS.apart }] : []}
        ends={[{ key: 'usual', look: 'reference', value: usual }, ...(average === null ? [] : [{ key: 'average', look: 'measure' as const, value: average }])]}
        scaled={scaleWords(scaleFor([...value, ...(apart?.value ?? []), usual, 0], 6), unit, signed)} height="16rem"
      />
      <ChartTable caption={about.title} head={[about.a?.short ?? 'Day', about.b?.short ?? DRAWING_WORDS.came]} rows={() => [drawing, ...(apart ? [apart] : [])].flatMap(points).map((point, index) => ({ key: `${point.date}-${index}`, cells: [formatFullDay(point.date) ?? point.date, written(point.value, unit, { signed })] }))} />
    </div>
  )
}
