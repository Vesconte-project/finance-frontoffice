import { otherRateNote } from '@/lib/instruments/rate-sources'
import { recountedNote } from '@/lib/instruments/recounted'
import type { InstrumentDate } from '@/lib/instruments/view'
import styles from './Recounted.module.css'

/**
 * Where figures begin to be counted in another way, the same on every chart: a dashed line across the plot that the drawing
 * stops at, and one sentence under it. `lib/instruments/recounted.ts` has the words. An exchange rate that comes from another source
 * since a day (`rate-sources.ts`) has the same mark and its own sentence, and the drawing goes on over it.
 */

/** `at` is where each stands across the plot. */
export function RecountMarks({ at, top, bottom }: { at: readonly number[]; top: number; bottom: number }) {
  return [...new Set(at)].map((x) => <line key={x} x1={x} x2={x} y1={top} y2={bottom} className={styles.mark} data-apart="" />)
}

/** Since when, for each line that has it. `of` names the line where the chart has others. `rates`: the days since which the exchange rate comes from another source. */
export function RecountNotes({ lines, rates = [] }: { lines: readonly { key: string; of?: string; from: readonly InstrumentDate[] }[]; rates?: readonly InstrumentDate[] }) {
  const said = lines.filter(({ from }) => from.length)
  if (!said.length && !rates.length) return null
  return (
    <ul className={styles.notes} aria-label={said.length ? 'Way of counting' : 'Exchange rate'}>
      {said.map(({ key, of, from }) => <li key={key}><i className={styles.key} aria-hidden="true" /><span>{recountedNote(from, of)}</span></li>)}
      {rates.length ? <li><i className={styles.key} aria-hidden="true" /><span>{otherRateNote(rates)}</span></li> : null}
    </ul>
  )
}
