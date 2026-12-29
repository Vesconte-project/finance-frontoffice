'use client'

import { useMemo } from 'react'
import ScatterPath from '@/components/charts/ScatterPath'
import { drawn, rowDay, written } from '@/lib/model-lab/question/numbers'
import type { Drawing, DrawingAbout, RowIs } from '@/lib/model-lab/question/types'
import { DRAWING_WORDS, capital, oneDot, rowWord } from '@/lib/model-lab/question/words'
import DrawingKey from './DrawingKey'
import styles from './drawings.module.css'

const hasSides = (values: readonly number[]) => values.some((value) => value < 0) && values.some((value) => value > 0)

/** A relation: one dot for each period, the two going the same way in the accent and opposite ways in grey. */
export default function PairsDrawing({ drawing, about, rowIs }: { drawing: Extract<Drawing, { kind: 'pairs' }>; about: DrawingAbout; rowIs: RowIs }) {
  const { day, a, b, marked } = drawing
  // Two levels that never cross zero go no way: their dots have one colour.
  const ways = hasSides(a) && hasSides(b)
  const items = useMemo(() => day.map((at, index) => ({
    key: at, name: rowDay(at, rowIs), x: a[index], y: b[index], filled: !ways || Math.sign(a[index]) === Math.sign(b[index]), standsOut: marked.some((mark) => mark.day === at),
  })), [day, a, b, marked, rowIs, ways])
  // The server sends the two ends of the line, with the slope that the answer says.
  const line = useMemo(() => {
    if (!drawing.line) return null
    const { a: [from, to], b: [start, end] } = drawing.line
    return to === from ? null : { slope: (end - start) / (to - from), start: start - (from * (end - start)) / (to - from) }
  }, [drawing.line])
  const axis = (of: DrawingAbout['a'], values: readonly number[]) => {
    const unit = !of || of.unit === 'day' || of.unit === 'month' || of.unit === 'text' || of.unit === 'yes_no' ? 'index' : of.unit, signed = hasSides(values)
    return {
      label: of?.short ?? '', unit: { kind: 'index' as const },
      title: <><span className={styles.wide}>{of?.name}</span><span className={styles.narrow}>{of?.short}</span></>,
      write: (value: number) => written(value, unit, { signed }), tick: (value: number) => drawn(value, unit, { signed, places: Number.isInteger(value) ? 0 : Number.isInteger(value * 10) ? 1 : 2 }),
    }
  }
  return (
    <>
      <DrawingKey end={oneDot(rowIs)} items={[...(ways ? [{ look: 'dot' as const, label: DRAWING_WORDS.same }, { look: 'greyDot' as const, label: DRAWING_WORDS.opposite }] : []), ...(line ? [{ look: 'ink' as const, label: about.title }] : [])]} />
      <ScatterPath ways ariaLabel={about.title} itemName={capital(rowWord(rowIs, 1))} items={items} x={axis(about.a, a)} y={axis(about.b, b)} line={line ?? undefined} {...(ways ? { filledLabel: DRAWING_WORDS.same, plainLabel: DRAWING_WORDS.opposite } : {})} />
      {about.a?.unit === null || about.b?.unit === null ? <p className="mt-2 text-body-sm text-content-secondary">{DRAWING_WORDS.noCurrency}</p> : null}
    </>
  )
}
