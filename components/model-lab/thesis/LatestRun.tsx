import Link from 'next/link'
import { reportHref } from '@/lib/model-lab/run-report'
import { ArrowRight, Layers } from 'lucide-react'
import DepthSwitch from '../DepthSwitch'
import EquityChart from '../EquityChart'
import { Term } from '../Glossary'
import { signed } from '../ui'
import MissingValue from '@/components/ui/MissingValue'
import StatePrompt from '@/components/ui/StatePrompt'
import { buttonClass } from '@/components/ui/Button'
import { CheckStrip } from '../run/Checks'
import type { EvidenceContribution, EvidencePerformance, GuardCheck, TestSummary, ThesisEvidence } from '@/lib/model-lab/contract'
import type { Depth } from '@/lib/model-lab/params'
import { RUN, labHref } from '@/lib/model-lab/ia'
import { basisLabel, reasonText, reasonWord } from '@/lib/model-lab/results'
import { formatDayRange, formatFullDay } from '@/lib/format-date'
import { MISSING_REASON } from '@/lib/missing-value'
import { cn } from '@/lib/utils'
import { PhoneFolded, PhoneGroup } from '../PhoneFold'

/** A percent value as served (+12.4 means +12.4%), signed with the true minus. */
const percent = (x: number) => `${signed(x)}%`

/** The latest run's guards, read from its results: null with the reason when they are not served. */
export type LatestGuards = Readonly<{ guards: readonly GuardCheck[] | null; reason?: string }>

type Props = Readonly<{ thesisId: string; evidence: ThesisEvidence; depth: Depth; admin: boolean; latest: TestSummary | null; guards?: LatestGuards | null }>

/**
 * The thesis's latest finished run, as the platform reads it (finance-backend PR
 * #129): the owner's latest completed test, named by its id so the run opens. A set
 * is never reduced to one variant here; its numbers stay on the run page. Its guards
 * show as a strip of marks that open their rows on the run page; claim and stress
 * checks are not built, so none is drawn and none is counted. The detail switch sits in this
 * block's header, beside what it changes (FV-29); a set reads no depth, so it has none.
 */
export default function LatestRun({ thesisId, evidence: e, depth, admin, latest, guards = null }: Props) {
  const status = e.status === 'available' && !e.performance && e.unavailable.performance === 'test_is_a_set' ? 'test_is_a_set' : e.status
  const runHref = e.testId ? labHref.run(e.testId) : null

  if (status === 'untested') {
    return <StatePrompt id="lab.thesis.untested" actions={(copy) => <Link href={labHref.newRun(thesisId)} className={buttonClass({ size: 'sm' })}>{copy.primary}</Link>} />
  }
  if (status === 'expired') {
    return (
      <StatePrompt
        id="lab.thesis.evidence-expired"
        actions={(copy) => (
          <>
            <Link href={labHref.newRun(thesisId)} className={buttonClass({ size: 'sm' })}>{copy.primary}</Link>
            {runHref && copy.secondary ? <Link href={runHref} className={buttonClass({ variant: 'secondary', size: 'sm' })}>{copy.secondary}</Link> : null}
          </>
        )}
      />
    )
  }

  const open = runHref ? (
    <Link href={runHref} className="inline-flex min-h-6 items-center gap-1 text-label-sm text-[var(--color-accent)] underline underline-offset-2" data-open-run="">
      Open {RUN.one}
      <ArrowRight aria-hidden="true" className="h-3.5 w-3.5" />
    </Link>
  ) : null

  if (status === 'test_is_a_set') {
    const variants = latest?.variants ?? null
    return (
      <Block aside={open}>
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3" data-evidence-set="">
          <span aria-hidden="true" className="inline-flex h-10 w-10 items-center justify-center rounded-md border border-[var(--line)] text-content-secondary">
            <Layers className="h-5 w-5" strokeWidth={1.5} />
          </span>
          <div className="min-w-0 space-y-1">
            <p className="text-body-sm font-medium text-content-primary">{variants ? `Set of ${variants} variants` : 'Set of variants'}</p>
            <p className="text-caption text-content-muted">No variant is picked for a set.</p>
          </div>
          {runHref ? <Link href={runHref} className={cn(buttonClass({ variant: 'secondary', size: 'sm' }), 'sm:ml-auto')}>Open the set</Link> : null}
        </div>
      </Block>
    )
  }

  const perf = e.performance
  return (
    <Block
      aside={
        <>
          {perf ? <DepthSwitch depth={depth} lab={admin} /> : null}
          {open}
        </>
      }
    >
      <div className="space-y-5 md:space-y-6">
        {perf ? <RunOutcome perf={perf} depth={depth} days={false} /> : <MissingValue variant="label" reason={reasonWord(e.unavailable.performance)} detail={reasonText(e.unavailable.performance)} subject="Results" />}
        {/* Phone: which stocks drove it and the data facts open from one line (FV-35 length); the checks stay in view. md and up show all. */}
        <PhoneGroup label="Stocks and data" summary={dataSummary(e)} data="stocks-data">
          {/* md:-mt-1 keeps the desktop's 20 px under the chart, as when the line sat inside the outcome. */}
          {perf && perf.benchmarkDaysTotal !== null ? (
            <PhoneFolded first className="md:-mt-1">
              <BenchmarkDays perf={perf} />
            </PhoneFolded>
          ) : null}
          {e.contributions.length ? (
            <PhoneFolded first={!perf || perf.benchmarkDaysTotal === null}>
              <Contributions rows={e.contributions} />
            </PhoneFolded>
          ) : null}
          <Facts evidence={e} guards={guards} folded={e.contributions.length === 0 && (!perf || perf.benchmarkDaysTotal === null)} />
        </PhoneGroup>
      </div>
    </Block>
  )
}

function Block({ aside, children }: { aside: React.ReactNode; children: React.ReactNode }) {
  return (
    <section aria-labelledby="latest-run-heading" className="overflow-hidden rounded-md border border-[var(--line)] bg-[var(--surface)]">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-[var(--line)] px-4 py-3 md:px-5">
        <h2 id="latest-run-heading" className="text-card-title text-content-primary">Latest {RUN.one}</h2>
        {aside ? <div className="flex flex-wrap items-center gap-x-5 gap-y-2">{aside}</div> : null}
      </div>
      <div className="p-4 md:p-5">{children}</div>
    </section>
  )
}

function Stat({ label, value, reason, lead = false }: { label: React.ReactNode; value: string | null; reason?: string; lead?: boolean }) {
  return (
    <div className="min-w-0">
      <dt className="text-caption text-content-muted">{label}</dt>
      <dd className={cn('mt-1 whitespace-nowrap font-mono tabular-nums text-content-primary', lead ? 'text-[1.75rem] leading-none' : 'text-[1.25rem] leading-tight')}>
        {value ?? <MissingValue reason={reasonWord(reason)} detail={reasonText(reason)} subject={typeof label === 'string' ? label : undefined} />}
      </dd>
    </div>
  )
}

/**
 * A run's outcome: its figures as served, the growth line against the benchmark and
 * how many benchmark days were priced. Shared by the thesis's latest run and the page
 * of a single run, so both show the same figures. A figure the source does not serve
 * is left out (`omit`); one it serves as null is the dashed mark with its reason.
 */
export function RunOutcome({ perf, depth, omit = [], days = true }: { perf: EvidencePerformance; depth: Depth; omit?: readonly (keyof EvidencePerformance['stats'])[]; /** false: the caller draws `BenchmarkDays` itself (the thesis folds it on a phone). */ days?: boolean }) {
  const { stats, series, unavailable } = perf
  const dates = series.dates ?? []
  const range = dates.length ? formatDayRange(dates[0], dates[dates.length - 1]) : null
  const benchmark = perf.benchmarkSymbol ?? 'Benchmark'
  const fmt = (x: number | null | undefined) => (x === null || x === undefined ? null : percent(x))
  const items = [
    ...(series.thesis ? [{ name: 'This thesis, after costs', series: series.thesis, color: 'var(--text)' }] : []),
    ...(series.benchmark ? [{ name: benchmark, series: series.benchmark, color: 'var(--text-muted)', dash: '5 3' }] : []),
  ]
  return (
    <div className="space-y-5">
      <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-caption text-content-muted" data-return-basis="">
        <span className="rounded-sm border border-[var(--line)] px-1.5 py-px text-content-secondary"><Term term="Price return">{basisLabel(perf.returnBasis)}</Term></span>
        {range ? <span>{range}</span> : null}
        <span>vs {benchmark}</span>
      </p>
      <dl className="grid grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)_minmax(0,1fr)] gap-x-3 gap-y-4 sm:flex sm:flex-wrap sm:gap-x-10">
        <Stat label={<Term term="Return after costs">Return after costs</Term>} value={fmt(stats.returnAfterCosts)} reason={unavailable.returnAfterCosts} lead />
        {omit.includes('benchmarkReturn') ? null : <Stat label={<Term term="Benchmark">{benchmark}</Term>} value={fmt(stats.benchmarkReturn)} reason={unavailable.benchmarkReturn} />}
        <Stat label={<Term term="Points ahead">Points ahead</Term>} value={stats.excessPoints === null ? null : signed(stats.excessPoints)} reason={unavailable.excessPoints} />
        {omit.includes('worstFall') ? null : <Stat label={<Term term="Worst fall">Worst fall</Term>} value={fmt(stats.worstFall)} reason={unavailable.worstFall} />}
        {omit.includes('hitRate') ? null : <Stat label={<Term term="Gaining days">Gaining days</Term>} value={stats.hitRate === null ? null : `${Math.round(stats.hitRate * 100)}%`} reason={unavailable.hitRate} />}
        {depth !== 'guided' ? (
          <>
            <Stat label={<Term term="Sharpe">Sharpe</Term>} value={stats.sharpe === null ? null : stats.sharpe.toFixed(2)} reason={unavailable.sharpe} />
            {stats.grossReturn !== undefined ? <Stat label="Before costs" value={fmt(stats.grossReturn)} reason={unavailable.grossReturn} /> : null}
            {stats.costDragPoints !== undefined ? <Stat label="Cost drag" value={stats.costDragPoints === null ? null : `${signed(-Math.abs(stats.costDragPoints))} pts`} reason={unavailable.costDragPoints} /> : null}
          </>
        ) : null}
      </dl>
      {items.length && dates.length ? (
        <EquityChart dates={dates} label={`Growth of the thesis after costs and of ${benchmark}${range ? `, ${range}` : ''}`} items={items} />
      ) : (
        <MissingValue variant="label" reason={reasonWord(unavailable.series)} detail={reasonText(unavailable.series)} subject="Daily path" />
      )}
      {days ? <BenchmarkDays perf={perf} /> : null}
    </div>
  )
}

/** How many benchmark days were priced, or nothing when the run does not say. */
export function BenchmarkDays({ perf }: { perf: EvidencePerformance }) {
  if (perf.benchmarkDaysTotal === null) return null
  return (
    <p className="text-caption text-content-muted" data-benchmark-days="">
      {perf.benchmarkSymbol ?? 'Benchmark'} priced on <span className="font-mono tabular-nums text-content-primary">{perf.benchmarkDaysTotal - (perf.benchmarkDaysMissing ?? 0)} of {perf.benchmarkDaysTotal}</span> days
    </p>
  )
}

/**
 * Each stock's signed part of the result: a bar left of the centre line for a
 * loss-maker, right for a gain, its length |share| over the largest |share|. Ink on
 * both sides, like the run page's other charts: the side and the sign say the
 * direction, so no colour stands for good or bad. Held
 * days stand where signals used to: the summary counts days, not entries.
 */
export function Contributions({ rows }: { rows: readonly EvidenceContribution[] }) {
  const top = Math.max(...rows.map((r) => Math.abs(r.share ?? 0)), 0.0001)
  return (
    <figure>
      <figcaption className="mb-2 flex flex-wrap items-baseline justify-between gap-2 text-caption text-content-muted">
        <span className="text-body-sm font-medium text-content-primary">Which stocks drove it</span>
        <span>{rows.length} stocks · <Term term="Points, added daily">points added daily, not compounded</Term></span>
      </figcaption>
      <div aria-hidden="true" className="mb-1 hidden grid-cols-[4.5rem_minmax(0,1fr)_4rem_minmax(0,0.8fr)_4.5rem] gap-x-4 text-caption text-content-muted sm:grid">
        <span>Stock</span>
        <span className="text-center">Share of the result</span>
        <span className="text-right">Points</span>
        <span><Term term="Gaining days">Gaining days</Term></span>
        <span className="text-right">Held days</span>
      </div>
      <ul className="divide-y divide-[var(--line-soft,var(--line))]" data-contributions="">
        {rows.map((c) => {
          const share = c.share
          const width = share === null ? 0 : (Math.abs(share) / top) * 50
          return (
            <li key={c.ticker} className="grid grid-cols-[4.5rem_minmax(0,1fr)_4rem] items-center gap-x-4 gap-y-1.5 py-2 sm:grid-cols-[4.5rem_minmax(0,1fr)_4rem_minmax(0,0.8fr)_4.5rem]">
              <span className="font-mono text-body-sm text-content-primary">{c.ticker}</span>
              {share === null ? (
                <MissingValue variant="label" reason={MISSING_REASON.notCalculated} subject={`${c.ticker} share`} />
              ) : (
                <span className="relative block h-2" role="img" aria-label={`${c.ticker} share of the result ${signed(share * 100, 0)}%`} data-share={share}>
                  <span aria-hidden="true" className="absolute inset-y-[-3px] left-1/2 border-l border-[var(--line-strong)]" />
                  <i
                    aria-hidden="true"
                    className="absolute inset-y-0 block rounded-[1px]"
                    style={{ [share >= 0 ? 'left' : 'right']: '50%', width: `${width}%`, background: 'var(--text)' }}
                  />
                </span>
              )}
              <span className="text-right font-mono text-caption tabular-nums text-content-primary">
                {signed(c.contributionPoints, 2)}
              </span>
              <span className="col-start-2 flex items-center gap-2 sm:col-start-auto">
                {c.hitRate === null ? (
                  <MissingValue reason={MISSING_REASON.notCalculated} subject={`${c.ticker} gaining days`} />
                ) : (
                  <>
                    <span aria-hidden="true" className="relative block h-2 flex-1 border-b border-[var(--line-strong)]">
                      <span className="absolute -top-0.5 bottom-0 left-1/2 border-l border-dashed border-[var(--text-muted)]" />
                      <i className="absolute top-1/2 block h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[var(--text)]" style={{ left: `${Math.max(0, Math.min(100, c.hitRate * 100))}%` }} />
                    </span>
                    <span className="w-9 text-right font-mono text-caption tabular-nums text-content-primary"><span className="sr-only">Gaining days </span>{Math.round(c.hitRate * 100)}%</span>
                  </>
                )}
              </span>
              <span className="col-start-3 text-right font-mono text-caption tabular-nums text-content-muted sm:col-start-auto"><span className="sr-only">Held days </span>{c.heldDays}</span>
            </li>
          )
        })}
      </ul>
      <p className="mt-2 flex flex-wrap gap-x-4 text-caption text-content-muted">
        <span><span aria-hidden="true" className="mr-1 inline-block h-2.5 border-l border-[var(--line-strong)] align-middle" />0, gain right, loss left</span>
        <span><span aria-hidden="true" className="mr-1 inline-block h-2.5 border-l border-dashed border-[var(--text-muted)] align-middle" />50% of held days</span>
      </p>
    </figure>
  )
}

/** The one-line summary of the folded stocks and data: how many stocks drove it, and the prices' date. */
function dataSummary(e: ThesisEvidence): string {
  const stocks = e.contributions.length ? `${e.contributions.length} ${e.contributions.length === 1 ? 'stock' : 'stocks'}` : null
  return [stocks, e.snapshot?.cutoff ? formatFullDay(e.snapshot.cutoff) : null].filter(Boolean).join(' · ')
}

function Facts({ evidence: e, guards, folded }: { evidence: ThesisEvidence; guards: LatestGuards | null; /** The first folded part carries the line's id (no contributions above). */ folded: boolean }) {
  const cutoff = e.snapshot?.cutoff ? formatFullDay(e.snapshot.cutoff) : null
  // Stocks left out stay in view on a phone, like stale prices: a fact about this result, not a detail.
  const partial = (e.coverage?.left.length ?? 0) > 0
  const Used = partial ? 'div' : PhoneFolded
  return (
    <dl className="flex flex-wrap gap-x-8 gap-y-3 border-t border-[var(--line)] pt-4 text-caption" data-evidence-facts="">
      <Used className="space-y-1" {...(partial ? {} : { first: folded })}>
        <dt className="text-content-muted">Stocks used</dt>
        <dd className="text-content-primary">
          {e.coverage ? (
            <>
              <span className="font-mono tabular-nums">{e.coverage.used} of {e.coverage.total}</span>
              {e.coverage.left.length ? <span className="text-content-muted"> · left out <span className="font-mono">{e.coverage.left.join(', ')}</span></span> : null}
            </>
          ) : <MissingValue variant="label" reason={reasonWord(e.unavailable.coverage)} subject="Stocks used" />}
        </dd>
      </Used>
      <PhoneFolded className="space-y-1" first={folded && partial}>
        <dt className="text-content-muted"><Term term="Prices up to">Prices up to</Term></dt>
        <dd className="font-mono text-content-primary">{cutoff ?? <MissingValue variant="label" reason={reasonWord(e.unavailable.snapshot)} subject="Prices up to" />}</dd>
      </PhoneFolded>
      <PhoneFolded className="min-w-0 space-y-1">
        <dt className="text-content-muted">Data snapshot</dt>
        <dd className="max-w-[16rem] truncate font-mono text-content-primary" title={e.snapshot?.datasetSha256}>
          {e.snapshot ? e.snapshot.datasetSha256.slice(0, 12) : <MissingValue variant="label" reason={reasonWord(e.unavailable.snapshot)} subject="Data snapshot" />}
        </dd>
      </PhoneFolded>
      {e.staleDays ? (
        <div className="space-y-1">
          <dt className="text-content-muted">Prices</dt>
          <dd className="text-content-primary">{e.staleDays} {e.staleDays === 1 ? 'day' : 'days'} old</dd>
        </div>
      ) : null}
      <div className="flex basis-full items-start gap-3 sm:block sm:basis-auto sm:space-y-1">
        <dt className="shrink-0 py-1 text-content-muted sm:py-0">Checks</dt>
        <dd className="min-w-0 flex-1"><CheckStrip guards={guards?.guards ?? null} reason={guards?.reason ?? 'detail_unread'} href={e.testId ? reportHref(e.testId, { tab: 'checks' }) : ''} /></dd>
      </div>
    </dl>
  )
}
