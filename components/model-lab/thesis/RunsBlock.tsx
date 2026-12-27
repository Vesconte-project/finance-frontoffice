import Link from 'next/link'
import { ArrowRight, Check, Hourglass, Loader, Minus, X, type LucideIcon } from 'lucide-react'
import type { TestStatus, TestSummary, Unit } from '@/lib/model-lab/contract'
import MissingValue from '@/components/ui/MissingValue'
import { MISSING_REASON } from '@/lib/missing-value'
import StatePrompt from '@/components/ui/StatePrompt'
import { buttonClass } from '@/components/ui/Button'
import { formatDay } from '@/lib/format-date'
import { cn } from '@/lib/utils'
import { RUN, labHref } from '@/lib/model-lab/ia'
import { failedWhy } from '@/lib/model-lab/test-periods'
import { PhoneMoreList } from '../PhoneFold'
import { PHONE_OPEN_RUNS, phoneFoldAttr, phoneFoldCount } from '@/lib/model-lab/phone-fold'

const KIND: Readonly<Record<TestSummary['kind'], string>> = { single: `Single ${RUN.one}`, set: 'Set', reuse: 'New rules, same model' }

/*
 * A run's status as an ink shape, in the same language as the alerts' tone marks:
 * a quiet ring for a completed run, solid ink for one that failed, dashed for one
 * whose results are gone. None of it is green or red: a status is not a gain or a loss.
 */
const STATUS: Readonly<Record<TestStatus, { word: string; Icon: LucideIcon; look: string }>> = {
  completed: { word: 'Completed', Icon: Check, look: 'border-[var(--line-strong)] text-content-secondary' },
  running: { word: 'Running', Icon: Loader, look: 'border-[var(--text)] text-content-primary' },
  failed: { word: 'Failed', Icon: X, look: 'border-[var(--text)] bg-[var(--text)] text-[var(--surface)]' },
  cancelled: { word: 'Cancelled', Icon: Minus, look: 'border-[var(--text-muted)] text-content-muted' },
  expired: { word: 'Expired', Icon: Hourglass, look: 'border-dashed border-[var(--text-muted)] text-content-muted' },
}
const ORDER: readonly TestStatus[] = ['completed', 'running', 'failed', 'cancelled', 'expired']

function StatusMark({ status, size = 'md' }: { status: TestStatus; size?: 'sm' | 'md' }) {
  const { word, Icon, look } = STATUS[status]
  return (
    <span role="img" aria-label={word} className={cn('inline-flex shrink-0 items-center justify-center rounded-full border-[1.5px]', size === 'sm' ? 'h-4 w-4' : 'h-[22px] w-[22px]', look)}>
      <Icon aria-hidden="true" strokeWidth={2.5} className={size === 'sm' ? 'h-2.5 w-2.5' : 'h-3 w-3'} />
    </span>
  )
}

function amount(value: number, unit: Unit): string {
  const text = value.toFixed(1)
  return `${text} ${text === '1.0' ? unit.one : unit.many}`
}

/** The thesis's runs, newest first; every finished one opens its run page. */
export default function RunsBlock({ thesisId, tests, unit }: { thesisId: string; tests: readonly TestSummary[]; unit: Unit }) {
  if (tests.length === 0) {
    return (
      <StatePrompt
        id="lab.thesis.tests-empty"
        actions={(copy) => <Link href={labHref.newRun(thesisId)} className={buttonClass({ variant: 'secondary' })}>{copy.primary}</Link>}
      />
    )
  }
  const maxVariants = Math.max(...tests.map((t) => t.variants), 1)
  const maxCost = Math.max(...tests.map((t) => t.cost ?? 0), 0.0001)
  // Bars compare runs; with one run there is nothing to compare, so the figures stand alone.
  const bars = tests.length > 1
  const counts = ORDER.map((status) => ({ status, count: tests.filter((t) => t.status === status).length })).filter((c) => c.count > 0)
  return (
    <section id="runs" aria-labelledby="runs-heading" className="scroll-mt-24 rounded-md border border-[var(--line)] bg-[var(--surface)]">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-b border-[var(--line)] px-5 py-3">
        <h2 id="runs-heading" className="text-card-title text-content-primary">{RUN.titleMany}</h2>
        <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-caption text-content-muted" data-status-legend="">
          <span><span className="font-mono tabular-nums text-content-primary">{tests.length}</span> {tests.length === 1 ? RUN.one : RUN.many}</span>
          {counts.map(({ status, count }) => (
            <span key={status} className="inline-flex items-center gap-1.5">
              <span aria-hidden="true"><StatusMark status={status} size="sm" /></span>
              <span className="font-mono tabular-nums text-content-primary">{count}</span> {STATUS[status].word}
            </span>
          ))}
        </p>
      </div>
      <div aria-hidden="true" className="hidden grid-cols-[1.5rem_minmax(0,1fr)_5rem_minmax(0,9rem)_minmax(0,9rem)_9rem] gap-x-4 border-b border-[var(--line-soft,var(--line))] px-5 py-2 text-caption text-content-muted md:grid">
        <span />
        <span>{RUN.title}</span>
        <span>Date</span>
        <span>Variants</span>
        <span>Cost</span>
        <span />
      </div>
      <PhoneMoreList folded={phoneFoldCount(tests.length, PHONE_OPEN_RUNS)} buttonClassName="mx-auto mb-3 w-[calc(100%-2.5rem)]">
      <ol className="divide-y divide-[var(--line-soft,var(--line))]">
        {tests.map((t, index) => {
          const day = formatDay(t.at)
          // Every finished run opens, single ones included (finance-backend PR #129).
          const open = t.status === 'completed' || t.status === 'expired'
          const failed = t.status === 'failed' ? failedWhy({ code: t.failureCode }) : null
          const name = t.kind === 'set' ? `Set of ${t.variants} variants` : KIND[t.kind]
          return (
            <li key={t.id} {...phoneFoldAttr(index >= PHONE_OPEN_RUNS)} className="grid grid-cols-[1.5rem_minmax(0,1fr)] items-center gap-x-4 gap-y-1.5 px-5 py-3 md:grid-cols-[1.5rem_minmax(0,1fr)_5rem_minmax(0,9rem)_minmax(0,9rem)_9rem]">
              <StatusMark status={t.status} />
              <div className="min-w-0">
                <p className="text-body-sm font-medium text-content-primary">{name}</p>
                <p className="text-caption text-content-muted">{STATUS[t.status].word}<span className="md:hidden">{day ? ` · ${day}` : ''}</span></p>
                {failed ? <p className="text-caption text-content-secondary" data-failed-why="">{failed}</p> : null}
              </div>
              <span className="hidden font-mono text-caption text-content-primary md:block">{day ? <time dateTime={t.at}>{day}</time> : <MissingValue reason="Not known" subject="Date" />}</span>
              <span className="col-start-2 flex items-center gap-2 md:col-start-auto" aria-label={`${t.variants} ${t.variants === 1 ? 'variant' : 'variants'}`}>
                {bars ? (
                  <span aria-hidden="true" className="block h-1.5 max-w-[5rem] flex-1 rounded-[1px] bg-[var(--surface-soft)]">
                    <i className="block h-full rounded-[1px] bg-[var(--text-muted)]" style={{ width: `${(t.variants / maxVariants) * 100}%` }} />
                  </span>
                ) : null}
                <span aria-hidden="true" className="w-6 font-mono text-caption tabular-nums text-content-primary">{t.variants}</span>
                <span aria-hidden="true" className="text-caption text-content-muted md:hidden">{t.variants === 1 ? 'variant' : 'variants'}</span>
              </span>
              <span className="col-start-2 flex items-center gap-2 md:col-start-auto">
                {t.cost === null ? (
                  <MissingValue reason={MISSING_REASON.notRecorded} subject="Cost" variant="label" />
                ) : (
                  <>
                    {bars ? (
                      <span aria-hidden="true" className="block h-1.5 max-w-[5rem] flex-1 rounded-[1px] bg-[var(--surface-soft)]">
                        <i className="block h-full rounded-[1px] bg-[var(--text-muted)]" style={{ width: `${(t.cost / maxCost) * 100}%` }} />
                      </span>
                    ) : null}
                    <span className="font-mono text-caption tabular-nums text-content-primary"><span className="sr-only">Cost </span>{amount(t.cost, unit)}</span>
                  </>
                )}
              </span>
              <span className="col-start-2 md:col-start-auto md:text-right">
                {open ? (
                  <span className="inline-flex flex-wrap items-center gap-x-3 md:justify-end">
                    <Link href={labHref.run(t.id)} className="inline-flex min-h-6 items-center gap-1 text-label-sm text-[var(--color-accent)] underline underline-offset-2" aria-label={`Open ${name.toLowerCase()}`}>
                      Open
                      <ArrowRight aria-hidden="true" className="h-3.5 w-3.5" />
                    </Link>
                    {/* Compare picks the other run next; a set first asks for its variant. */}
                    {t.status === 'completed' && tests.length > 1 ? (
                      <Link href={labHref.compare({ testId: t.id })} className="inline-flex min-h-6 items-center text-label-sm text-content-secondary underline underline-offset-2" aria-label={`Compare ${name.toLowerCase()}`}>
                        Compare
                      </Link>
                    ) : null}
                  </span>
                ) : null}
              </span>
            </li>
          )
        })}
      </ol>
      </PhoneMoreList>
    </section>
  )
}
