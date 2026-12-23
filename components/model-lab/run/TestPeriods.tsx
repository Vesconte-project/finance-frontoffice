import MissingValue from '@/components/ui/MissingValue'
import type { FailedVariant, TestPeriods } from '@/lib/model-lab/contract'
import type { PeriodsView } from '@/lib/model-lab/results-view'
import { countText, leftOutLines, periodCountText, variantFailedWhy, type FailedWhy } from '@/lib/model-lab/test-periods'
import { cn } from '@/lib/utils'

/*
 * How many of a run's test periods were scored (finance-backend `test_periods`, ENG-1570): the count
 * in the row's value place, and under it how many were left out and for which reason. A count, never
 * a mark: whether the rest is enough is the reader's to say.
 */

/** "117 of 120", or the dashed mark with why it is not known. `subject`: the name beside it, when it is not the run's own periods. */
export function PeriodCount({ view, subject = 'Test periods' }: { view: PeriodsView; subject?: string }) {
  if (view.kind === 'missing') return <MissingValue variant="label" tip reason={view.why.word} detail={view.why.detail} subject={subject} />
  return <span className="whitespace-nowrap font-mono tabular-nums" data-test-periods="">{periodCountText(view.periods)}</span>
}

/** "3 left out", then the periods of each reason; nothing when every period was scored. */
export function PeriodsLeftOut({ periods, className }: { periods: TestPeriods; className?: string }) {
  if (!periods.leftOut) return null
  return (
    <div className={cn('space-y-1.5 text-caption text-content-secondary', className)} data-periods-left-out={periods.leftOut}>
      <p>{`${countText(periods.leftOut)} left out`}</p>
      <ul className="space-y-1">
        {leftOutLines(periods).map((line) => (
          <li key={line.text} className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-4" data-left-out-reason="">
            <span>{line.text}</span>
            <span className="font-mono tabular-nums text-content-primary">{countText(line.count)}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

/** Why a training scored no test period at all, or the dashed mark when no reason was served. */
export function WhyFailed({ why, subject }: { why: FailedWhy; subject: string }) {
  if (why.missing) return <MissingValue variant="label" tip reason={why.missing.word} detail={why.missing.detail} subject={subject} />
  return why.text
}

/** A set's variants without a result, each with why its training stopped; one that stopped elsewhere has its name alone. */
export function FailedVariants({ variants }: { variants: readonly FailedVariant[] }) {
  return (
    <div className="space-y-1.5 text-caption text-content-secondary" data-failed-variants={variants.length}>
      <p>{`${variants.length} failed`}</p>
      <ul className="space-y-1">
        {variants.map((f) => {
          const why = variantFailedWhy(f)
          return (
            <li key={f.variantId} className="grid grid-cols-[2.5rem_minmax(0,1fr)] items-baseline gap-x-2" data-failed-variant={f.variantId}>
              <span className="font-mono text-content-primary">{f.variantId}</span>
              {why ? <span><WhyFailed why={why} subject={`${f.variantId} reason`} /></span> : null}
            </li>
          )
        })}
      </ul>
    </div>
  )
}
