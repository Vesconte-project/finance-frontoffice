import Link from 'next/link'
import { CalendarClock, FlaskConical, PencilLine, type LucideIcon } from 'lucide-react'
import MissingValue from '@/components/ui/MissingValue'
import type { ThesisStatus, ThesisSummary } from '@/lib/model-lab/contract'
import { formatDay } from '@/lib/format-date'
import { MISSING_REASON } from '@/lib/missing-value'
import { cn } from '@/lib/utils'
import Sparkline from './Sparkline'
import { percent } from '@/lib/model-lab/runs-view'

export const STATUS: Readonly<Record<ThesisStatus, { label: string; plural: string; Icon: LucideIcon }>> = {
  // The platform serves draft and tested only.
  watching: { label: 'Scheduled', plural: 'Scheduled', Icon: CalendarClock },
  tested: { label: 'Tested', plural: 'Tested', Icon: FlaskConical },
  draft: { label: 'Draft', plural: 'Drafts', Icon: PencilLine },
}
const STOCKS_SHOWN = 6

const tested = (t: ThesisSummary) => t.status !== 'draft'

/** A served percent (the thesis line's unit, `theses.ts`) in the gain or loss ink, with its sign. */
function Return({ value }: { value: number }) {
  return <span className={cn('font-mono tabular-nums', value > 0 ? 'text-[var(--up-ink,var(--up))]' : value < 0 ? 'text-[var(--down)]' : 'text-content-primary')}>{percent(value)}</span>
}

/** One thesis: what it says and on which stocks, its path and its return after costs. Checks are not built: no count. */
export function ThesisRow({ thesis: t, href, example = false, className }: { thesis: ThesisSummary; href?: string; example?: boolean; className?: string }) {
  const status = STATUS[t.status]
  const day = formatDay(t.testedAt)
  const shown = t.assets.slice(0, STOCKS_SHOWN)
  const more = t.assets.length - shown.length
  const body = (
    <>
      <div className="min-w-0 space-y-1.5">
        <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-caption text-content-muted">
          <span className="inline-flex items-center gap-1.5 text-content-secondary">
            <status.Icon aria-hidden="true" strokeWidth={1.75} className="h-3.5 w-3.5" />
            {status.label}
          </span>
          {tested(t) && !example ? (
            <>
              {t.status === 'tested' ? null : <span>· tested</span>}
              {day ? (
                <time dateTime={t.testedAt ?? undefined} className="font-mono tabular-nums">{day}</time>
              ) : (
                <MissingValue variant="label" reason={MISSING_REASON.notKnown} subject="Tested" />
              )}
            </>
          ) : null}
        </p>
        <p className="line-clamp-2 text-[15px] leading-snug text-content-primary" title={t.statement}>{t.statement}</p>
        {t.assets.length ? (
          <p className="flex flex-wrap gap-1" aria-label={`Stocks: ${t.assets.join(', ')}`}>
            {shown.map((a) => <span key={a} aria-hidden="true" className="rounded-[3px] border border-[var(--line)] px-1.5 py-px font-mono text-xs text-content-secondary">{a}</span>)}
            {more > 0 ? <span aria-hidden="true" className="px-1 py-px font-mono text-xs text-content-muted">+{more}</span> : null}
          </p>
        ) : null}
      </div>
      {tested(t) ? (
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 md:contents">
          <div className="min-w-0 md:justify-self-center">
            {t.sparkline ? (
              <Sparkline thesis={t.sparkline.thesis} benchmark={t.sparkline.benchmark} width={128} height={34} label="Path after costs against the benchmark" className="max-w-full" />
            ) : (
              <MissingValue variant="label" reason={MISSING_REASON.notCalculated} subject="Path" />
            )}
          </div>
          <div className="text-right md:justify-self-end">
            {t.returnAfterCosts !== null ? (
              <>
                <span className="sr-only">After costs </span>
                <span className="block text-[15px] leading-tight" data-return=""><Return value={t.returnAfterCosts} /></span>
                <span className="block text-caption text-content-muted">
                  vs{' '}
                  {t.benchmarkReturn !== null ? <span className="font-mono tabular-nums">{percent(t.benchmarkReturn)}</span> : <MissingValue variant="label" reason={MISSING_REASON.notCalculated} subject="Benchmark" />}
                </span>
              </>
            ) : (
              <MissingValue variant="label" reason={MISSING_REASON.notCalculated} subject="Return after costs" />
            )}
          </div>
        </div>
      ) : (
        <div className="md:col-span-2 md:justify-self-start">
          <MissingValue variant="label" reason={MISSING_REASON.notTested} subject="Returns" />
        </div>
      )}
    </>
  )
  const frame = cn(
    'grid gap-x-5 gap-y-3 rounded-md border bg-[var(--surface)] px-4 py-3.5 md:grid-cols-[minmax(0,1fr)_8rem_6.5rem] md:items-center',
    example ? 'border-dashed border-[var(--line-strong)]' : 'border-[var(--line)]',
    className
  )
  if (!href) return <div className={frame}>{body}</div>
  return (
    <Link href={href} className={cn(frame, 'hover:border-[var(--line-strong)] focus-visible:outline-2 focus-visible:outline-[var(--accent)]')}>
      {body}
    </Link>
  )
}

/** The column heads over the rows on wide screens, with the path's key. */
export function RowHeads() {
  return (
    <div aria-hidden="true" className="hidden gap-x-5 px-4 text-caption text-content-muted md:grid md:grid-cols-[minmax(0,1fr)_8rem_6.5rem]">
      <span>Thesis</span>
      <span className="justify-self-center">Path vs benchmark</span>
      <span className="justify-self-end">After costs</span>
    </div>
  )
}

/** The path's key, once above the rows. */
export function PathKey({ className }: { className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-3 text-caption text-content-muted', className)}>
      <span className="inline-flex items-center gap-1.5">
        <svg width="18" height="6" aria-hidden="true"><line x1="0" x2="18" y1="3" y2="3" stroke="var(--text)" strokeWidth="2" /></svg>
        Thesis
      </span>
      <span className="inline-flex items-center gap-1.5">
        <svg width="18" height="6" aria-hidden="true"><line x1="0" x2="18" y1="3" y2="3" stroke="var(--line-strong)" strokeWidth="1.5" strokeDasharray="3 2" /></svg>
        Benchmark
      </span>
    </span>
  )
}
