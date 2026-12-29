import Link from 'next/link'
import { formatMoment } from '@/lib/format-date'
import { labHref } from '@/lib/model-lab/ia'
import type { QuestionRow } from '@/lib/model-lab/question/types'
import { LAB, RUN_STATE_WORDS, rowsText } from '@/lib/model-lab/question/words'

/** Where a row opens: a run on its way by its run, an ended one by its test. An old row has no run left, and opens by its test. */
export const rowHref = (row: QuestionRow): string => labHref.run((row.state === 'queued' || row.state === 'running' || row.state === 'failed' || row.state === 'cancelled' ? row.run_id : null) ?? row.test_id)

/** One run in a list: the question, its kind, what was counted, when. Never its result. */
export default function QuestionRowLine({ row, now }: { row: QuestionRow; now?: Date }) {
  const facts = [
    row.type_says,
    row.counted ? `${rowsText(row.counted.rows, row.counted.row_is)}${row.counted.judged ? ' judged' : ''}` : null,
    row.tries > 1 ? `${row.tries} tries` : null,
    row.state === 'finished' ? null : RUN_STATE_WORDS[row.state],
    row.kept ? 'Kept' : null,
    row.shared_by ? `Shared by ${row.shared_by}` : row.shared ? 'Shared' : null,
  ].filter((f) => f !== null)
  const again = row.opens === 'question' && (row.state === 'finished' || row.state === 'stopped')
  return (
    <li className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1 border-b border-[var(--line-soft)] py-3 last:border-b-0" data-question-row={row.state}>
      <div className="min-w-0 flex-1 basis-64">
        <Link prefetch={false} href={rowHref(row)} className="inline-flex min-h-6 items-center text-[15px] font-medium text-content-primary hover:underline [@media(pointer:coarse)]:min-h-11">{row.title}</Link>
        <p className="text-body-sm text-content-secondary">{facts.join(' · ')}</p>
      </div>
      <div className="flex items-center gap-5 text-body-sm text-content-muted">
        <time dateTime={row.at}>{formatMoment(row.at, now)}</time>
        {again ? <Link prefetch={false} href={labHref.ask({ from: row.test_id })} aria-label={`${LAB.testAgain}: ${row.title}`} className="inline-flex min-h-6 items-center text-content-primary underline decoration-[var(--line-strong)] underline-offset-[3px] [@media(pointer:coarse)]:min-h-11">{LAB.testAgain}</Link> : null}
      </div>
    </li>
  )
}
