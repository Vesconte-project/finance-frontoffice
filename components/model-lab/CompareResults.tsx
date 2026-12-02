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
 * One line style per thesis, from the semantic roles only: ink, accent, dashed ink,
 * then the accent dotted (dashed, not muted, so A and C stay apart in dark). The benchmark stays light and dashed. No categorical
 * palette exists in the design system yet (proposed as a decision, not invented).
 */
const LINES: readonly Readonly<{ color: string; dash?: string }>[] = [
  { color: 'var(--text)' },
  { color: 'var(--accent)' },
  { color: 'var(--text)', dash: '6 3' },
  { color: 'var(--accent)', dash: '2 3' },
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
    <span className="inline-flex items-center gap-1.5">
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
    <span aria-hidden="true" className="font-mono text-caption tabular-nums text-content-secondary">{ahead}/{periods.length}</span>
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

type Finding = Readonly<{ letter: string; index: number; line: string }> | null

/**
 * One check across the theses. From 64rem: the name, then one cell per thesis.
 * Below: the name over a grid of the cells, and the findings behind a disclosure.
 */
function CheckRow({ cols, title, strong, findings, children }: { cols: string; title: string; strong?: boolean; findings?: readonly Finding[] | null; children: React.ReactNode }) {
  return (
    <li className="py-3 lg:grid lg:items-start lg:gap-x-4" style={{ gridTemplateColumns: cols }}>
      <span className={cn('block pb-2 text-body-sm text-content-primary lg:pb-0 lg:pt-0.5', strong ? 'font-medium' : 'font-normal')}>{title}</span>
      <div className="contents max-lg:grid max-lg:grid-cols-2 max-lg:gap-x-4 max-lg:gap-y-2 sm:max-lg:grid-cols-4">{children}</div>
      {findings ? (
        <details className="group mt-2 lg:col-[2/-1]">
          <summary className="inline-flex min-h-6 cursor-pointer list-none items-center gap-1 text-caption text-content-secondary underline-offset-2 hover:underline [&::-webkit-details-marker]:hidden">
            <span aria-hidden="true" className="inline-block transition-transform group-open:rotate-90 motion-reduce:transition-none">›</span>
            <span className="group-open:hidden">Show findings</span>
            <span className="hidden group-open:inline">Hide findings</span>
          </summary>
          <ul className="mt-1.5 grid gap-x-4 gap-y-1.5 lg:grid-cols-[repeat(var(--n),minmax(0,1fr))]" style={{ ['--n' as string]: findings.length }}>
            {findings.map((f, i) => (f ? (
              <li key={f.letter} className="flex gap-2 text-caption text-content-secondary">
                <span className="w-4 shrink-0 font-mono font-medium text-content-primary">{f.letter}</span>
                <span>{f.line}</span>
              </li>
            ) : <li key={`none-${i}`} aria-hidden="true" className="max-lg:hidden" />))}
          </ul>
        </details>
      ) : null}
    </li>
  )
}

/** One thesis's cell in a check row: its letter (below 64rem, where no column heads show) and the marks. */
function Cell({ index, children }: { index: number; children: React.ReactNode }) {
  return (
    <div className="flex min-w-0 items-start gap-2 lg:block">
      <span className="sr-only">{LETTERS[index]}:</span>
      <span aria-hidden="true" className="lg:hidden"><Letter index={index} /></span>
      <span className="min-w-0">
        {children}
      </span>
    </div>
  )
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
  const cols = `minmax(9rem,13rem) repeat(${rows.length}, minmax(0,1fr))`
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
        {/*
          One row per check. From 64rem the check names sit in a first column and each
          thesis's finding is written under its mark; below that the marks stay in a
          grid of their own (two or four across, nothing scrolls sideways) and the
          findings open from the row.
        */}
        <div className="text-left">
          <div aria-hidden="true" className="hidden lg:block">
            <div className="grid gap-x-4 border-b border-[var(--line)] py-2" style={{ gridTemplateColumns: cols }}>
              <span className="text-caption text-content-muted">Check</span>
              {rows.map((r, i) => (
                <span key={r.summary.id}><Letter index={i} /></span>
              ))}
            </div>
          </div>
          <ul aria-label="Each check for each thesis" className="divide-y divide-[var(--line)]">
            <CheckRow cols={cols} title="Checks hold" strong>
              {rows.map((r, i) => (
                <Cell key={r.summary.id} index={i}>
                  <CountDots before={null} after={{ count: r.summary.checksHolding, of: r.summary.checksTotal }} noun="checks hold" />
                </Cell>
              ))}
            </CheckRow>
            {keys.map((k) => {
              const found = rows.map((r) => r.evidence.checks.find((c) => c.key === k) ?? null)
              return (
                <CheckRow
                  key={k}
                  cols={cols}
                  title={titleOf(k)}
                  findings={found.some((c) => c?.line) ? found.map((c, i) => (c?.line ? { letter: LETTERS[i], index: i, line: c.line } : null)) : null}
                >
                  {found.map((check, i) => (
                    <Cell key={rows[i].summary.id} index={i}>
                      {check ? (
                        <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-1">
                          <CheckMark state={check.state} />
                          {check.periods?.length ? <PeriodBars periods={check.periods} /> : null}
                        </span>
                      ) : (
                        <MissingValue variant="label" reason={MISSING_REASON.notCalculated} subject={titleOf(k)} />
                      )}
                    </Cell>
                  ))}
                </CheckRow>
              )
            })}
          </ul>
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
