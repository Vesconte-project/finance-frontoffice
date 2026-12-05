import MissingValue from '@/components/ui/MissingValue'
import { TableBase, TableBody, TableCell, TableHead, TableHeaderCell, TableRow, TableShell } from '@/components/ui/DataTable'
import type { BenchmarkBlock, NamedEpisodes, RegimeBlock, SeedVariance } from '@/lib/model-lab/contract'
import { formatDayRange } from '@/lib/format-date'
import { MISSING_REASON } from '@/lib/missing-value'
import { reasonText, reasonWord } from '@/lib/model-lab/results'
import { metricName } from '../Prediction'
import { signed } from '../../ui'
import { cn } from '@/lib/utils'

/*
 * The four run context blocks (FO-4): drawn only inside their own block of the report, in
 * ink, numbers in mono on a fixed baseline. A missing number is the dashed mark with its
 * reason (FV-19). Signed gains and losses carry their sign; red only for a loss.
 */

const tone = (x: number | null) => (x !== null && x < 0 ? 'text-[var(--down)]' : 'text-content-primary')

function Num({ value, unit, subject, reason }: { value: number | null; unit: '%' | ' pts'; subject: string; reason?: string }) {
  if (value === null) return <MissingValue reason={reason ? reasonWord(reason) : MISSING_REASON.notCalculated} detail={reason ? reasonText(reason) : null} subject={subject} />
  return <span className={cn('font-mono tabular-nums', tone(value))}>{signed(value)}{unit}</span>
}

const COVERAGE_WORD = { covered: 'In this run', partly_covered: 'Partly in this run', not_covered: 'Before this run' } as const

/** Fixed market episodes: the run's return over each one it covers whole; the rest named with their coverage. */
export function EpisodeTable({ block, benchmark }: { block: NamedEpisodes; benchmark: string }) {
  return (
    <div className="space-y-2" data-named-episodes="">
      <p className="text-caption text-content-muted" data-episodes-covered="">{block.covered} of {block.episodes.length} in this run’s dates</p>
      <TableShell>
        <TableBase>
          <TableHead>
            <tr>
              <TableHeaderCell>Episode</TableHeaderCell>
              <TableHeaderCell>Dates</TableHeaderCell>
              <TableHeaderCell className="text-right">Run</TableHeaderCell>
              <TableHeaderCell className="text-right">{benchmark}</TableHeaderCell>
            </tr>
          </TableHead>
          <TableBody>
            {block.episodes.map((e, i) => (
              <TableRow key={e.id} index={i} hover={false}>
                <TableCell className="py-2"><span data-episode={e.id} data-coverage={e.coverage}>{e.name}</span></TableCell>
                <TableCell className="py-2 font-mono text-caption text-content-muted">{formatDayRange(e.start, e.end) ?? `${e.start} – ${e.end}`}</TableCell>
                {e.coverage === 'covered' ? (
                  <>
                    <TableCell className="py-2 text-right"><Num value={e.strategyReturn} unit="%" subject={`${e.name}, run`} /></TableCell>
                    <TableCell className="py-2 text-right"><Num value={e.benchmarkReturn} unit="%" subject={`${e.name}, ${benchmark}`} /></TableCell>
                  </>
                ) : (
                  <td colSpan={2} className="px-4 py-2 text-right text-caption text-content-muted">{COVERAGE_WORD[e.coverage]}</td>
                )}
              </TableRow>
            ))}
          </TableBody>
        </TableBase>
      </TableShell>
    </div>
  )
}

const REGIME_WORD = { high: 'Rough markets', low: 'Calm markets', missing: 'No label yet' } as const

/** The run's return in calm and rough markets, on the label known each day. */
export function RegimeRows({ block, benchmark }: { block: RegimeBlock; benchmark: string }) {
  return (
    <dl className="grid gap-x-8 gap-y-3 sm:grid-cols-3" data-regimes="">
      {block.regimes.filter((r) => r.days > 0).map((r) => (
        <div key={r.regime} className="min-w-0 space-y-1" data-regime={r.regime}>
          <dt className="text-caption text-content-muted">{REGIME_WORD[r.regime]} · <span className="font-mono">{r.days} days</span></dt>
          <dd className="flex flex-wrap items-baseline gap-x-3 text-body-sm">
            <Num value={r.netReturn} unit="%" subject={`${REGIME_WORD[r.regime]}, run`} />
            <span className="text-caption text-content-muted">{benchmark} <Num value={r.benchmarkReturn} unit="%" subject={`${REGIME_WORD[r.regime]}, ${benchmark}`} /></span>
          </dd>
        </div>
      ))}
    </dl>
  )
}

/** Every benchmark ETF over the same days, the declared one first. They are not extra tries. */
export function BenchmarkRows({ block }: { block: BenchmarkBlock }) {
  return (
    <TableShell>
      <TableBase>
        <TableHead>
          <tr>
            <TableHeaderCell>Benchmark</TableHeaderCell>
            <TableHeaderCell className="text-right">Return</TableHeaderCell>
            <TableHeaderCell className="text-right">Run ahead by</TableHeaderCell>
          </tr>
        </TableHead>
        <TableBody>
          {block.series.map((s, i) => (
            <TableRow key={s.symbol} index={i} hover={false}>
              <TableCell className="py-2 font-mono"><span data-benchmark={s.symbol}>{s.symbol}</span>{s.declared ? <span className="ml-2 font-sans text-caption text-content-muted">Chosen</span> : null}</TableCell>
              <TableCell className="py-2 text-right"><Num value={s.totalReturn} unit="%" subject={`${s.symbol} return`} /></TableCell>
              <TableCell className="py-2 text-right"><Num value={s.excessPoints} unit=" pts" subject={`Ahead of ${s.symbol}`} /></TableCell>
            </TableRow>
          ))}
        </TableBody>
      </TableBase>
    </TableShell>
  )
}

/** The run refitted with other seeds: each seed's score, the spread, and seeds that did not run. */
export function SeedRows({ block }: { block: SeedVariance }) {
  const spread = block.summary[0] ?? null
  return (
    <div className="space-y-2" data-seed-variance="">
      <p className="text-caption text-content-muted" data-seeds-completed="">{block.completed} of {block.n} seeds finished</p>
      {spread ? (
        <p className="text-body-sm" data-seed-spread="">
          <span className="text-content-muted">{metricName(spread.metricName)} </span>
          {spread.min !== null && spread.max !== null ? <span className="font-mono tabular-nums">{spread.min.toFixed(3)} to {spread.max.toFixed(3)}</span> : <MissingValue reason={MISSING_REASON.notCalculated} subject="Seed spread" />}
          {spread.runValue !== null ? <span className="text-content-muted"> · this run <span className="font-mono">{spread.runValue.toFixed(3)}</span></span> : null}
        </p>
      ) : null}
      <ul className="flex flex-wrap gap-x-4 gap-y-1 text-caption" data-seed-list="">
        {block.seeds.map((s, i) => (
          <li key={`${s.seed ?? 'none'}:${i}`} className="inline-flex items-center gap-1.5" data-seed={s.seed ?? 'unseeded'} data-seed-status={s.status}>
            <span className="font-mono text-content-primary">{s.seed ?? 'unseeded'}{s.runSeed ? ' · run' : ''}</span>
            {s.status === 'ok' ? null : <MissingValue variant="label" reason={s.status === 'skipped' ? MISSING_REASON.notTested : MISSING_REASON.notCalculated} detail={s.status === 'skipped' ? 'Stopped at the time budget.' : 'This seed failed.'} subject={`Seed ${s.seed ?? ''}`} />}
          </li>
        ))}
      </ul>
    </div>
  )
}
