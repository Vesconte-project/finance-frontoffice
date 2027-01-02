import Link from 'next/link'
import LabPath from '@/components/model-lab/LabPath'
import OfferDelete from '@/components/model-lab/OfferDelete'
import { buttonClass } from '@/components/ui/Button'
import { formatFullDay } from '@/lib/format-date'
import { labHref } from '@/lib/model-lab/ia'
import type { OneQuestion } from '@/lib/model-lab/question/types'
import { LAB } from '@/lib/model-lab/question/words'
import RenameQuestion from './RenameQuestion'
import TriesTable from './TriesTable'

/** One question with its tries. */
export type QuestionPageProps = Readonly<{ question: OneQuestion }>

export default function QuestionPage({ question: q }: QuestionPageProps) {
  const last = [...q.tries.rows].reverse().find((r) => r.test_id !== null)
  return (
    <div className="min-w-0 space-y-6" data-question-page="">
      <header className="space-y-2">
        <LabPath steps={[{ label: LAB.runs, href: labHref.runs() }, { label: q.short_name }]} />
        <div className="flex flex-wrap items-start justify-between gap-4">
          <h1 className="min-w-0 max-w-[26ch] flex-1 basis-72 text-[26px] font-medium leading-tight tracking-[-0.01em] text-content-primary sm:max-w-none sm:text-[30px]">{q.title}</h1>
          <div className="flex flex-wrap items-center gap-2">
            {q.can.includes('rename') ? <RenameQuestion id={q.id} title={q.title} /> : null}
            {q.can.includes('delete') ? <OfferDelete kind="thesis" name="question" id={q.id} after={labHref.runs()} runs={q.tries.rows.length} /> : null}
            {last?.test_id ? <Link href={labHref.ask({ from: last.test_id, version: last.version ?? 1 })} className={buttonClass()}>{LAB.testAgain}</Link> : null}
          </div>
        </div>
        <p className="text-body-sm text-content-secondary">
          Asked on {formatFullDay(q.created_at)}.{q.said !== q.title ? ` You wrote: ${q.said}` : ''}{q.shared_at ? ` Shared with your team on ${formatFullDay(q.shared_at)}.` : ''}
        </p>
      </header>
      <section aria-labelledby="tries" className="space-y-4 rounded-md border border-[var(--line)] bg-[var(--surface)] px-5 py-5 sm:px-6">
        <h2 id="tries" className="text-section-title text-content-primary">Your tries</h2>
        <TriesTable tries={q.tries} current={null} />
      </section>
      <p className="text-caption text-content-muted">{LAB.past}</p>
    </div>
  )
}
