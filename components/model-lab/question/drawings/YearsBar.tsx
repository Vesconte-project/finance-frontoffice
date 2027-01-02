import type { Estimated } from '@/lib/model-lab/question/types'
import styles from './EstimatedDays.module.css'

type Years = Estimated['measures'][number]['years']
/** The first year of the bar and the year after its last. */
export type Span = readonly [from: number, to: number]

export const placeOf = (year: number, [from, to]: Span): number => ((year - from) / (to - from || 1)) * 100

/** The years written over the bars: round ones, and the last. */
export function yearMarks([from, to]: Span): readonly { year: number; at: number }[] {
  const last = to - 1, length = last - from, step = length > 35 ? 20 : length > 15 ? 10 : length > 6 ? 5 : 1, marks: { year: number; at: number }[] = []
  for (let year = Math.ceil(from / step) * step; year < last && placeOf(year, [from, to]) < 86; year += step) marks.push({ year, at: placeOf(year, [from, to]) })
  return [...marks, { year: last, at: 100 }]
}

/** The years on file: light where the day of publication is estimated, solid where it is known. A year with both is cut by how many of each. */
export default function YearsBar({ years, span }: { years: Years; span: Span }) {
  const parts: { known: boolean; from: number; to: number }[] = []
  const add = (known: boolean, from: number, to: number) => {
    const before = parts.at(-1)
    if (to <= from) return
    if (before && before.known === known && Math.abs(before.to - from) < 1e-9) before.to = to
    else parts.push({ known, from, to })
  }
  for (const { year, estimated, known } of [...years].sort((a, b) => a.year - b.year)) {
    const cut = year + (estimated + known ? estimated / (estimated + known) : 0)
    if (estimated + known) { add(false, year, cut); add(true, cut, year + 1) }
  }
  return (
    <span className={styles.bar} aria-hidden="true" data-years-bar="">
      {parts.map((part) => <i key={part.from} data-known={part.known ? '' : undefined} style={{ left: `${placeOf(part.from, span)}%`, width: `calc(${placeOf(part.to, span) - placeOf(part.from, span)}% - ${part.to < span[1] ? 1 : 0}px)` }} />)}
    </span>
  )
}
