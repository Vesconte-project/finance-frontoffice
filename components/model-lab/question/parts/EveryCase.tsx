'use client'

import { useEffect, useRef, useState } from 'react'
import { buttonClass } from '@/components/ui/Button'
import MissingValue from '@/components/ui/MissingValue'
import StatePrompt from '@/components/ui/StatePrompt'
import { MISSING_REASON } from '@/lib/missing-value'
import { describeError } from '@/lib/model-lab/client'
import { question } from '@/lib/model-lab/question/client'
import { count, inHundred, rowDay, written } from '@/lib/model-lab/question/numbers'
import { casesRead, casesWritten, COUNTED_WORDS, PART_TEXT, unavailableWord } from '@/lib/model-lab/question/words'
import type { Answer, Cases } from '@/lib/model-lab/question/types'
import styles from './parts.module.css'
import ThingsNotUsed from './ThingsNotUsed'

const PAGE = 25
type Column = Cases['columns'][number]

function cell(column: Column, value: string | number | null) {
  if (value === null) return <MissingValue reason={MISSING_REASON.notKnown} variant="label" />
  if (column.unit === 'yes_no') return value ? PART_TEXT.yes : PART_TEXT.no
  if (typeof value === 'string') return column.unit === 'day' || column.unit === 'month' ? rowDay(value, column.unit === 'month' ? 'month' : 'day') : value
  if (column.unit === 'in_100') return inHundred(value)
  return column.unit === 'day' || column.unit === 'month' || column.unit === 'text' ? count(value) : written(value, column.unit)
}
const isFigure = ({ unit }: Column) => unit !== 'day' && unit !== 'month' && unit !== 'text' && unit !== 'yes_no'

/** Part 5: every case, read when the part opens, a page of 25 at a time, the newest first. */
export default function EveryCase({ answer }: { answer: Answer }) {
  const { test_id: testId, version, cases, counted } = answer
  // The cursors that lead to each page read so far; the last one is on the screen.
  const [cursors, setCursors] = useState<readonly (string | null)[]>([null])
  const [read, setRead] = useState<Cases | null>(null)
  const [failed, setFailed] = useState<string | null>(null)
  const [asked, setAsked] = useState(0)
  const [busy, setBusy] = useState(true)
  const tableRef = useRef<HTMLDivElement>(null)
  const number = version?.number ?? null
  const cursor = cursors[cursors.length - 1]
  const there = cases !== null

  useEffect(() => {
    if (!there) return
    const stop = new AbortController()
    question.cases(testId, { version: number, cursor, limit: PAGE }, stop.signal).then(
      (page) => { setRead(page); setBusy(false) },
      (error: unknown) => { if (!stop.signal.aborted) { setFailed(describeError(error)); setBusy(false) } }
    )
    return () => stop.abort()
  }, [there, testId, number, cursor, asked])

  function go(next: readonly (string | null)[]) {
    if (busy) return
    setBusy(true)
    setFailed(null)
    setCursors(next)
    tableRef.current?.scrollTo({ left: 0 })
  }
  function again() {
    setBusy(true)
    setFailed(null)
    setAsked((n) => n + 1)
  }

  const facts: readonly (readonly [string, number])[] = counted ? [
    [COUNTED_WORDS.left_out, counted.left_out], [COUNTED_WORDS.left_out_by_choice, counted.left_out_by_choice ?? 0], [COUNTED_WORDS.in_neither_part, counted.in_neither_part],
    [COUNTED_WORDS.estimated, counted.cases_with_marks?.estimated ?? 0], [COUNTED_WORDS.list_of_today, counted.cases_with_marks?.list_of_today ?? 0], [PART_TEXT.faults, counted.faults.length],
  ] : []
  const first = (cursors.length - 1) * PAGE
  return (
    <div className={styles.stack} data-every-case="">
      {!there ? <MissingValue reason={unavailableWord(answer, 'cases')} variant="label" /> : failed ? (
        <StatePrompt id="lab.question.answer-cases-failed" params={{ name: failed }} actions={(copy) => <button type="button" className={buttonClass({ variant: 'secondary', size: 'sm' })} onClick={again}>{copy.primary}</button>} />
      ) : !read ? <p>{PART_TEXT.casesReading}</p> : (
        <>
          <p>{PART_TEXT.newest}{cases.written < cases.rows ? ` ${casesWritten(cases.written, cases.rows)}` : ''}</p>
          <div ref={tableRef} className={styles.scroll} role="region" aria-label="Every case" tabIndex={0} data-scroll-x="" data-lenis-prevent-horizontal="">
            <table className={styles.table} aria-busy={busy || undefined}>
              <thead><tr>{read.columns.map((column) => <th key={column.key} scope="col" className={isFigure(column) ? styles.figure : undefined}>{column.name}</th>)}</tr></thead>
              <tbody>
                {read.rows.map((row, i) => (
                  <tr key={i}>{read.columns.map((column, k) => (k === 0 ? <th key={column.key} scope="row">{cell(column, row[column.key] ?? null)}</th> : <td key={column.key} className={isFigure(column) ? styles.figure : undefined}>{cell(column, row[column.key] ?? null)}</td>))}</tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className={styles.pager}>
            <button type="button" className={styles.quiet} aria-disabled={cursors.length === 1 || busy || undefined} onClick={() => { if (cursors.length > 1) go(cursors.slice(0, -1)) }}>{PART_TEXT.later}</button>
            <button type="button" className={styles.quiet} aria-disabled={!read.next_cursor || busy || undefined} onClick={() => { if (read.next_cursor) go([...cursors, read.next_cursor]) }}>{PART_TEXT.earlier}</button>
          </div>
        </>
      )}
      <p role="status" className={read && there && !failed ? undefined : 'sr-only'}>{read && there && !failed && !busy ? casesRead(first + 1, first + read.rows.length, read.of) : ''}</p>
      {facts.some(([, n]) => n > 0) ? <dl className={styles.pairs}>{facts.filter(([, n]) => n > 0).map(([name, n]) => <div key={name}><dt>{name}</dt><dd>{count(n)}</dd></div>)}</dl> : null}
      <ThingsNotUsed answer={answer} />
    </div>
  )
}
