'use client'

import { ChevronDown } from 'lucide-react'
import { useId, useState } from 'react'
import MissingValue from '@/components/ui/MissingValue'
import SegmentedControl from '@/components/ui/SegmentedControl'
import { formatMonth } from '@/lib/format-date'
import { MISSING_REASON } from '@/lib/missing-value'
import { count } from '@/lib/model-lab/question/numbers'
import type { Estimated, Move, RowIs } from '@/lib/model-lab/question/types'
import { COUNTING, ESTIMATED_WORDS as WORDS, estimatedIntro, leaveOutText, measuresText, rowsText, waitText } from '@/lib/model-lab/question/words'
import YearsBar, { yearMarks, type Span } from './YearsBar'
import styles from './EstimatedDays.module.css'

/* The roles are written out because the table is laid out as a grid, which would take them away. */
/** The table of the days that were estimated. With `onMove` each line has Keep and Leave out, and a phone opens it from one row. `counting`: what is left without each one is on its way. */
export type EstimatedDaysProps = Readonly<{ estimated: Estimated; rowIs: RowIs | null; onMove?: (moves: readonly Move[]) => void; busy?: boolean; counting?: boolean }>
type Measure = Estimated['measures'][number]

/** What a measure counts by, from how many values a year has: the wait begins when that ends. */
function periodOf({ wait, years }: Measure): string | null {
  if (wait.after === 'value_day') return null
  const most = Math.max(0, ...years.map((year) => year.estimated + year.known))
  return most === 12 ? 'month' : most === 4 ? 'quarter' : most === 1 ? 'year' : 'period'
}

export default function EstimatedDays({ estimated, rowIs, onMove, busy = false, counting = false }: EstimatedDaysProps) {
  const id = useId()
  const [open, setOpen] = useState(false)
  const { measures, several, note, corrected } = estimated
  if (!measures.length) return null
  const rows = (n: number) => (rowIs ? rowsText(n, rowIs) : count(n))
  const all = measures.flatMap((measure) => measure.years.map((year) => year.year))
  const span: Span | null = all.length ? [all.reduce((a, b) => Math.min(a, b)), all.reduce((a, b) => Math.max(a, b)) + 1] : null
  return (
    <section className={styles.days} aria-labelledby={`${id}-title`} aria-busy={busy || undefined} data-estimated-days="" data-folds={onMove ? '' : undefined}>
      <h2 id={`${id}-title`} className={styles.title}>{WORDS.title}</h2>
      {onMove ? (
        <button type="button" className={styles.opener} aria-expanded={open} aria-controls={`${id}-body`} onClick={() => setOpen((now) => !now)}>
          <span><b>{WORDS.title}</b>{measuresText(measures.length)}{several ? ` ${leaveOutText(several.lines.length, measures.length, rows(several.rows_left_without))}` : ''}</span>
          <ChevronDown size={14} aria-hidden="true" />
        </button>
      ) : null}
      <div id={`${id}-body`} className={styles.body} data-open={open ? '' : undefined}>
        <p className={styles.text}>{estimatedIntro(measures.every((measure) => measure.wait.longest_seen))}{corrected ? ` ${corrected}` : ''}</p>
        <ul className={styles.key} aria-label="What is drawn"><li><i aria-hidden="true" />{WORDS.estimated}</li><li><i data-known="" aria-hidden="true" />{WORDS.known}</li></ul>
        <table role="table" className={styles.table} data-choice={onMove || measures.some((measure) => !measure.kept) ? '' : undefined}>
          <thead role="rowgroup">
            <tr role="row">
              <th role="columnheader" scope="col"><span className="sr-only">{WORDS.measure}</span></th>
              <td className={styles.years} aria-hidden="true">{span ? yearMarks(span).map(({ year, at }, index, marks) => <span key={year} style={index === marks.length - 1 ? { right: 0 } : { left: `${at}%` }} data-edge={at < 4 ? '' : undefined}>{year}</span>) : null}</td>
              <th role="columnheader" scope="col">{WORDS.which}</th>
              <th role="columnheader" scope="col">{WORDS.left}</th>
              <th role="columnheader" scope="col" className={styles.choice}><span className="sr-only">{WORDS.choice}</span></th>
            </tr>
          </thead>
          <tbody role="rowgroup">
            {measures.map((measure) => {
              const { line, name, values, estimated: told, last_estimated: last, wait, rows_left_without: left, kept, years } = measure
              return (
                <tr role="row" key={line} data-line={line} data-out={kept ? undefined : ''}>
                  <th role="rowheader" scope="row">{name}</th>
                  <td role="cell" className={styles.years}>{span ? <YearsBar years={years} span={span} /> : null}</td>
                  <td role="cell" className={styles.which}>
                    <span>{told === values ? <>All <b>{count(values)}</b> values</> : <><b>{count(told)}</b> of <b>{count(values)}</b> values{last ? `, to ${formatMonth(last) ?? last}` : ''}</>}</span>
                    <span>{wait.working_days === null ? <MissingValue variant="label" subject={WORDS.which} reason={MISSING_REASON.notKnown} /> : waitText(wait.working_days, periodOf(measure))}</span>
                  </td>
                  <td role="cell" className={styles.left}><span className={styles.narrow}>{WORDS.left}: </span>{left === null ? <MissingValue variant="label" subject={WORDS.left} reason={counting ? COUNTING : WORDS.notCounted} /> : <b>{rows(left)}</b>}</td>
                  <td role="cell" className={styles.choice}>
                    {onMove ? (
                      <SegmentedControl options={['keep', 'leave'] as const} optionDetails={{ keep: { label: WORDS.keep }, leave: { label: WORDS.leaveOut } }} value={kept ? 'keep' : 'leave'} ariaLabel={`${name}, ${WORDS.title.toLowerCase()}`} analyticsId="lab_estimated_days"
                        onChange={(value) => { if (!busy && (value === 'keep') !== kept) onMove([{ do: value === 'keep' ? 'keep_in' : 'leave_out', line }]) }} />
                    ) : kept ? null : WORDS.isOut}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
        {note ? <p className={styles.text}>{note}</p> : null}
      </div>
    </section>
  )
}
