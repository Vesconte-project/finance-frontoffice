import Link from 'next/link'
import MissingValue from '@/components/ui/MissingValue'
import type { CheckKey, ThesisEvidence, ThesisSummary } from '@/lib/model-lab/contract'
import { formatDayRange } from '@/lib/format-date'
import { MISSING_REASON } from '@/lib/missing-value'
import { cn } from '@/lib/utils'
import EquityChart, { type ChartItem } from './EquityChart'
import { CountDots } from './alerts/marks'
import { CheckMark, pct, Section, signed } from './ui'

export type CompareRow = Readonly<{ summary: ThesisSummary; evidence: ThesisEvidence }>

const LETTERS = ['A', 'B', 'C', 'D'] as const
/**
 * One line style per thesis, from the semantic roles only: ink, accent, muted ink,
 * then the accent dotted. The benchmark stays light and dashed. No categorical
 * palette exists in the design system yet (proposed as a decision, not invented).
 */
const LINES: readonly Readonly<{ color: string; dash?: string }>[] = [
  { color: 'var(--text)' },
  { color: 'var(--accent)' },
  { color: 'var(--text-muted)' },
  { color: 'var(--accent)', dash: '1 3' },
]
const BENCHMARK = { color: 'var(--line-strong)', dash: '4 3' } as const
const CHECK_ORDER: readonly CheckKey[] = ['costs', 'periods', 'robust', 'recent', 'baseline']

function LineSwatch({ index }: { index: number }) {
  const line = LINES[index]
  return (
    <svg width="22" height="8" aria-hidden="true" className="shrink-0">
      <line x1="1" x2="21" y1="4" y2="4" stroke={line.color} strokeWidth="2.2" strokeDasharray={line.dash} strokeLinecap="round" />
    </svg>
  )
}

/** The thesis's letter, with its line style: the key every section below reads by. */
export function Letter({ index, className }: { index: number; className?: string }) {
  return (
    <span className={cn('inline-flex shrink-0 items-center gap-1.5', className)}>
      <span className="inline-flex h-6 w-6 items-center justify-center rounded-[4px] border border-[var(--line-strong)] font-mono text-[12px] font-medium text-content-primary">{LETTERS[index]}</span>
      <LineSwatch index={index} />
    </span>
  )
}

function periodOf(evidence: ThesisEvidence): string | null {
  const dates = evidence.performance.series.dates
  return dates.length ? formatDayRange(dates[0], dates[dates.length - 1]) : null
}

const same = (a: readonly (number | string)[], b: readonly (number | string)[]) => a.length === b.length && a.every((v, i) => v === b[i])

/** Points ahead of (+) or behind (−) the benchmark in each separate test period, as bars from a centre line. */
function PeriodBars({ periods }: { periods: readonly number[] }) {
  const most = Math.max(1, ...periods.map((p) => Math.abs(p)))
  const ahead = periods.filter((p) => p > 0).length
  return (
    <span role="img" aria-label={`Ahead in ${ahead} of ${periods.length} periods: ${periods.map((p) => signed(p)).join(', ')} points`} className="inline-flex h-6 items-center gap-[2px]">
      {periods.map((p, i) => (
        <span key={i} className="relative block h-full w-[5px]">
          <span className="absolute inset-x-0 top-1/2 h-px bg-[var(--line-strong)]" />
          <i
            className={cn('absolute inset-x-0 block rounded-[1px] forced-colors:bg-[CanvasText]', p >= 0 ? 'bg-[var(--up)]' : 'bg-[var(--down)]')}
            style={p >= 0 ? { bottom: '50%', height: `${(p / most) * 50}%` } : { top: '50%', height: `${(-p / most) * 50}%` }}
          />
        </span>
      ))}
    </span>
  )
}

/** A value on a shared axis: a bar from zero, the zero line, and an optional reference tick. */
function AxisBar({ value, lo, hi, tick, label }: { value: number; lo: number; hi: number; tick?: number | null; label: string }) {
  const span = hi - lo || 1
  const at = (v: number) => ((v - lo) / span) * 100
  const zero = at(0)
  const left = Math.min(zero, at(value))
  const width = Math.abs(at(value) - zero)
  return (
    <span role="img" aria-label={label} className="relative block h-5 min-w-0 flex-1">
      <span className="absolute inset-x-0 top-1/2 h-px bg-[var(--line)]" />
      <i className="absolute top-1/2 block h-2 -translate-y-1/2 rounded-[2px] bg-[var(--text)] forced-colors:bg-[CanvasText]" style={{ left: `${left}%`, width: `${Math.max(width, 0.6)}%` }} />
      <span className="absolute inset-y-0 w-px bg-[var(--line-strong)]" style={{ left: `${zero}%` }} />
      {tick !== null && tick !== undefined ? (
        <span className="absolute inset-y-[-2px] w-[2px] rounded-full bg-[var(--text-muted)] forced-colors:bg-[CanvasText]" style={{ left: `calc(${at(tick)}% - 1px)` }} />
      ) : null}
    </span>
  )
}

function Signed({ value, className }: { value: number; className?: string }) {
  return <span className={cn('font-mono tabular-nums', value > 0 ? 'text-[var(--up-ink,var(--up))]' : value < 0 ? 'text-[var(--down)]' : 'text-content-primary', className)}>{pct(value)}</span>
}

/**
 * Two to four theses on the same checks, the same measures and, where their tests
 * share one period and one benchmark, the same chart. Every number is the one each
 * thesis's evidence serves; nothing is computed between them.
 */
export default function CompareResults({ rows }: { rows: readonly CompareRow[] }) {
  const series = rows.map((r) => r.evidence.performance.series)
  const shared = series.every((s) => same(s.dates, series[0].dates) && same(s.benchmark, series[0].benchmark))
  const stats = rows.map((r) => r.evidence.performance.stats)
  const returns = stats.flatMap((s) => [s.returnAfterCosts, s.benchmarkReturn])
  const rLo = Math.min(0, ...returns)
  const rHi = Math.max(0, ...returns)
  const fLo = Math.min(0, ...stats.map((s) => s.worstFall))
  const keys = CHECK_ORDER.filter((k) => rows.some((r) => r.evidence.checks.some((c) => c.key === k)))
  const titleOf = (k: CheckKey) => rows.flatMap((r) => r.evidence.checks).find((c) => c.key === k)?.title ?? k

  return (
    <div className="space-y-6">
      <ol aria-label="Theses compared" className={cn('grid gap-3', rows.length > 2 ? 'sm:grid-cols-2' : 'md:grid-cols-2')}>
        {rows.map((r, i) => (
          <li key={r.summary.id} className="flex gap-3 rounded-md border border-[var(--line)] bg-[var(--surface)] p-4">
            <Letter index={i} className="items-start pt-0.5" />
            <div className="min-w-0 space-y-1">
              <Link href={`/models/theses/${r.summary.id}`} className="line-clamp-2 text-body-sm font-medium text-content-primary underline-offset-2 hover:underline">{r.summary.statement}</Link>
              <p className="text-caption text-content-muted">
                {periodOf(r.evidence) ?? <MissingValue variant="label" reason={MISSING_REASON.notKnown} subject="Test period" />}
                <span aria-hidden="true"> · </span>
                <span className="font-mono">{r.summary.assets.length}</span> stocks
              </p>
            </div>
          </li>
        ))}
      </ol>

      <Section title="Checks" aside={<span className="inline-flex flex-wrap items-center gap-x-3 gap-y-1"><span className="inline-flex items-center gap-1.5"><CheckMark state="holds" size="sm" />Holds</span><span className="inline-flex items-center gap-1.5"><CheckMark state="partly" size="sm" />Partly</span><span className="inline-flex items-center gap-1.5"><CheckMark state="fails" size="sm" />Does not hold</span></span>}>
        <div className="-mx-5 overflow-x-auto px-5">
          <table className="w-full table-fixed border-collapse text-left" style={{ minWidth: `${8.5 + rows.length * 6.5}rem` }}>
            <caption className="sr-only">Each check for each thesis</caption>
            <colgroup>
              <col />
              {rows.map((r) => <col key={r.summary.id} className={rows.length > 2 ? 'w-[6.5rem] lg:w-[7.5rem]' : 'w-[6.5rem] sm:w-[9rem]'} />)}
            </colgroup>
            <thead>
              <tr className="border-b border-[var(--line)]">
                <th scope="col" className="py-2 pr-3 text-caption font-normal text-content-muted">Check</th>
                {rows.map((r, i) => (
                  <th key={r.summary.id} scope="col" className="py-2 pr-2 text-caption font-normal">
                    <span className="sr-only">{LETTERS[i]}: {r.summary.statement}</span>
                    <span aria-hidden="true"><Letter index={i} /></span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              <tr className="border-b border-[var(--line)]">
                <th scope="row" className="py-3 pr-3 text-body-sm font-medium text-content-primary">Checks hold</th>
                {rows.map((r) => (
                  <td key={r.summary.id} className="py-3 pr-2">
                    <CountDots before={null} after={{ count: r.summary.checksHolding, of: r.summary.checksTotal }} noun="checks hold" />
                  </td>
                ))}
              </tr>
              {keys.map((k) => (
                <tr key={k} className="border-b border-[var(--line)] last:border-0">
                  <th scope="row" className="py-3 pr-3 text-body-sm font-normal text-content-primary">{titleOf(k)}</th>
                  {rows.map((r) => {
                    const check = r.evidence.checks.find((c) => c.key === k)
                    return (
                      <td key={r.summary.id} className="py-3 pr-2">
                        {check ? (
                          <span className="inline-flex flex-wrap items-center gap-x-2.5 gap-y-1">
                            <CheckMark state={check.state} />
                            {check.periods?.length ? <PeriodBars periods={check.periods} /> : null}
                          </span>
                        ) : (
                          <MissingValue variant="label" reason={MISSING_REASON.notCalculated} subject={titleOf(k)} />
                        )}
                      </td>
                    )
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Section>

      <Section title="After costs" aside={<span className="inline-flex items-center gap-1.5"><span aria-hidden="true" className="inline-block h-3 w-[2px] rounded-full bg-[var(--text-muted)]" />Benchmark</span>}>
        <div className="space-y-1">
          <div aria-hidden="true" className="hidden grid-cols-[3.75rem_minmax(0,1.4fr)_minmax(0,1fr)] gap-x-6 text-caption text-content-muted sm:grid">
            <span />
            <span>Return vs benchmark</span>
            <span>Worst fall</span>
          </div>
          <ul className="divide-y divide-[var(--line)]">
            {rows.map((r, i) => {
              const s = stats[i]
              return (
                <li key={r.summary.id} className="grid grid-cols-[3.75rem_minmax(0,1fr)] items-center gap-x-6 gap-y-2 py-3 sm:grid-cols-[3.75rem_minmax(0,1.4fr)_minmax(0,1fr)]">
                  <Letter index={i} />
                  <div className="flex min-w-0 items-center gap-3">
                    <AxisBar value={s.returnAfterCosts} lo={rLo} hi={rHi} tick={s.benchmarkReturn} label={`Return after costs ${pct(s.returnAfterCosts)}, benchmark ${pct(s.benchmarkReturn)}`} />
                    <span className="w-[7.5rem] shrink-0 text-right text-body-sm">
                      <Signed value={s.returnAfterCosts} />
                      <span className="text-caption text-content-muted"> vs <span className="font-mono tabular-nums">{pct(s.benchmarkReturn)}</span></span>
                    </span>
                  </div>
                  <div className="col-start-2 flex min-w-0 items-center gap-3 sm:col-start-auto">
                    <span className="text-caption text-content-muted sm:hidden">Worst fall</span>
                    <AxisBar value={s.worstFall} lo={fLo} hi={0} label={`Worst fall ${pct(s.worstFall)}`} />
                    <Signed value={s.worstFall} className="w-14 shrink-0 text-right text-body-sm" />
                  </div>
                </li>
              )
            })}
          </ul>
        </div>
      </Section>

      <Section title="Path against the benchmark" aside={shared ? periodOf(rows[0].evidence) : 'Different periods: one chart each'}>
        {shared ? (
          <EquityChart
            dates={series[0].dates}
            label="Each thesis and the benchmark, after costs"
            items={[
              ...rows.map((r, i): ChartItem => ({ name: LETTERS[i], series: r.evidence.performance.series.thesis, ...LINES[i] })),
              { name: 'Benchmark', series: series[0].benchmark, ...BENCHMARK },
            ]}
          />
        ) : (
          <div className="grid gap-6 md:grid-cols-2">
            {rows.map((r, i) => (
              <div key={r.summary.id} className="space-y-1">
                <p className="text-caption text-content-muted">{periodOf(r.evidence)}</p>
                <EquityChart
                  dates={r.evidence.performance.series.dates}
                  height={200}
                  label={`Thesis ${LETTERS[i]} and its benchmark, after costs`}
                  items={[
                    { name: LETTERS[i], series: r.evidence.performance.series.thesis, ...LINES[i] },
                    { name: 'Benchmark', series: r.evidence.performance.series.benchmark, ...BENCHMARK },
                  ]}
                />
              </div>
            ))}
          </div>
        )}
      </Section>
    </div>
  )
}
