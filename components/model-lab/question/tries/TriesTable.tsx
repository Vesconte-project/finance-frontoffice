import Link from 'next/link'
import MissingValue from '@/components/ui/MissingValue'
import { labHref } from '@/lib/model-lab/ia'
import { drawn, inHundred } from '@/lib/model-lab/question/numbers'
import type { Tries } from '@/lib/model-lab/question/types'
import { COUNTING, NOT_RUN, RUN_STATE_WORDS, countedHead, gainText, missWord, triesNote } from '@/lib/model-lab/question/words'
import styles from './tries.module.css'

/** The tries of a question. `current` is the one on the page. */
export type TriesTableProps = Readonly<{ tries: Tries; /** How many tries the luck counts, by the server. */ counts?: number; current: Readonly<{ testId: string; version: number }> | null }>

/** Every try with what it gave, its luck alone and with all of them counted (picture 10). */
export default function TriesTable({ tries, counts, current }: TriesTableProps) {
  const run = tries.rows.filter((r) => r.luck !== null).length
  const unit = tries.rows.find((r) => r.shown)?.shown?.unit ?? null
  const link = unit === 'link'
  // The luck also counts tries of other questions about the same things, and one idea once: only the server knows how many.
  const several = tries.rows.length > 1 || (counts ?? 1) > 1
  const counted = several ? (counts === tries.rows.length ? counts : null) : 1
  return (
    <div className="min-w-0 space-y-3">
      <div className={styles.scroll} data-scroll-x="" data-lenis-prevent-horizontal="" role="region" aria-label="Your tries on this question" tabIndex={0}>
        <table className={styles.table} data-tries-table="">
          <caption className="sr-only">Your tries on this question</caption>
          <thead>
            <tr>
              <th scope="col">Try</th>
              {tries.columns.map((c) => <th key={c} scope="col">{c}</th>)}
              <th scope="col" className={styles.n}>{missWord(unit)}</th>
              <th scope="col" className={styles.n}>Luck, by itself</th>
              {several ? <th scope="col" className={styles.n}>{countedHead(counted)}</th> : null}
            </tr>
          </thead>
          <tbody>
            {tries.rows.map((row) => {
              const here = current !== null && row.test_id === current.testId && row.version === current.version
              return (
                <tr key={row.number} data-current={here ? '' : undefined} className={!here && row.test_id ? styles.row : undefined}>
                  <td>{!here && row.test_id ? <Link prefetch={false} href={labHref.answer(row.test_id, row.version)} aria-label={`Open try ${row.number}`}>{row.number}</Link> : <>{row.number}{here ? <span className="sr-only"> (this one)</span> : null}</>}</td>
                  {tries.columns.map((c, i) => <td key={c}>{row.values[i] ?? ''}</td>)}
                  <td className={styles.n}>{row.shown ? (link ? gainText(row.shown.value, row.shown.unit) : drawn(row.shown.value, row.shown.unit)) : <MissingValue variant="label" reason={row.state === 'not_run' ? NOT_RUN : RUN_STATE_WORDS[row.state]} subject={missWord(unit)} />}</td>
                  <td className={styles.n}>{row.luck ? inHundred(row.luck.alone_in_100) : null}</td>
                  {several ? <td className={styles.n}>{row.luck ? row.luck.counted_in_100 === null ? <MissingValue variant="label" reason={COUNTING} subject="Luck" /> : inHundred(row.luck.counted_in_100) : null}</td> : null}
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      {run > 0 ? <p className="max-w-[80ch] text-body-sm text-content-secondary">{triesNote(unit, counted)}</p> : null}
    </div>
  )
}
