'use client'

import { rowWord, DRAWING_WORDS } from '@/lib/model-lab/question/words'
import { count, rowDay, written } from '@/lib/model-lab/question/numbers'
import type { Drawing, DrawingAbout, RowIs } from '@/lib/model-lab/question/types'
import ChartTable from '@/components/charts/ChartTable'
import BarRows from './BarRows'
import styles from './drawings.module.css'

/** A relation among many things: ten groups of the same size, from the lowest of one to its highest, and what the other did in each. */
export default function StepsDrawing({ drawing, about, rowIs }: { drawing: Extract<Drawing, { kind: 'steps' }>; about: DrawingAbout; rowIs: RowIs }) {
  const { steps, unit_a: of, unit, title } = drawing
  const signedA = steps.some((step) => step.from < 0), signed = steps.some((step) => step.value < 0) || unit === 'percent'
  const span = (from: number, to: number) => `${written(from, of, { signed: signedA })} to ${written(to, of, { signed: signedA })}`
  return (
    <>
      <p className={styles.heads}><span>{about.a?.name ?? DRAWING_WORDS.group}</span><span>{title}</span></p>
      <BarRows label={title} rows={steps.map((step, index) => ({ key: String(index), name: span(step.from, step.to), value: step.value, word: written(step.value, unit, { signed }), own: true }))} />
      <ChartTable caption={title} head={[about.a?.short ?? DRAWING_WORDS.group, DRAWING_WORDS.average, DRAWING_WORDS.cases]} rows={() => steps.map((step, index) => ({ key: String(index), cells: [span(step.from, step.to), written(step.value, unit, { signed }), count(step.rows)] }))} />
      {of === null || unit === null ? <p className="mt-2 text-body-sm text-content-secondary">{DRAWING_WORDS.noCurrency}</p> : null}
      <p className="sr-only">{`One value for each ${rowWord(rowIs, 1)}, ${rowDay(drawing.day[0], rowIs)} to ${rowDay(drawing.day[drawing.day.length - 1], rowIs)}.`}</p>
    </>
  )
}
