import MissingValue from '@/components/ui/MissingValue'
import { MISSING_REASON } from '@/lib/missing-value'
import { phoneFoldAttr } from '@/lib/model-lab/phone-fold'
import type { Job } from '@/lib/model-lab/jobs'
import type { RunIndexItem } from '@/lib/model-lab/run-index'
import { POINTS_JOB, pageMeasure, runsByBenchmark, type BenchmarkIdentity } from '@/lib/model-lab/run-strip'
import { groupByThesis } from '@/lib/model-lab/runs-view'
import RunsTable from './RunsTable'

type TableProps = Omit<React.ComponentProps<typeof RunsTable>, 'groups' | 'measure' | 'phoneOpen'>

/**
 * One job's runs on the Runs table, one table per benchmark in the points job, each with its own
 * scale: points ahead of different benchmarks never share one (FV, 2026-12-08; ENG-966). One
 * benchmark, or a job measured in return: one table, as before.
 */
export default function RunsByBenchmark({
  job,
  items,
  thesisOf,
  phoneOpen,
  ...table
}: TableProps & {
  job: Job
  items: readonly RunIndexItem[]
  thesisOf: Parameters<typeof runsByBenchmark>[1]
  /** On a phone, the rows past this many, counted across the tables, fold. */
  phoneOpen?: number
}) {
  const parts: readonly Readonly<BenchmarkIdentity & { items: readonly RunIndexItem[] }>[] = job === POINTS_JOB ? runsByBenchmark(items, thesisOf) : [{ key: 'all', symbol: null, label: null, missing: null, items }]
  if (parts.length === 1) return <RunsTable {...table} groups={groupByThesis(items)} measure={pageMeasure(job, items, [parts[0].symbol])} phoneOpen={phoneOpen} />
  const before = parts.map((_, i) => parts.slice(0, i).reduce((n, p) => n + p.items.length, 0))
  const said = (part: (typeof parts)[number]) => part.label ?? `a benchmark: ${(part.missing ?? MISSING_REASON.notKnown).toLowerCase()}`
  return (
    <div className="space-y-4">
      {parts.map((part, i) => (
        <section key={part.key} aria-label={`Runs vs ${said(part)}`} className="space-y-1.5" data-benchmark={part.key}>
          {/* On a phone, a part whose every row folds folds its head with them. */}
          <h3 className="font-mono text-[15px] text-content-secondary" {...phoneFoldAttr(phoneOpen !== undefined && before[i] >= phoneOpen)}>
            vs <span className="font-medium text-content-primary">{part.label ?? <MissingValue variant="label" reason={part.missing ?? MISSING_REASON.notKnown} subject="Benchmark" />}</span>
            <span className="ml-2 font-sans text-caption text-content-muted">{part.items.length} {part.items.length === 1 ? 'run' : 'runs'}</span>
          </h3>
          <RunsTable
            {...table}
            caption={`${table.caption}, vs ${said(part)}`}
            groups={groupByThesis(part.items)}
            measure={pageMeasure(job, part.items, [part.symbol])}
            phoneOpen={phoneOpen === undefined ? undefined : Math.max(0, phoneOpen - before[i])}
          />
        </section>
      ))}
    </div>
  )
}
