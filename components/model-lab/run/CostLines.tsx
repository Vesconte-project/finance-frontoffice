import type { Quote, StageCounts } from '@/lib/model-lab/contract'
import { stageCountsText } from '@/lib/model-lab/set-honesty'

function amount(value: number, quote: Quote): string {
  const text = value.toFixed(1)
  return `${text} ${text === '1.0' ? quote.unit.one : quote.unit.many}`
}

/**
 * The quote's lines as bars on one scale, keyed by their stable `key` (finance-backend
 * #160; the label is only text). Since #160 prices each variant, the total with nothing
 * reused always equals the total, so that comparison is gone.
 */
export function CostLines({ receipt }: { receipt: Quote }) {
  const top = Math.max(receipt.total, ...receipt.lines.map((l) => l.amount), 0.0001)
  return (
    <dl className="space-y-2" data-cost-lines="">
      {receipt.lines.map((line) => (
        <div key={line.key ?? line.label} className="grid grid-cols-[9rem_minmax(0,1fr)_5.5rem] items-center gap-3" data-quote-line={line.key}>
          <dt className="text-caption text-content-muted">{line.label}</dt>
          <dd aria-hidden="true" className="block h-2 rounded-[1px] bg-[var(--surface-soft)]"><i className="block h-full rounded-[1px] bg-[var(--text)]" style={{ width: `${(line.amount / top) * 100}%` }} /></dd>
          <dd className="text-right font-mono text-caption tabular-nums text-content-primary">{line.amount === 0 ? 'Free' : amount(line.amount, receipt)}</dd>
        </div>
      ))}
    </dl>
  )
}

/**
 * The work a run made. With the stage counts (finance-backend #164) it reads as distinct work,
 * "27 variants · 3 trainings · 9 rule sets"; an older receipt keeps its four counts.
 */
export function WorkCounts({ receipt, distinct }: { receipt: Quote; distinct: StageCounts | null }) {
  if (distinct) {
    return <p className="font-mono text-body-sm tabular-nums text-content-primary" data-stage-counts="">{stageCountsText(distinct)}</p>
  }
  const counts: readonly [string, number][] = [['Variants', receipt.variants], ['Trainings', receipt.trainings], ['Rule sets', receipt.ruleSets], ['Simulations', receipt.simulations]]
  return (
    <dl className="grid grid-cols-2 gap-x-6 gap-y-2 sm:grid-cols-4">
      {counts.map(([name, n]) => (
        <div key={name}>
          <dt className="text-caption text-content-muted">{name}</dt>
          <dd className="font-mono text-body-sm tabular-nums text-content-primary">{n}</dd>
        </div>
      ))}
    </dl>
  )
}
