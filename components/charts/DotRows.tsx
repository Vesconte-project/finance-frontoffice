'use client'

import type { CSSProperties } from 'react'
import Link from 'next/link'
import { ChartLegend, Reading, useCells } from '@/components/charts/chartKit'
import ChartTable from '@/components/charts/ChartTable'
import ShowAll from '@/components/instruments/ShowAll'
import MissingValue from '@/components/ui/MissingValue'
import type { DotLook, DotRow } from '@/lib/instruments/charts-rows'
import { domainOf, niceTicks } from '@/lib/instruments/charts-time-geometry'
import { formatAxisValue, formatInstrumentValue, formatSignedInstrumentValue } from '@/lib/instruments/format'
import { afterGap, lateRows } from '@/lib/instruments/rows'
import type { InstrumentUnit } from '@/lib/instruments/view'
import styles from './DotRows.module.css'

/**
 * Several values of one measure on one row, and rows that share one scale: expected against
 * published, today against five years ago, each past episode as a dot. The place of a dot is
 * its value, so rows are compared by eye down the page.
 *
 * No shared chart did this: `RankedBars` has one value a row, `HoldingRanges` always three
 * with their dates, `ScatterPath` two measures.
 *
 * Reading: hover, tap, or the arrow keys with one tab stop. `readBy="row"` reads all the
 * marks of a row together (a release); `mark` reads one dot (an episode).
 * A phone opens on five rows, or on all of a `dense` list, whose shape is what is read.
 * Narrow (under 36rem): the name and the end stand above the track, which takes the width.
 *
 * Usage: `<DotRows ariaLabel="Expected and published" unit={{ kind: 'percent' }} rows={rows}
 *   legend={[{ look: 'ring', label: 'Expected' }, { look: 'measureDot', label: 'First published' }]} />`
 */
export default function DotRows({ rows, unit, ariaLabel, legend, signed = false, zero = false, reference, readBy = 'row', joined = false, dense = false, rowName = 'Name', endName, domain, bothEnds = false }: {
  rows: readonly DotRow[]
  unit: InstrumentUnit
  ariaLabel: string
  legend: readonly { look: DotLook | 'band'; label: string }[]
  /** Values are changes, written with their sign. */
  signed?: boolean
  /** The scale holds zero, and draws it. */
  zero?: boolean
  reference?: { value: number; label: string }
  readBy?: 'row' | 'mark'
  /** A line between a row's first and last mark: the distance is the point. */
  joined?: boolean
  /** Low rows, for a long list. */
  dense?: boolean
  /** Heads of the table's first and last column. */
  rowName?: string
  endName?: string
  /** Fixes the scale, for rows that change under the reader. */
  domain?: readonly [number, number]
  /** On a phone the list opens on its first and its last rows: for one that runs from one side to the other. */
  bothEnds?: boolean
}) {
  const values = rows.flatMap((row) => [...row.marks.map((mark) => mark.value), ...(row.span ? [row.span.low, row.span.high] : [])])
  const [low, high] = domain ?? domainOf([...values, ...(zero ? [0] : []), ...(reference ? [reference.value] : [])], 0.06)
  const ticks = niceTicks(low, high, 5)
  const at = (value: number) => ((value - low) / (high - low || 1)) * 100
  const written = (value: number) => (signed ? formatSignedInstrumentValue(value, unit) : formatInstrumentValue(value, unit))
  const byMark = readBy === 'mark'
  const drawn = rows.map((row) => ({ ...row, marks: byMark ? [...row.marks].sort((a, b) => a.value - b.value) : row.marks }))
  const exists = (r: number, c: number) => (byMark ? Boolean(drawn[r]?.marks[c]) : c === 0 && Boolean(drawn[r]?.marks.length))
  const first = Math.max(0, drawn.findIndex((row) => row.marks.length > 0))
  const { ref, place, stop, handlers, home } = useCells({ rows: rows.length, columns: byMark ? Math.max(1, ...drawn.map((row) => row.marks.length)) : 1, exists, rest: { r: first, c: 0 } })
  const late = dense ? [] : lateRows(rows.length, { bothEnds })
  const read = place ? drawn[place.r] : null
  const own = read && byMark ? read.marks[place!.c] : null
  const ends = rows.some((row) => row.end)
  // The stop can point past a list that has since become shorter.
  const tab = exists(stop.r, stop.c) ? stop : { r: first, c: 0 }

  return (
    <div className={styles.root} data-spread-path="" data-dot-rows={dense ? 'dense' : ''} data-ends={ends ? 'true' : undefined}>
      <ChartLegend label="Marks" items={[
        ...legend.map((item) => ({ key: item.label, label: item.label, look: item.look === 'ring' ? 'inkRing' as const : item.look })),
        ...(reference ? [{ key: 'reference', label: reference.label, look: 'reference' as const }] : []),
      ]} />
      <div ref={ref} className={styles.frame} data-spread-path="" role="group" aria-label={ariaLabel} data-swipe-ignore="" data-nearest={byMark ? '' : undefined} {...handlers}>
        <ShowAll late={late} onFewer={home}>
          <ol className={styles.list} data-spreads="" style={{ '--rows': rows.length } as CSSProperties}>
            {drawn.map((row, r) => (
              <li key={row.key} className={styles.item} data-late={late[r]} data-after-gap={bothEnds && afterGap(late, r) ? '' : undefined}>
                {row.group && row.group !== drawn[r - 1]?.group ? <p className={styles.group}>{row.group}</p>
                  : bothEnds && row.group && afterGap(late, r) ? <p className={styles.group} data-short-only="">{row.group}</p> : null}
                <div className={styles.row}>
                  <span className={styles.name}>
                    {row.href ? <Link prefetch={false} href={row.href} className={styles.link}>{row.label}</Link> : <span>{row.label}</span>}
                    {row.basis ? <small>{row.basis}</small> : null}
                  </span>
                  <span
                    className={styles.track}
                    {...(!byMark && row.marks.length ? {
                      'data-r': r, 'data-c': 0, role: 'img', tabIndex: tab.r === r ? 0 : -1,
                      'aria-label': `${row.label}: ${row.marks.map((mark) => `${mark.label} ${written(mark.value)}`).join(', ')}`,
                    } : null)}
                    data-read={place?.r === r && !byMark ? 'true' : undefined}
                  >
                    {ticks.map((tick) => <i key={tick} className={styles.grid} data-zero={tick === 0 ? 'true' : undefined} style={{ left: `${at(tick)}%` }} />)}
                    {reference ? <i className={styles.reference} style={{ left: `${at(reference.value)}%` }} /> : null}
                    {row.marks.length === 0 ? <span className={styles.missing}><MissingValue variant="label" reason={row.missing ?? 'Not known'} /></span> : null}
                    {row.span ? <i className={styles.span} style={{ left: `${at(row.span.low)}%`, width: `${at(row.span.high) - at(row.span.low)}%` }} /> : null}
                    {joined && row.marks.length > 1 ? (
                      <i className={styles.join} style={{ left: `${at(Math.min(...row.marks.map((mark) => mark.value)))}%`, width: `${at(Math.max(...row.marks.map((mark) => mark.value))) - at(Math.min(...row.marks.map((mark) => mark.value)))}%` }} />
                    ) : null}
                    {row.marks.map((mark, c) => (
                      <span
                        key={mark.key}
                        className={styles.mark}
                        data-look={mark.look}
                        data-lit={byMark && place?.r === r && place.c === c ? 'true' : undefined}
                        style={{ '--at': `${at(mark.value)}%` } as CSSProperties}
                        {...(byMark ? { 'data-r': r, 'data-c': c, role: 'img', tabIndex: tab.r === r && tab.c === c ? 0 : -1, 'aria-label': `${row.label}, ${mark.label}: ${written(mark.value)}${mark.note ? `, ${mark.note}` : ''}` } : null)}
                      />
                    ))}
                  </span>
                  {ends ? <span className={styles.end}>{row.end}</span> : null}
                </div>
              </li>
            ))}
          </ol>
          <div className={styles.row} aria-hidden="true">
            <span className={styles.name} />
            <span className={styles.axis}>{ticks.map((tick, order) => <span key={tick} data-second={ticks.length > 4 && order % 2 !== Math.max(0, ticks.indexOf(0)) % 2 ? 'true' : undefined} style={{ left: `${at(tick)}%` }}>{formatAxisValue(tick, unit)}</span>)}</span>
            {ends ? <span className={styles.end} /> : null}
          </div>
        </ShowAll>
        {place && read ? (
          <Reading
            at={{ x: own ? place.x : place.x, y: place.y }}
            bounds={place.bounds}
            title={read.group ? `${read.group}, ${read.label}` : read.label}
            rows={own
              ? [{ key: own.key, label: own.label, value: written(own.value) }]
              : [
                ...read.marks.map((mark) => ({ key: mark.key, label: mark.label, look: mark.look === 'ring' ? 'inkRing' as const : mark.look, value: written(mark.value), note: mark.note })),
                ...(read.span ? [{ key: 'span', label: read.span.label, look: 'band' as const, value: `${written(read.span.low)} to ${written(read.span.high)}` }] : []),
              ]}
            note={own?.note}
          />
        ) : null}
      </div>
      <ChartTable
        caption={ariaLabel}
        head={byMark ? [rowName, 'Case', 'Value'] : [rowName, ...legend.map((item) => item.label), ...(ends ? [endName ?? 'Difference'] : [])]}
        rows={() => (byMark
          ? drawn.flatMap((row) => row.marks.map((mark) => ({ key: `${row.key}-${mark.key}`, cells: [row.group ? `${row.group}, ${row.label}` : row.label, mark.note ?? mark.label, written(mark.value)] })))
          : drawn.map((row) => ({
            key: row.key,
            cells: [
              row.label,
              ...legend.map((item) => {
                if (item.look === 'band' && row.span) return `${written(row.span.low)} to ${written(row.span.high)}`
                const mark = row.marks.find((candidate) => candidate.look === item.look)
                return mark ? written(mark.value) : <MissingValue key={item.label} variant="label" reason={row.missing ?? 'Not known'} />
              }),
              ...(ends ? [row.end ?? ''] : []),
            ],
          })))}
      />
    </div>
  )
}
