import { recountedNote } from '@/lib/instruments/recounted'
import type { InstrumentDate } from '@/lib/instruments/view'
import styles from './Recounted.module.css'

/**
 * Where figures begin to be counted in another way, the same on every chart: a dashed line across the plot that the drawing
 * stops at, and one sentence under it. `lib/instruments/recounted.ts` has the words.
 */

/** `at` is where each stands across the plot. */
export function RecountMarks({ at, top, bottom }: { at: readonly number[]; top: number; bottom: number }) {
  return [...new Set(at)].map((x) => <line key={x} x1={x} x2={x} y1={top} y2={bottom} className={styles.mark} data-apart="" />)
}

/** Since when, for each line that has it. `of` names the line where the chart has others. */
export function RecountNotes({ lines }: { lines: readonly { key: string; of?: string; from: readonly InstrumentDate[] }[] }) {
  const said = lines.filter(({ from }) => from.length)
  if (!said.length) return null
  return (
    <ul className={styles.notes} aria-label="Way of counting">
      {said.map(({ key, of, from }) => <li key={key}><i className={styles.key} aria-hidden="true" /><span>{recountedNote(from, of)}</span></li>)}
    </ul>
  )
}
