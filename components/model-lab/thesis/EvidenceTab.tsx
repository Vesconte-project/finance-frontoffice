import Link from 'next/link'
import { Clock, Layers } from 'lucide-react'
import EquityChart from '../EquityChart'
import Glossary, { Term } from '../Glossary'
import { CountDots } from '../alerts/marks'
import { CheckMark, LimitMark, Section, checkLabel } from '../ui'
import type { Contribution, EvidenceCheck, LimitState, ThesisEvidence, ThesisSummary } from '@/lib/model-lab/contract'
import type { Depth } from '@/lib/model-lab/params'
import { formatDayRange, formatFullDay } from '@/lib/format-date'
import { buttonClass } from '@/components/ui/Button'
import { cn } from '@/lib/utils'

const MINUS = '−'
/** A share (0.142) as a signed percent: "+14.2%", "−8.1%". */
const signedPct = (x: number, digits = 1) => `${x > 0 ? '+' : x < 0 ? MINUS : ''}${Math.abs(x * 100).toFixed(digits)}%`
const signedPoints = (x: number) => `${x > 0 ? '+' : x < 0 ? MINUS : ''}${Math.abs(x).toFixed(1)}`

type Props = Readonly<{ summary: ThesisSummary; evidence: ThesisEvidence; depth: Depth; lastTestId: string | null }>

export default function EvidenceTab({ summary, evidence, depth, lastTestId }: Props) {
  const e = evidence
  const total = e.checks.length
  const perf = e.performance
  const dates = perf.series.dates
  const range = dates.length ? formatDayRange(dates[0], dates[dates.length - 1]) : null
  const asOf = formatFullDay(e.asOf)
  const moved = e.change.movedCheck
  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_17rem]">
      <div className="min-w-0 space-y-6">
        <section aria-labelledby="checks-heading" className="rounded-md border border-[var(--line)] bg-[var(--surface)]">
          <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-b border-[var(--line)] px-5 py-4">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
              <h2 id="checks-heading" className="text-card-title text-content-primary">Checks</h2>
              <CountDots before={{ count: e.change.previousHolding, of: total }} after={{ count: e.change.currentHolding, of: total }} noun="checks hold" />
              <span className="text-caption text-content-muted">{e.change.previousHolding === e.change.currentHolding ? 'Same as the last test' : `Was ${e.change.previousHolding} at the last test`}</span>
            </div>
            <dl className="flex flex-wrap items-center gap-x-4 gap-y-1 text-caption text-content-muted">
              {asOf ? <div className="flex gap-1"><dt>Data to</dt><dd className="font-mono text-content-primary">{asOf}</dd></div> : null}
              {e.staleDays ? (
                <div className="flex items-center gap-1">
                  <Clock aria-hidden="true" className="h-3.5 w-3.5" strokeWidth={1.5} />
                  <dt className="sr-only">Prices</dt>
                  <dd className="text-content-primary">Prices {e.staleDays} {e.staleDays === 1 ? 'day' : 'days'} old</dd>
                </div>
              ) : null}
              <div className="flex gap-1"><dt>Snapshot</dt><dd className="font-mono">{e.snapshot.id}</dd></div>
            </dl>
          </div>
          <ol className="grid gap-px bg-[var(--line)] sm:grid-cols-2 xl:grid-cols-5">
            {e.checks.map((c) => (
              <li key={c.key} className="flex items-start gap-2.5 bg-[var(--surface)] px-4 py-3">
                <CheckMark state={c.state} className="mt-0.5" />
                <div className="min-w-0">
                  <p className="text-body-sm font-medium leading-snug text-content-primary">{c.title}</p>
                  <p className="text-caption text-content-muted">
                    {checkLabel(c.state)}
                    {moved === c.key ? <span className="ml-1.5 rounded-sm border border-[var(--line-strong)] px-1 text-content-primary">Moved</span> : null}
                  </p>
                </div>
              </li>
            ))}
          </ol>
          {e.coverage.left.length || e.fading ? (
            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-[var(--line)] px-5 py-3 text-caption text-content-muted">
              {e.coverage.left.length ? <Coverage used={e.coverage.used} total={e.coverage.total} left={e.coverage.left} /> : null}
              {e.fading ? (
                <span className="inline-flex items-center gap-1.5">
                  Fewer checks across re-tests
                  <Link href={`/models/theses/${summary.id}?tab=watching`} className="text-[var(--color-accent)] underline underline-offset-2">See re-tests</Link>
                </span>
              ) : null}
            </div>
          ) : null}
        </section>

        <Section title="Against the benchmark, after costs" aside={range ?? undefined}>
          <dl className="mb-5 grid grid-cols-2 gap-x-6 gap-y-4 sm:flex sm:flex-wrap sm:gap-x-10">
            <Stat label={<Term term="Return after costs">Return after costs</Term>} value={signedPct(perf.stats.returnAfterCosts)} lead />
            <Stat label={<Term term="Benchmark">Benchmark</Term>} value={signedPct(perf.stats.benchmarkReturn)} />
            <Stat label={<Term term="Worst fall">Worst fall</Term>} value={signedPct(perf.stats.worstFall)} />
            {depth !== 'guided' ? <Stat label={<Term term="Sharpe">Sharpe</Term>} value={perf.stats.sharpe.toFixed(2)} /> : null}
          </dl>
          <EquityChart
            dates={dates}
            label="Growth of the thesis, the simple rule and the benchmark over the test period"
            items={[
              { name: 'This thesis', series: perf.series.thesis, color: 'var(--text)' },
              { name: 'Simple rule, no model', series: perf.series.baseline, color: 'var(--accent)', dash: '1.5 3.5' },
              { name: 'Benchmark', series: perf.series.benchmark, color: 'var(--text-muted)', dash: '5 3' },
            ]}
          />
        </Section>

        <section className="space-y-3" aria-labelledby="each-check">
          <h2 id="each-check" className="text-section-title text-content-primary">Each check</h2>
          <ul className="divide-y divide-[var(--line)] rounded-md border border-[var(--line)] bg-[var(--surface)]">
            {e.checks.map((c) => <CheckRow key={c.key} check={c} />)}
          </ul>
        </section>

        <Section title="Which stocks drove it" aside={`${e.contributions.length} stocks`}>
          <Contributions rows={e.contributions} signals={depth !== 'guided'} />
        </Section>

        <Section title="What this test can support" aside={<LimitLegend states={e.limits.map((l) => l.state)} />}>
          <ul className="divide-y divide-[var(--line)]">
            {e.limits.map((l) => (
              <li key={l.key} className="grid grid-cols-[1.5rem_minmax(0,1fr)] gap-x-3 gap-y-1 py-3 first:pt-0 last:pb-0 sm:grid-cols-[1.5rem_12rem_minmax(0,1fr)]">
                <LimitMark state={l.state} />
                <p className="text-body-sm font-medium text-content-primary">{l.title}</p>
                <p className="col-start-2 text-body-sm text-content-muted sm:col-start-3">{l.text}</p>
              </li>
            ))}
          </ul>
        </Section>

        {e.ordering && depth === 'lab' ? (
          <Section title="Ordering measures" aside="Model scores, before any trading rule">
            <dl className="grid gap-x-8 gap-y-4 sm:grid-cols-3">
              <Stat label={<Term term="Rank IC">Rank IC</Term>} value={e.ordering.rankIc.toFixed(3)} />
              <Stat label={<Term term="Rank IC stability">Rank IC stability</Term>} value={e.ordering.rankIcStability.toFixed(2)} />
              <Stat label={<Term term="Top minus bottom tenth">Top minus bottom</Term>} value={`${e.ordering.topMinusBottomBps > 0 ? '+' : e.ordering.topMinusBottomBps < 0 ? MINUS : ''}${Math.abs(e.ordering.topMinusBottomBps)} bps`} />
              <Stat label={<Term term="Positive periods">Positive periods</Term>} value={`${e.ordering.positivePeriods} of ${e.ordering.periods}`} />
              <Stat label={<Term term="Permutation p-value">Permutation p</Term>} value={e.ordering.permutationP.toFixed(3)} />
            </dl>
          </Section>
        ) : null}

        <Glossary />
        <p className="text-caption text-content-muted">This shows what happened in past data. It is not a forecast and it is not investment advice.</p>
      </div>

      <aside className="space-y-3 lg:sticky lg:top-24 lg:self-start" aria-label="What would change it">
        <Section title="What would change it">
          <div className="flex flex-col gap-3">
            {lastTestId ? (
              <div className="space-y-1">
                <Link href={`/models/new?thesis=${summary.id}&reuse=${lastTestId}`} className={cn(buttonClass({ variant: 'secondary', size: 'sm' }), 'w-full')}>Try new rules</Link>
                <p className="text-caption text-content-muted">Reuses the trained model</p>
              </div>
            ) : null}
            <Link href={`/models/new?thesis=${summary.id}&edit=1`} className={cn(buttonClass({ variant: 'secondary', size: 'sm' }), 'w-full')}>Change the idea</Link>
            <Link href={`/models/compare?ids=${summary.id}`} className={cn(buttonClass({ variant: 'ghost', size: 'sm' }), 'w-full')}>Compare theses</Link>
          </div>
        </Section>
      </aside>
    </div>
  )
}

function Stat({ label, value, lead = false }: { label: React.ReactNode; value: string; lead?: boolean }) {
  return (
    <div className="min-w-0">
      <dt className="text-caption text-content-muted">{label}</dt>
      <dd className={cn('mt-1 font-mono tabular-nums text-content-primary', lead ? 'text-[1.75rem] leading-none' : 'text-[1.25rem] leading-tight')}>{value}</dd>
    </div>
  )
}

function Coverage({ used, total, left }: { used: number; total: number; left: readonly string[] }) {
  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <Layers aria-hidden="true" className="h-3.5 w-3.5" strokeWidth={1.5} />
      <span role="img" aria-label={`${used} of ${total} stocks used`} className="inline-flex gap-[3px]">
        {Array.from({ length: total }, (_, i) => <i key={i} className={cn('block h-2 w-2 rounded-[1px]', i < used ? 'bg-[var(--text)]' : 'border border-dashed border-[var(--text-muted)]')} />)}
      </span>
      <span className="text-content-primary">{used} of {total} stocks used</span>
      <span>Left out: <span className="font-mono">{left.join(', ')}</span></span>
    </span>
  )
}

/** Points ahead (+) or behind (−) the benchmark in each separate test period, from a centre line. */
function PeriodBars({ periods }: { periods: readonly number[] }) {
  const max = Math.max(1, ...periods.map((p) => Math.abs(p)))
  const ahead = periods.filter((p) => p > 0).length
  return (
    <figure className="mt-3 max-w-md">
      <figcaption className="mb-1.5 text-caption text-content-muted">Points against the benchmark, {ahead} of {periods.length} periods ahead</figcaption>
      <div role="img" className="flex h-14 items-stretch gap-1" aria-label={periods.map((p, i) => `Period ${i + 1}: ${signedPoints(p)}`).join(', ')}>
        {periods.map((p, i) => (
          <div key={i} className="relative flex-1" title={`Period ${i + 1}: ${signedPoints(p)}`}>
            <span aria-hidden="true" className="absolute inset-x-0 top-1/2 border-t border-[var(--line-strong)]" />
            <i
              aria-hidden="true"
              className="absolute inset-x-0.5 block rounded-[1px]"
              style={{ [p >= 0 ? 'bottom' : 'top']: '50%', height: `${(Math.abs(p) / max) * 50}%`, background: p >= 0 ? 'var(--up)' : 'var(--down)' }}
            />
          </div>
        ))}
      </div>
      <div aria-hidden="true" className="mt-1 flex justify-between font-mono text-[11px] text-content-muted">
        <span>1</span>
        <span>{periods.length}</span>
      </div>
    </figure>
  )
}

function CheckRow({ check }: { check: EvidenceCheck }) {
  return (
    <li className="grid grid-cols-[1.5rem_minmax(0,1fr)] gap-x-3 px-5 py-4">
      <CheckMark state={check.state} className="mt-0.5" />
      <div className="min-w-0">
        <h3 className="text-body-sm font-medium text-content-primary">
          {check.title}
          <span className="sr-only">: {checkLabel(check.state)}</span>
        </h3>
        <p className="text-body-sm mt-1 text-[var(--text-body)]">{check.line}</p>
        {check.periods ? <PeriodBars periods={check.periods} /> : null}
        <details className="mt-2">
          <summary className="inline-flex min-h-6 cursor-pointer items-center text-caption text-content-muted focus-visible:outline-2 focus-visible:outline-[var(--accent)]">Why it matters</summary>
          <p className="text-body-sm mt-1 max-w-[65ch] text-content-muted">{check.why}</p>
        </details>
      </div>
    </li>
  )
}

const LIMIT_WORDS: Readonly<Record<LimitState, string>> = { known: 'Known', partly: 'Partly', unknown: 'Not established' }

function LimitLegend({ states }: { states: readonly LimitState[] }) {
  const order: readonly LimitState[] = ['known', 'partly', 'unknown']
  return (
    <span className="inline-flex flex-wrap items-center gap-x-3 gap-y-1">
      {order.filter((s) => states.includes(s)).map((s) => (
        <span key={s} className="inline-flex items-center gap-1.5">
          <span aria-hidden="true" className="inline-flex"><LimitMark state={s} size="sm" /></span>
          <span className="font-mono tabular-nums text-content-primary">{states.filter((x) => x === s).length}</span> {LIMIT_WORDS[s]}
        </span>
      ))}
    </span>
  )
}

/** Each stock's share of the result as a bar, and its gaining days on a 0–100% track with 50% marked. */
function Contributions({ rows, signals }: { rows: readonly Contribution[]; signals: boolean }) {
  const top = Math.max(...rows.map((r) => r.share), 0.0001)
  return (
    <div>
      <div aria-hidden="true" className={cn('mb-2 hidden gap-4 text-caption text-content-muted sm:grid', signals ? 'sm:grid-cols-[4.5rem_minmax(0,1.4fr)_minmax(0,1fr)_3.5rem]' : 'sm:grid-cols-[4.5rem_minmax(0,1.4fr)_minmax(0,1fr)]')}>
        <span>Stock</span>
        <span>Share of the result</span>
        <span><Term term="Gaining days">Gaining days</Term></span>
        {signals ? <span className="text-right">Signals</span> : null}
      </div>
      <ul className="divide-y divide-[var(--line-soft,var(--line))]">
        {rows.map((c) => (
          <li
            key={c.ticker}
            className={cn('grid grid-cols-[4.5rem_minmax(0,1fr)] items-center gap-x-4 gap-y-1.5 py-2', signals ? 'sm:grid-cols-[4.5rem_minmax(0,1.4fr)_minmax(0,1fr)_3.5rem]' : 'sm:grid-cols-[4.5rem_minmax(0,1.4fr)_minmax(0,1fr)]')}
          >
            <span className="font-mono text-body-sm text-content-primary">{c.ticker}</span>
            <span className="flex items-center gap-2" aria-label={`Share of the result ${Math.round(c.share * 100)}%`}>
              <span aria-hidden="true" className="block h-2 flex-1 rounded-[1px] bg-[var(--surface-soft)]">
                <i className="block h-full rounded-[1px] bg-[var(--text)]" style={{ width: `${(c.share / top) * 100}%` }} />
              </span>
              <span className="w-9 text-right font-mono text-caption tabular-nums text-content-primary">{Math.round(c.share * 100)}%</span>
            </span>
            <span className="col-start-2 flex items-center gap-2 sm:col-start-auto" aria-label={`Gaining days ${Math.round(c.hitRate * 100)}%`}>
              <span aria-hidden="true" className="relative block h-2 flex-1 border-b border-[var(--line-strong)]">
                <span className="absolute -top-0.5 bottom-0 left-1/2 border-l border-dashed border-[var(--text-muted)]" />
                <i className="absolute top-1/2 block h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[var(--text)]" style={{ left: `${Math.max(0, Math.min(100, c.hitRate * 100))}%` }} />
              </span>
              <span className="w-9 text-right font-mono text-caption tabular-nums text-content-primary">{Math.round(c.hitRate * 100)}%</span>
            </span>
            {signals ? <span className="col-start-2 text-left font-mono text-caption tabular-nums text-content-muted sm:col-start-auto sm:text-right"><span className="sm:sr-only">Signals </span>{c.signals}</span> : null}
          </li>
        ))}
      </ul>
      <p className="mt-2 text-caption text-content-muted"><span aria-hidden="true" className="mr-1 inline-block h-2.5 border-l border-dashed border-[var(--text-muted)] align-middle" />50% of held days</p>
    </div>
  )
}
