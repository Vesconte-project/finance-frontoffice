import Link from 'next/link'
import BeingBuilt, { BeingBuiltCell } from '@/components/ui/BeingBuilt'
import MissingValue from '@/components/ui/MissingValue'
import { NOT_SERVED, type RunIndexItem } from '@/lib/model-lab/run-index'
import { boardElement } from '@/lib/model-lab/board-elements'
import { labHref } from '@/lib/model-lab/ia'
import { pointsText, signTone } from '@/lib/model-lab/results-view'
import { reasonText, reasonWord } from '@/lib/model-lab/results'
import { formatDay } from '@/lib/format-date'
import { cn } from '@/lib/utils'
import { KeptRing, toneClass } from './marks'

/** At most this many of the thesis's runs in the rail; the link opens the rest. */
export const RAIL_MAX = 6

/**
 * The thesis's runs of this job, newest first (round-3 RunReport, left rail): the date, single
 * or a set, the points ahead of the benchmark the run index serves (BE-38) and the kept mark.
 * One read of the run index filtered to the thesis, never one read per run. Points the index
 * does not serve yet are "Being built" in place; a null with a reason is the missing mark.
 */
export default function RunRail({ items, currentId, jobName, thesisId, basePath }: {
  /** The thesis's runs of this job; null when the run index is not served. */
  items: readonly RunIndexItem[] | null
  currentId: string
  jobName: string | null
  thesisId: string
  /** Where a row goes: a run's page by default. */
  basePath?: (testId: string) => string
}) {
  const href = basePath ?? labHref.run
  const label = `Runs${jobName ? ` · ${jobName}` : ''}`
  if (items === null) {
    return (
      <nav aria-label="Runs of this thesis" className="min-w-0" {...boardElement('run.rail')}>
        <BeingBuilt size="rail" height={300} label={label} headingLevel="h2">This thesis’s runs of this job, each with its points ahead.</BeingBuilt>
      </nav>
    )
  }
  const shown = items.slice(0, RAIL_MAX)
  return (
    <nav aria-label="Runs of this thesis" className="min-w-0" data-run-rail="" {...boardElement('run.rail')}>
      <h2 className="px-2.5 pb-2 text-caption text-content-muted">{label}</h2>
      <ol className="flex flex-col gap-0.5">
        {shown.map((item) => {
          const current = item.testId === currentId
          const day = formatDay(item.at) ?? item.at.slice(0, 10)
          const points = item.numbers.excessPoints
          return (
            <li key={item.testId}>
              <Link
                href={href(item.testId)}
                aria-current={current ? 'page' : undefined}
                className={cn('flex items-start gap-2.5 rounded-md border px-2.5 py-2.5 hover:bg-[var(--surface)]', current ? 'border-[var(--line)] bg-[var(--surface)]' : 'border-transparent')}
                data-rail-run={item.testId}
              >
                <span aria-hidden="true" className={cn('mt-px inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full border', current ? 'border-[var(--line-strong)]' : 'border-[var(--line)]')}>
                  {current ? <span className="h-2 w-2 rounded-full bg-[var(--text)]" /> : null}
                </span>
                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className="flex items-baseline justify-between gap-1.5">
                    <span className={cn('text-body-sm text-content-primary', current && 'font-medium')}>{day}</span>
                    {points === null && item.numbers.unavailable.excessPoints === NOT_SERVED ? (
                      <BeingBuiltCell subject="Points ahead" width={84} height={18} className="shrink-0" />
                    ) : points === null ? (
                      <MissingValue variant="mark" reason={reasonWord(item.numbers.unavailable.excessPoints)} detail={reasonText(item.numbers.unavailable.excessPoints)} subject="Points ahead" />
                    ) : (
                      <span className={cn('font-mono text-[12px] tabular-nums', toneClass(signTone(points)))} data-rail-points="">{pointsText(points)}</span>
                    )}
                  </span>
                  <span className="flex items-center justify-between gap-1.5 text-caption text-content-secondary">
                    <span>{item.variants > 1 ? `Set of ${item.variants}` : 'Single'}</span>
                    {item.kept ? <span className="inline-flex items-center gap-1"><KeptRing size={8} />Kept</span> : null}
                  </span>
                </span>
              </Link>
            </li>
          )
        })}
      </ol>
      <Link href={labHref.thesis(thesisId, 'runs')} className="block px-2.5 pt-3 text-label-sm text-content-primary underline-offset-2 hover:underline" data-rail-all="">
        This thesis’s runs
      </Link>
    </nav>
  )
}
