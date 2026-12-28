import Link from 'next/link'
import { Term } from '../Glossary'
import { Tag, signed } from '../ui'
import { Contributions } from '../thesis/LatestRun'
import RunTimeline, { type TimelineLine } from './RunTimeline'
import { fallFromHigh } from '@/lib/model-lab/series'
import { CostLines, WorkCounts } from './CostLines'
import { CheckKey, CheckRows, CheckStrip, FamilyCheckRows, StateMark } from './Checks'
import { BreakEven, StressSlope, Thirds } from './Stress'
import { FAMILY_CHECK_WORDS, familyChecksIn, hurdleScopeOf, markedHurdleScope } from '@/lib/model-lab/checks'
import CopyValue from './CopyValue'
import HoldOut from './HoldOut'
import { ChanceRow, Probability, RangeRows, SampleLine, Whisker } from './Sure'
import { CostGrid, CostYears, Episodes, MonthDots, RowSteps, SignalActions, YearBars } from './charts'
import { BaseRates, BinTable, Calibration, DriverTable, Drivers, FoldPairs, FoldTable, sourceName } from './Prediction'
import { AuditRows, RowFilters, TimingClocks, TimingContract, TimingLines, TimingSummary } from './breakit'
import { IcByHorizon, IcByStock, NotExercised, SignalDataFacts, SignalMethod, SignalRanges, Staircases, StepTables } from './Signal'
import StatePrompt from '@/components/ui/StatePrompt'
import { buttonClass } from '@/components/ui/Button'
import MissingValue from '@/components/ui/MissingValue'
import Problem from '../Problem'
import type { Loaded } from '@/lib/model-lab/context'
import type { CheckFamily, DetailFinding, FamilyCheckId, GuardCheck, Quote, StageCounts, TestResults, ThesisEvidence, Unit, Variant, VariantDetail } from '@/lib/model-lab/contract'
import { yearsCount } from '@/lib/model-lab/counted-days'
import { receiptEngines } from '@/lib/model-lab/engine-words'
import { paidInRun } from '@/lib/model-lab/holdout'
import { formatParam, paramById } from '@/lib/model-lab/params'
import { RUN } from '@/lib/model-lab/ia'
import { GUARD_WORDS, guardAnchor, guardsIn } from '@/lib/model-lab/guards'
import { basisLabel, readStageCounts, reasonText, reasonWord, sameExposureWithheld } from '@/lib/model-lab/results'
import { horizonWords, isSignalRun, layerWords, notExercised, notExercisedWords, priceBasisWords, signalDataFacts } from '@/lib/model-lab/signal-view'
import { periodDaysWhy } from '@/lib/model-lab/why-data'
import { distinctText, searchedText, searchTrialsOf } from '@/lib/model-lab/set-honesty'
import { formatDayRange, formatFullDay } from '@/lib/format-date'
import { MISSING_REASON } from '@/lib/missing-value'
import { cn } from '@/lib/utils'
import { LOCKED_STRUCTURE } from '@/lib/model-lab/frame'
import { LockedBody } from '../frame/BlockFrame'
import { TableBase, TableBody, TableCell, TableHead, TableHeaderCell, TableRow, TableShell } from '@/components/ui/DataTable'
import { genericTable, isKnownBlock, keyLabel, type Cell } from '@/lib/model-lab/result-blocks'
import type { ResultBlock } from '@/lib/model-lab/contract'

/*
 * One variant's evidence in eight blocks, always in this order and always all
 * eight (frame §4.3, IA 2.6): a block or chart without a served source keeps its
 * place with the dashed mark and its reason, never hidden and never drawn at zero.
 * One reading for every reader (FV-38): no depth modes, every part is drawn.
 * Sources: the test results (`variant`), the variant detail route (`detail`), and
 * the thesis's evidence only when it reads this very run and variant (`evidence`).
 * A signal test (kind K1) keeps the eight blocks: a layer it did not exercise (no
 * model, no positions) is one plain line in place of its parts (plan §2, row 16),
 * and its staircase and rank IC are block 5.
 */

export const BLOCKS = [
  ['claim', 'Claim and assumptions'],
  ['outcome', 'Outcome'],
  ['sure', 'How sure'],
  ['when', 'When'],
  ['why', 'Why'],
  ['trade', 'Tradability'],
  ['data', 'Data'],
  ['receipt', 'Receipt'],
] as const

type Props = Readonly<{
  results: TestResults
  variant: Variant
  detail: Loaded<VariantDetail>
  evidence: ThesisEvidence | null
  ledger: Readonly<{ at: number; of: number }> | null
  /** The hold-out surfaces (B3.1), on where the platform offers them (`holdOutShown`). */
  holdOut?: Readonly<{ kept: boolean; canOpen: boolean; unit: Unit; foldRecord?: boolean }> | null
  /** Where the survivorship limit's "See stocks used" leads: the claim block here, the Checks tab in the report. */
  namedLimitHref?: string
  /** Where the guard and check rows live: the report's Checks tab (FO-4); '' when they are on this page. */
  checksHref?: string
}>

const pct = (x: number | null | undefined) => (x === null || x === undefined ? null : `${signed(x)}%`)

function Block({ id, n, title, children, aside }: { id: string; n: number; title: string; children: React.ReactNode; aside?: React.ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-heading`} className="scroll-mt-24 overflow-hidden rounded-md border border-[var(--line)] bg-[var(--surface)]" data-run-block={id}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-b border-[var(--line)] px-5 py-3">
        <h2 id={`${id}-heading`} className="text-card-title text-content-primary">
          <span aria-hidden="true" className="mr-2 font-mono text-caption text-content-muted">{n}</span>
          {title}
        </h2>
        {aside ? <div className="text-caption text-content-muted">{aside}</div> : null}
      </div>
      <div className="space-y-6 p-5">{children}</div>
    </section>
  )
}

/** A chart or table with its name; `absent` puts the dashed mark and its reason in the chart's place. */
export function Part({ name, absent, children, note }: { name: React.ReactNode; absent?: string | null; children?: React.ReactNode; note?: React.ReactNode }) {
  const subject = typeof name === 'string' ? name : undefined
  return (
    <div className="min-w-0 space-y-2" data-part={subject} data-absent={absent ? reasonWord(absent) : undefined}>
      <h3 className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 text-body-sm font-medium text-content-primary">
        <span className="inline-flex flex-wrap items-center gap-2">
          {name}
          {absent ? <MissingValue variant="label" reason={reasonWord(absent)} detail={reasonText(absent)} subject={subject} /> : null}
        </span>
        {note && !absent ? <span className="text-caption font-normal text-content-muted">{note}</span> : null}
      </h3>
      {absent ? (reasonText(absent).startsWith(reasonWord(absent)) ? null : <p className="text-caption text-content-muted">{reasonText(absent)}</p>) : children}
    </div>
  )
}

/** Parts of the frame no engine builds yet: one quiet line per block, not a mark per part (one mark is for one run's value). */
export function NotBuilt({ names }: { names: readonly string[] }) {
  return (
    <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-caption text-content-muted" data-not-built="">
      <MissingValue variant="label" reason={reasonWord('not_built')} subject={names.join(', ')} />
      <span>{names.join(' · ')}</span>
    </p>
  )
}

export function Stat({ label, value, reason, lead = false, whisker }: { label: React.ReactNode; value: string | null; reason?: string; lead?: boolean; whisker?: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-caption text-content-muted">{label}</dt>
      <dd className={cn('mt-1 font-mono tabular-nums text-content-primary', lead ? 'text-[1.75rem] leading-none' : 'text-[1.25rem] leading-tight')}>
        {value ?? <MissingValue reason={reasonWord(reason)} detail={reasonText(reason)} subject={typeof label === 'string' ? label : undefined} />}
      </dd>
      {value !== null && whisker ? <dd>{whisker}</dd> : null}
    </div>
  )
}

export function Fact({ label, children }: { label: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="min-w-0 space-y-1">
      <dt className="text-caption text-content-muted">{label}</dt>
      <dd className="text-body-sm text-content-primary">{children}</dd>
    </div>
  )
}

const FINDING_WORDS: Readonly<Record<DetailFinding['code'], string>> = {
  benchmark_days_missing: 'Benchmark days without a price',
  rows_dropped_before_training: 'Rows dropped before training',
  regime_suppressed_rows: 'Signals switched off by the market rule',
  regime_reduced_rows: 'Signals cut by the market rule',
}

function setting(values: Variant['values'], id: string): string | null {
  const v = values[id]
  if (v === undefined || v === null) return null
  try {
    paramById(id)
    return formatParam(id, v)
  } catch {
    return String(v)
  }
}

export function runParts({ results, variant: v, detail, evidence, ledger, holdOut = null, namedLimitHref = '#claim', checksHref = '' }: Props) {
  const d = detail.ok && detail.data.status === 'completed' ? detail.data : null
  const why = (key: string): string | null => (detail.ok ? (d ? d.unavailable[key] ?? null : 'test_purged') : 'detail_unread')
  const ev = evidence?.performance ?? null
  // The prediction block (finance-backend #153): a missing part keeps its place with its reason.
  const pred = d?.prediction ?? null
  const predWhy = (part: string): string => {
    if (!d) return why(part) ?? 'detail_unread'
    if (d.prediction === undefined) return 'prediction_not_served'
    if (d.prediction === null) return why('prediction') ?? 'not_recorded'
    return why(`prediction.${part}`) ?? 'not_recorded'
  }
  const benchmark = v.benchmarkSymbol ?? 'Benchmark'
  const dates = d?.dates ?? v.dates ?? results.dates ?? []
  const range = dates.length ? formatDayRange(dates[0], dates[dates.length - 1]) : null
  const deepest = d?.drawdownEpisodes?.[0]?.depth ?? null

  // Headline figures: the five, then Sharpe, before costs and cost drag.
  const worstFall = ev?.stats.worstFall ?? deepest
  const worstFallWhy = worstFall === null ? (ev?.unavailable.worstFall ?? why('drawdownEpisodes') ?? 'not_recorded') : undefined
  const benchmarkReturn = ev ? ev.stats.benchmarkReturn : null
  const benchmarkWhy = ev ? ev.unavailable.benchmarkReturn : 'latest_run_only'

  const series = d?.series ?? null
  const lines: TimelineLine[] = []
  if (series?.netEquity ?? v.series) lines.push({ name: 'After costs', series: (series?.netEquity ?? v.series)!, color: 'var(--text)', width: 2.2, end: pct(v.netReturn) ?? undefined })
  if (series?.grossEquity) lines.push({ name: 'Before costs', series: series.grossEquity, color: 'var(--text-muted)', dash: '1.5 2.5', width: 1.4, end: pct(v.grossReturn) ?? undefined })
  const benchLine = series?.benchmarkEquity ?? v.benchmarkSeries ?? results.benchmarkSeries
  if (benchLine) lines.push({ name: benchmark, series: benchLine, color: 'var(--text-muted)', dash: '5 3', width: 1.6, end: pct(benchmarkReturn) ?? undefined })

  const contributions = evidence?.contributions ?? []
  const cost = typeof v.values.cost === 'number' ? v.values.cost : null
  const slip = typeof v.values.slip === 'number' ? v.values.slip : null
  const exec = setting(v.values, 'exec')
  const horizon = setting(v.values, 'horizon')
  const detailFailed = !detail.ok ? detail.error : null

  // The envelope and guards (finance-backend #145). Older backends send neither; another plan gets null with a reason.
  const env = v.envelope ?? null
  const envWhy = (key: string): string => (env ? env.unavailable[key] ?? 'not_recorded' : v.unavailable.envelope ?? 'envelope_not_served')
  const guards = v.checks?.guards ?? null
  const guardsWhy = v.unavailable.checks ?? 'envelope_not_served'
  const failing = guards?.filter((g) => g.state === 'does_not_hold') ?? []
  const rowsIn = (block: string) => {
    const here = guardsIn(guards, block)
    return (
      <>
        <GuardWarning guards={here} checksHref={checksHref} />
        <CheckRows guards={here} source />
      </>
    )
  }
  const a = env?.assumptions ?? null
  const asked = env?.requestedPeriod ?? null
  const used = env?.effectivePeriod ?? null
  const usedRange = used?.start && used.end ? formatDayRange(used.start, used.end) : range
  const tradingDaysWhy = periodDaysWhy(env, v.unavailable) ?? 'not_recorded'
  const askedRange = asked?.start && asked.end ? formatDayRange(asked.start, asked.end) : null
  // The badge follows the period guard, not raw dates: warm-up, weekends and the label horizon always move
  // the dates. Only the sessions-based guard (definition v2, finance-backend #147) can say the run fell short.
  const periodGuard = guards?.find((g) => g.id === 'period_used_vs_asked') ?? null
  const differs = periodGuard?.scale === 'sessions' && periodGuard.state === 'does_not_hold'
  const costBps = a ? a.transactionCostBps : cost
  const slipBps = a ? a.slippageBps : slip
  const tradesAt = a?.executionMode ? (setting({ exec: a.executionMode }, 'exec') ?? a.executionMode) : exec
  const receipt = env?.receipt ?? null
  const cutoffDay = receipt?.datasetCutoff ?? evidence?.snapshot?.cutoff ?? null
  const cutoff = cutoffDay ? formatFullDay(cutoffDay) : null
  const cutoffWhy = env ? envWhy('receipt.datasetCutoff') : 'latest_run_only'
  const sha = receipt?.datasetSha256 ?? evidence?.snapshot?.datasetSha256 ?? null
  const trial = results.envelope?.ledger ?? null
  const trialWhy = (key: string) => results.envelope ? results.envelope.unavailable[key] ?? 'not_recorded' : results.unavailable.envelope ?? 'envelope_not_served'
  // Intervals, effective n and the chance line (finance-backend #148). Older backends send neither.
  const iv = v.intervals ?? null
  const ivWhy = v.unavailable.intervals ?? 'envelope_not_served'
  const chance = results.chanceLine ?? null
  const chanceWhy = results.unavailable.chanceLine ?? 'envelope_not_served'
  // Claim and stress checks (finance-backend B2.5) and stress (B2.4), on the variant detail. Older backends send neither.
  const families = d?.checkFamilies ?? null
  const familiesWhy = d ? (d.checkFamilies === undefined ? 'envelope_not_served' : why('checkFamilies') ?? 'not_recorded') : (why('checkFamilies') ?? 'detail_unread')
  // Founder decision 2026-12-07: the luck checks are judged on the scope with more trials; the page draws that scope's level.
  // The chip only when the counts differ: on a tie either scope gives the same level.
  const markedScope = markedHurdleScope(families)
  const hurdleScope = hurdleScopeOf(families)
  const stress = d?.stress ?? null
  const stressWhy = d ? (d.stress === undefined ? 'envelope_not_served' : why('stress') ?? 'not_recorded') : (why('stress') ?? 'detail_unread')
  // The signal test (kind K1, finance-backend B4.3): served by no route yet, so read only when the detail carries it.
  const signal = isSignalRun(env, d)
  const sig = d?.signalTest ?? null
  const skipped = signal ? notExercised(sig, env) : []
  const noModel = skipped.includes('prediction')
  const noPositions = skipped.includes('portfolio')
  const sigWhy = (part: string): string => {
    if (!d) return why(part) ?? 'detail_unread'
    if (d.signalTest === undefined) return 'envelope_not_served'
    if (d.signalTest === null) return why('signalTest') ?? 'not_recorded'
    return d.signalTest.unavailable[part] ?? 'not_recorded'
  }
  const basis = env?.returnBasis ?? v.returnBasis
  const sigBasis = priceBasisWords(sig?.method)
  const sigHorizons = sig ? (sig.staircase ?? sig.horizons ?? []).map((h) => h.horizonDays) : []

  const parts = {
    claimFacts: (
      <dl className="flex flex-wrap gap-x-8 gap-y-4" data-claim-strip="">
        {env ? (
          <Fact label="Period asked">
            {askedRange ? <span className="font-mono text-[13px]" data-period-asked="">{askedRange}</span> : <MissingValue variant="label" reason={reasonWord(envWhy('requestedPeriod.start'))} detail={reasonText(envWhy('requestedPeriod.start'))} subject="Period asked" />}
          </Fact>
        ) : null}
        <Fact label="Period used">
          {usedRange ? (
            <span className="inline-flex flex-wrap items-center gap-x-2 font-mono text-[13px]" data-period-used="">
              {usedRange}
              {used?.tradingDays ? (
                <span className="text-content-muted">{used.tradingDays.toLocaleString('en-US')} days</span>
              ) : (
                // FV-19: a missing day count is the mark with its reason, never a blank.
                <span className="inline-flex flex-wrap items-center gap-x-1.5 font-sans" data-period-days-missing="">
                  <MissingValue variant="label" reason={reasonWord(tradingDaysWhy)} subject="Days in the period used" />
                  {reasonText(tradingDaysWhy).startsWith(reasonWord(tradingDaysWhy)) ? null : <span className="text-caption text-content-muted">{reasonText(tradingDaysWhy)}</span>}
                </span>
              )}
              {differs ? (
                <Link href={`${checksHref}#${guardAnchor('period_used_vs_asked')}`} className="inline-flex items-center gap-1 font-sans text-caption text-content-primary underline decoration-dotted underline-offset-2" data-period-differs="">
                  <span aria-hidden="true" className="inline-block h-2 w-2 rotate-45 border-[1.5px] border-[var(--text)]" />
                  Not as asked
                </Link>
              ) : null}
            </span>
          ) : <MissingValue variant="label" reason={reasonWord(v.unavailable.dates ?? 'not_recorded')} subject="Period used" />}
        </Fact>
        {signal ? null : (
          <Fact label="Compared with">
            <span className="font-mono text-[13px]">
              {a?.benchmarkType === 'cash' ? 'Cash' : (a?.benchmarkSymbol ?? v.benchmarkSymbol) ?? <MissingValue variant="label" reason={reasonWord(v.unavailable.benchmarkSeries)} subject="Benchmark" />}
              {a?.benchmarkType && a.benchmarkType !== 'cash' ? <span className="font-sans text-content-muted"> · {a.benchmarkType === 'total_return' ? 'total return' : 'price'}</span> : null}
            </span>
          </Fact>
        )}
        <Fact label={<Term term={basis === 'total_return' ? 'Total return' : 'Price return'}>Return measured</Term>}>
          {basisLabel(basis)}
          {/* A signal test's price basis, from its served facts only (decision 7 of ENG-339). */}
          {signal && sigBasis ? <span className="text-content-muted" data-price-basis=""> · {sigBasis}</span> : null}
        </Fact>
        {noPositions ? null : <Fact label="Costs + slippage">
          {a?.costsEnabled === false ? (
            <span className="font-mono text-[13px]">Off</span>
          ) : (
            <span className="inline-flex items-center gap-1 font-mono text-[13px]">
              {costBps ?? <MissingValue reason={reasonWord(env ? envWhy('assumptions.transactionCostBps') : 'not_recorded')} subject="Costs" />} + {slipBps ?? <MissingValue reason={reasonWord(env ? envWhy('assumptions.slippageBps') : 'not_recorded')} subject="Slippage" />} bps
            </span>
          )}
        </Fact>}
        {noPositions ? null : <Fact label="Trades at">{tradesAt ?? <MissingValue variant="label" reason={reasonWord(env ? envWhy('assumptions.executionMode') : 'not_recorded')} subject="Trades at" />}</Fact>}
        {env && !noPositions ? (
          <Fact label="Idle cash">
            {a?.cashRate === 0 ? 'Earns nothing' : a?.cashRate != null ? <span className="font-mono text-[13px]">{a.cashRate}</span> : <MissingValue variant="label" reason={reasonWord(envWhy('assumptions.cashRate'))} detail={reasonText(envWhy('assumptions.cashRate'))} subject="Idle cash" />}
          </Fact>
        ) : null}
        {signal ? (
          <Fact label="Horizons">
            {sigHorizons.length ? <span className="font-mono text-[13px]" data-signal-horizons="">{sigHorizons.map(horizonWords).join(' · ')}</span> : <MissingValue variant="label" reason={reasonWord(sigWhy('horizons'))} detail={reasonText(sigWhy('horizons'))} subject="Horizons" />}
          </Fact>
        ) : (
          <Fact label="Horizon">{horizon ?? <MissingValue variant="label" reason={MISSING_REASON.notRecorded} subject="Horizon" />}</Fact>
        )}
        <Fact label={<Term term="Prices up to">Prices up to</Term>}>{cutoff ? <span className="font-mono text-[13px]">{cutoff}</span> : <MissingValue variant="label" reason={reasonWord(cutoffWhy)} detail={reasonText(cutoffWhy)} subject="Prices up to" />}</Fact>
        <Fact label="Stocks used">
          {evidence?.coverage ? (
            <span className="font-mono text-[13px]">
              {evidence.coverage.used} of {evidence.coverage.total}
              {evidence.coverage.left.length ? <span className="text-content-muted"> · left out {evidence.coverage.left.join(', ')}</span> : null}
            </span>
          ) : used?.entities ? (
            <span className="font-mono text-[13px]">{used.entities}</span>
          ) : <MissingValue variant="label" reason={reasonWord(env ? envWhy('effectivePeriod.entities') : 'latest_run_only')} detail={reasonText(env ? envWhy('effectivePeriod.entities') : 'latest_run_only')} subject="Stocks used" />}
        </Fact>
      </dl>
    ),
    notExercised: skipped.length ? <NotExercised layer={skipped.join(' ')} words={notExercisedWords(sig, skipped)} /> : null,
    checkStrip: (
      <div className="space-y-2 border-t border-[var(--line)] pt-4" data-run-checks="">
        <CheckStrip guards={guards} reason={guardsWhy} href={checksHref} families={families} familiesReason={familiesWhy} />
        {guards ? <CheckKey /> : null}
      </div>
    ),
    claimGuards: rowsIn('claim'),
    findings: d && d.findings.length ? (
      <ul className="flex flex-wrap gap-x-6 gap-y-2 border-t border-[var(--line)] pt-4 text-caption" data-findings="">
        {d.findings.map((f) => (
          <li key={f.code} className="inline-flex items-center gap-2">
            <span aria-hidden="true" className="inline-block h-2.5 w-2.5 rotate-45 border-[1.5px] border-[var(--text)]" />
            <span className="text-content-muted">{FINDING_WORDS[f.code]}</span>
            <span className="font-mono tabular-nums text-content-primary">{f.count.toLocaleString('en-US')}{f.of !== null ? ` of ${f.of.toLocaleString('en-US')}` : ''}</span>
          </li>
        ))}
      </ul>
    ) : null,
    envelopeFacts: env ? (
      <dl className="flex flex-wrap gap-x-8 gap-y-4" data-run-envelope="">
        <Fact label="Kind">{env.kind === 'signal_test' ? 'Signal test' : 'Strategy backtest'}{env.panelShape ? <span className="text-content-muted"> · {env.panelShape === 'basket' ? 'basket' : 'one stock, timed'}</span> : null}</Fact>
        <Fact label="Steps"><span className="font-mono text-[13px]">{env.layers.join(' · ')}</span></Fact>
      </dl>
    ) : null,
    settings: Object.keys(v.values).length ? (
      <Part name="Every setting">
        <dl className="grid grid-cols-2 gap-x-6 gap-y-2 sm:grid-cols-4" data-settings="">
          {Object.keys(v.values).sort().map((id) => (
            <div key={id} className="min-w-0">
              <dt className="truncate text-caption text-content-muted">{(() => { try { return paramById(id).label } catch { return id } })()}</dt>
              <dd className="break-words font-mono text-caption text-content-primary">{setting(v.values, id)}</dd>
            </div>
          ))}
        </dl>
      </Part>
    ) : null,
    outcomeAside: failing.length ? (
      <Link href={`${checksHref}#${guardAnchor(failing[0].id)}`} className="inline-flex min-h-6 items-center gap-1.5 text-content-primary underline underline-offset-2" data-outcome-guards="">
        <StateMark state="does_not_hold" />
        {failing.length === 1 ? '1 guard does not hold' : `${failing.length} guards do not hold`}
      </Link>
    ) : null,
    headline: (
      <dl className="grid grid-cols-2 gap-x-6 gap-y-4 sm:flex sm:flex-wrap sm:gap-x-10" data-headline="">
        <Stat label={<Term term="Return after costs">Return after costs</Term>} value={pct(v.netReturn)} reason={v.unavailable.netReturn} lead whisker={<Whisker estimate={iv?.netReturn} unit="pct" subject="Return after costs" />} />
        <Stat label={<Term term="Benchmark">{benchmark}</Term>} value={pct(benchmarkReturn)} reason={benchmarkWhy} />
        <Stat label={<Term term="Points ahead">Points ahead</Term>} value={v.excessPoints === null ? null : signed(v.excessPoints)} reason={v.unavailable.excessPoints} whisker={<Whisker estimate={iv?.excessPoints} unit="pts" subject="Points ahead" />} />
        <Stat label={<Term term="Worst fall">Worst fall</Term>} value={pct(worstFall)} reason={worstFallWhy} />
        <Stat label={<Term term="Gaining days">Gaining days</Term>} value={v.hitRate === null ? null : `${Math.round(v.hitRate * 100)}%`} reason={v.unavailable.hitRate} />
        <Stat label={<Term term="Sharpe">Sharpe</Term>} value={v.sharpe === null ? null : v.sharpe.toFixed(2)} reason={v.unavailable.sharpe} whisker={<Whisker estimate={iv?.sharpe} unit="ratio" subject="Sharpe" />} />
        <Stat label="Before costs" value={pct(v.grossReturn)} reason="not_recorded" />
        <Stat label="Cost drag" value={v.costDragPoints === null || v.costDragPoints === undefined ? null : `${signed(-Math.abs(v.costDragPoints))} pts`} reason="not_recorded" />
      </dl>
    ),
    sample: <SampleLine intervals={iv} reason={ivWhy} />,
    detailProblem: detailFailed ? <Problem error={detailFailed} surface="inline" /> : null,
    timeline: lines.length && dates.length ? (
      <RunTimeline
        dates={dates}
        lines={lines}
        drawdown={series?.drawdown ?? null}
        benchmarkDrawdown={benchLine ? { name: benchmark, series: fallFromHigh(benchLine) } : null}
        exposure={series?.grossExposure ?? null}
        label={`Growth after costs, before costs and of ${benchmark}, the fall below each high and gross exposure${range ? `, ${range}` : ''}`}
      />
    ) : (
      <Part name="Daily path" absent={v.unavailable.series ?? why('series.netEquity') ?? 'not_recorded'} />
    ),
    seriesAbsent: (
      <div className="grid gap-x-8 gap-y-3 sm:grid-cols-2">
        {series?.grossEquity ? null : <Part name="Before costs line" absent={why('series.grossEquity') ?? 'not_recorded'} />}
        {series?.drawdown ? null : <Part name="Below its last high" absent={why('series.drawdown') ?? 'not_recorded'} />}
        {series?.grossExposure ? null : <Part name="Gross exposure" absent={why('series.grossExposure') ?? 'not_recorded'} />}
      </div>
    ),
    outcomeChecks: <FamilyCheckRows checks={familyChecksIn(families, 'outcome')} pickedAfter={!!families?.claim.pickedAfterResults} />,
    // ENG-1000: a long-short run serves no same-exposure line, with its reason; it is not a part still to build.
    outcomeNotBuilt: d && sameExposureWithheld(d.unavailable)
      ? <Part name={`${benchmark} at the same exposure`} absent={sameExposureWithheld(d.unavailable)} />
      : <NotBuilt names={[`${benchmark} at the same exposure`]} />,
    ledger: (
      <dl className="flex flex-wrap gap-x-10 gap-y-4" data-ledger="">
        <Fact label={`This ${RUN.one}`}>
          {trial ? (
            trial.trialIndexInThesis !== null ? (
              // The index counts runs (tests) and never frees a number, so "of" shows only when the thesis lists that many.
              <span className="font-mono text-[13px]" data-trial-index="">Trial {trial.trialIndexInThesis}{ledger && trial.trialIndexInThesis <= ledger.of ? ` of ${ledger.of}` : ''} on this thesis</span>
            ) : <MissingValue variant="label" reason={reasonWord(trialWhy('ledger.trialIndexInThesis'))} detail={reasonText(trialWhy('ledger.trialIndexInThesis'))} subject="Trial on this thesis" />
          ) : ledger ? <span className="font-mono text-[13px]">{ledger.at} of {ledger.of} on this thesis</span> : <MissingValue variant="label" reason={MISSING_REASON.notKnown} subject="Runs on this thesis" />}
        </Fact>
        <Fact label="Variants tried in it"><span className="font-mono text-[13px]">{trial?.setSize ?? results.variants.length}</span></Fact>
        {trial ? (
          <>
            <Fact label="Variants on this thesis">
              {trial.thesis ? (
                <span className="font-mono text-[13px]" data-trials-thesis="">{distinctText(trial.thesis) ?? `${trial.thesis.completed} completed`}{searchedText(trial.thesis) ? <span data-trials-searched=""> · {searchedText(trial.thesis)}</span> : null}{trial.thesis.failed ? <span className="text-content-muted"> · {trial.thesis.failed} failed</span> : null}</span>
              ) : <MissingValue variant="label" reason={reasonWord(trialWhy('ledger.thesis'))} detail={reasonText(trialWhy('ledger.thesis'))} subject="Variants on this thesis" />}
            </Fact>
            <Fact label="Same stocks and rule">
              {trial.family ? (
                <span className="font-mono text-[13px]" data-trials-family="">{distinctText(trial.family) ?? `${trial.family.completed} completed`}{searchedText(trial.family) ? <span data-trials-searched=""> · {searchedText(trial.family)}</span> : null}{trial.family.failed ? <span className="text-content-muted"> · {trial.family.failed} failed</span> : null}</span>
              ) : <MissingValue variant="label" reason={reasonWord(trialWhy('ledger.family'))} detail={reasonText(trialWhy('ledger.family'))} subject="Same stocks and rule" />}
            </Fact>
          </>
        ) : null}
        {holdOut ? null : (
          <Fact label="Hold-out">
            <MissingValue variant="label" reason={results.holdOut.applied ? MISSING_REASON.notKnown : reasonWord(results.holdOut.reason)} detail={results.holdOut.applied ? null : 'No dates were kept aside.'} subject="Hold-out" />
          </Fact>
        )}
      </dl>
    ),
    holdOut: holdOut ? (
      <HoldOut h={results.holdOut} runId={results.id} variantId={v.id} set={results.variants.length > 1 || results.dimensions.length > 0} unit={holdOut.unit} kept={holdOut.kept} canOpen={holdOut.canOpen} publicStart={used?.start ?? dates[0] ?? null} claim={families?.claim ?? null} foldRecord={holdOut.foldRecord} paid={paidInRun(results.receipt)} />
    ) : null,
    ranges: iv ? (
      <Part name="Range of the outcome" note="90% of resampled paths">
        <RangeRows intervals={iv} rows={[['Return after costs', iv.netReturn, 'pct'], ['Points ahead', iv.excessPoints, 'pts'], ['Sharpe', iv.sharpe, 'ratio']]} />
      </Part>
    ) : (
      <Part name="Range of the outcome" absent={ivWhy} />
    ),
    chance: chance ? (
      <Part name="Best by chance">
        <div className="space-y-4" data-chance-line="">
          <ChanceRow scope={chance.thesis} name="On this thesis" sharpe={iv?.sharpe ?? null} line={chance} setsBar={markedScope === 'thesis'} searched={searchTrialsOf(trial?.thesis)} />
          <ChanceRow scope={chance.family} name="Same stocks and rule" sharpe={iv?.sharpe ?? null} line={chance} setsBar={markedScope === 'family'} searched={searchTrialsOf(trial?.family)} />
        </div>
      </Part>
    ) : (
      <Part name="Best by chance" absent={chanceWhy} />
    ),
    deflated: chance ? (
      <Part name={<Term term="Deflated Sharpe">Deflated Sharpe probability</Term>}>
        <div data-deflated-row="">
          <Probability scope={chance[hurdleScope]} />
        </div>
      </Part>
    ) : null,
    sureChecks: <FamilyCheckRows checks={familyChecksIn(families, 'sure')} pickedAfter={!!families?.claim.pickedAfterResults} />,
    judgedOn: families ? <JudgedOn family={families.claim} kept={families.claim.holdOutKept || results.holdOut.applied} /> : null,
    bootstrap: iv ? (
      <dl className="flex flex-wrap gap-x-8 gap-y-3" data-bootstrap="">
        <Fact label="Method"><span className="font-mono text-[13px]">stationary block bootstrap</span></Fact>
        <Fact label="Resamples"><span className="font-mono text-[13px]">{iv.resamples}</span></Fact>
        <Fact label="Mean block">
          {iv.meanBlockLengthDays !== null ? <span className="font-mono text-[13px]">{iv.meanBlockLengthDays} days · ⌈n<sup>1/3</sup>⌉</span> : <MissingValue variant="label" reason={reasonWord(iv.netReturn.intervalUnavailable ?? undefined)} detail={reasonText(iv.netReturn.intervalUnavailable ?? undefined)} subject="Mean block" />}
        </Fact>
        <Fact label="Seed"><span className="font-mono text-[13px]">{iv.seed}</span></Fact>
      </dl>
    ) : null,
    folds: pred?.folds?.length ? (
      <Part name="In and out of sample, per fold">
        <div className="space-y-3">
          <FoldPairs folds={pred.folds} />
          <BaseRates folds={pred.folds} />
        </div>
      </Part>
    ) : (
      <Part name="In and out of sample, per fold" absent={predWhy('folds')} />
    ),
    foldTable: pred?.folds?.length ? (
      <Part name="Folds">
        <FoldTable folds={pred.folds} />
      </Part>
    ) : null,
    years: d?.calendarYears ? (
      <Part name="Each calendar year" note="after costs, against the benchmark's year">
        <YearBars years={d.calendarYears} benchmark={benchmark} />
      </Part>
    ) : (
      <Part name="Each calendar year" absent={why('calendarYears') ?? 'not_recorded'} />
    ),
    months: d?.monthly?.length ? (
      <Part name="Every month">
        <MonthDots months={d.monthly} benchmark={benchmark} />
      </Part>
    ) : (
      <Part name="Every month" absent={why('monthly') ?? 'not_recorded'} />
    ),
    falls: d?.drawdownEpisodes ? (
      <Part name="Deepest falls">
        {d.drawdownEpisodes.length ? <Episodes rows={d.drawdownEpisodes} count={d.drawdownEpisodeCount} /> : <p className="text-caption text-content-muted">It never fell below a high.</p>}
      </Part>
    ) : (
      <Part name="Deepest falls" absent={why('drawdownEpisodes') ?? 'not_recorded'} />
    ),
    signalWhy: signal ? (
      <>
        {sig?.staircase?.length ? (
          <Part name="Return after each tenth of the input" note="tenths of each stock’s own past values">
            <Staircases block={sig} stairs={sig.staircase} />
          </Part>
        ) : (
          <Part name="Return after each tenth of the input" absent={sigWhy('staircase')} />
        )}
        {sig?.horizons?.length ? (
          <Part name="Rank IC by horizon" note={<Term term="Rank IC over time">over time, per stock</Term>}>
            <IcByHorizon block={sig} horizons={sig.horizons} />
          </Part>
        ) : (
          <Part name="Rank IC by horizon" absent={sigWhy('horizons')} />
        )}
        {sig?.horizons?.length ? (
          <Part name="Rank IC by stock">
            <IcByStock block={sig} horizons={sig.horizons} />
          </Part>
        ) : null}
        {sig ? <SignalRanges block={sig} /> : null}
        {sig?.staircase?.length ? (
          <Part name="Every step">
            <StepTables block={sig} stairs={sig.staircase} />
          </Part>
        ) : null}
        {sig?.method ? <Part name="How it was measured"><SignalMethod method={sig.method} /></Part> : <Part name="How it was measured" absent={sigWhy('method')} />}
      </>
    ) : null,
    contributions: contributions.length ? <Contributions rows={contributions} /> : <Part name="Which stocks drove it" absent={evidence ? evidence.unavailable.contributions ?? 'not_recorded' : 'latest_run_only'} />,
    drivers: pred?.importanceRanges?.length ? (
      <Part name="Inputs the model leaned on" note={`weight as ${sourceName(pred.importanceRanges[0].source)}`}>
        <Drivers rows={pred.importanceRanges} folds={pred.importanceFolds}  />
      </Part>
    ) : (
      <Part name="Inputs the model leaned on" absent={predWhy('importanceRanges')} />
    ),
    direction: pred?.importanceRanges?.length ? <Part name="Direction of each input" absent={predWhy('importanceSign')} /> : null,
    driverTable: pred?.importanceRanges?.length ? (
      <Part name="Input weights">
        <DriverTable rows={pred.importanceRanges} />
      </Part>
    ) : null,
    calibration: pred?.reliability ? (
      <Part name="Predicted against what happened" note="out-of-sample predictions only">
        <Calibration data={pred.reliability} />
      </Part>
    ) : (
      <Part name="Predicted against what happened" absent={predWhy('reliability')} />
    ),
    binTable: pred?.reliability ? (
      <Part name="Probability bins">
        <BinTable data={pred.reliability} />
      </Part>
    ) : null,
    // The leakage audit (finance-backend #152): values and counts, no state until each test has a threshold (B2.5).
    audit: d?.leakageAudit ? (
      <Part name="Tests that tried to break it">
        <AuditRows audit={d.leakageAudit} />
      </Part>
    ) : (
      <Part name="Tests that tried to break it" absent={d && d.leakageAudit === undefined ? 'envelope_not_served' : why('leakageAudit') ?? 'not_recorded'} />
    ),
    costYears: d?.calendarYears && d.calendarYears.some((y) => y.grossReturn !== null) ? (
      <Part name="Before and after costs, each year">
        <CostYears years={d.calendarYears} />
        {yearsCount(d) ? <p className="text-caption text-content-muted" data-years-count="">{yearsCount(d)}</p> : null}
      </Part>
    ) : (
      <Part name="Before and after costs, each year" absent={why('calendarYears.grossReturn') ?? why('calendarYears') ?? 'not_recorded'} />
    ),
    costGrid: d?.costGrid ? (
      <Part name="Return at other costs">
        <CostGrid rows={d.costGrid} assumed={{ cost, slip }} />
      </Part>
    ) : (
      <Part name="Return at other costs" absent={why('costGrid') ?? 'not_recorded'} />
    ),
    stress: stress ? (
      <Part name="Under stress" note="points ahead of the benchmark">
        <div className="grid gap-x-10 gap-y-6 lg:grid-cols-2">
          <StressSlope stress={stress} />
          <div className="space-y-5">
            <div className="space-y-1.5">
              <h4 className="text-caption text-content-muted">Break-even cost per trade</h4>
              <BreakEven stress={stress} />
            </div>
            <div className="space-y-1.5">
              <h4 className="text-caption text-content-muted">Each third of the period</h4>
              <Thirds stress={stress} />
            </div>
          </div>
        </div>
      </Part>
    ) : (
      <Part name="Under stress" absent={stressWhy} />
    ),
    tradeChecks: <FamilyCheckRows checks={familyChecksIn(families, 'trade')} pickedAfter={!!families?.claim.pickedAfterResults} />,
    unasked: families ? <Unasked family={families.stress} /> : null,
    tradeGuards: rowsIn('trade'),
    // A signal test has no benchmark; its facts are the lag, the past-only percentile and the separate windows (decision 6).
    dataFacts: signal ? <SignalDataFacts facts={signalDataFacts(sig, sigWhy)} /> : (
      <dl className="flex flex-wrap gap-x-8 gap-y-4" data-data-facts="">
        <Fact label="Benchmark days priced">
          {v.benchmarkDaysTotal !== null ? <span className="font-mono text-[13px]">{v.benchmarkDaysTotal - (v.benchmarkDaysMissing ?? 0)} of {v.benchmarkDaysTotal}</span> : <MissingValue variant="label" reason={reasonWord(v.unavailable.benchmarkSeries ?? 'benchmark_completeness_unknown')} subject="Benchmark days priced" />}
        </Fact>
      </dl>
    ),
    // Rows in and out of each filter before scoring (finance-backend #149). A signal test trains no model: no absent part.
    rowFilters: d?.rowsByFilter ? (
      <Part name="Rows dropped before scoring">
        <RowFilters rows={d.rowsByFilter} />
      </Part>
    ) : signal ? null : (
      <Part name="Rows dropped before scoring" absent={d && d.rowsByFilter === undefined ? 'envelope_not_served' : why('rowsByFilter') ?? 'not_recorded'} />
    ),
    // Measured → published → used → traded per input (frame L1; finance-backend #149). A strategy's track: not on a signal test.
    timing: signal ? null : d?.timing ? (
      <Part name="When each input was known">
        <div className="space-y-4">
          <TimingSummary timing={d.timing} />
          {d.timing.inputs?.length ? <TimingLines timing={d.timing} /> : <MissingValue variant="label" reason={reasonWord(d.timing.unavailable.inputs ?? 'not_recorded')} detail={reasonText(d.timing.unavailable.inputs ?? 'not_recorded')} subject="Inputs" />}
          <TimingContract timing={d.timing} />
          <TimingClocks timing={d.timing} />
        </div>
      </Part>
    ) : (
      <Part name="When each input was known" absent={d && d.timing === undefined ? 'envelope_not_served' : why('timing') ?? 'not_recorded'} />
    ),
    rowSteps: !(noModel && noPositions) ? (
      <div className="grid gap-x-8 gap-y-5 lg:grid-cols-2">
        {!noModel ? (d?.trainingRows ? <Part name="Rows at each step"><RowSteps rows={d.trainingRows} /></Part> : <Part name="Rows at each step" absent={why('trainingRows') ?? 'not_recorded'} />) : null}
        {noPositions ? null : d?.signalActions ? <Part name="Signals by rule"><SignalActions rows={d.signalActions} /></Part> : <Part name="Signals by rule" absent={why('signalActions') ?? 'not_recorded'} />}
      </div>
    ) : null,
    dataGuards: rowsIn('data'),
    // No delisting dates are served (B4.5 is parked): the named limit, never a count of zero.
    namedLimit: (
      <div data-named-limit="survivorship">
        <StatePrompt id="lab.run.universe-today" actions={(copy) => <Link href={namedLimitHref} className={buttonClass({ variant: 'secondary' })}>{copy.primary}</Link>} />
      </div>
    ),
    cost: <CostFacts receipt={results.receipt} reason={results.unavailable.receipt} stages={results.stageCounts ?? null} />,
    provenance: (
      <dl className="grid grid-cols-1 gap-x-8 gap-y-4 border-t border-[var(--line)] pt-4 sm:grid-cols-2 lg:grid-cols-3" data-provenance="">
        <Fact label="Data snapshot">
          {sha ? <CopyValue value={sha} label="data snapshot hash" /> : <MissingValue variant="label" reason={reasonWord(env ? envWhy('receipt.datasetSha256') : 'latest_run_only')} detail={reasonText(env ? envWhy('receipt.datasetSha256') : 'latest_run_only')} subject="Data snapshot" />}
        </Fact>
        <Fact label="Prices up to">
          {cutoffDay ? <CopyValue value={cutoffDay} label="price cutoff" /> : <MissingValue variant="label" reason={reasonWord(cutoffWhy)} detail={reasonText(cutoffWhy)} subject="Prices up to" />}
        </Fact>
        <Fact label="Settings hash">
          {receipt?.configHash ? <CopyValue value={receipt.configHash} label="settings hash" /> : <MissingValue variant="label" reason={reasonWord(envWhy(receipt ? 'receipt.configHash' : 'receipt'))} detail={reasonText(envWhy(receipt ? 'receipt.configHash' : 'receipt'))} subject="Settings hash" />}
        </Fact>
        <Fact label="Seed">
          {receipt?.seed != null ? <CopyValue value={String(receipt.seed)} label="seed" /> : <MissingValue variant="label" reason={reasonWord(envWhy(receipt ? 'receipt.seed' : 'receipt'))} detail={reasonText(envWhy(receipt ? 'receipt.seed' : 'receipt'))} subject="Seed" />}
        </Fact>
        {receiptEngines(receipt?.engineShas ?? null, noPositions).map(({ id: repo, name }) => {
          const value = receipt?.engineShas?.[repo] ?? null
          const why = envWhy(!receipt ? 'receipt' : receipt.engineShas ? `receipt.engineShas.${repo}` : 'receipt.engineShas')
          return (
            <Fact key={repo} label={name}>
              {value ? <CopyValue value={value} label={`${name} commit`} /> : <MissingValue variant="label" reason={reasonWord(why)} detail={reasonText(why)} subject={name} />}
            </Fact>
          )
        })}
        <Fact label="Variant"><span className="font-mono text-[13px]">{v.id}</span></Fact>
      </dl>
    ),
    everyHash: receipt ? (
      <Part name="Every hash">
        <dl className="grid grid-cols-1 gap-x-8 gap-y-3 sm:grid-cols-2" data-receipt-full="">
          {([['Definition hash', receipt.definitionHash, 'definitionHash'], ['Execution settings hash', receipt.executionConfigHash, 'executionConfigHash'], ['Lab code commit', receipt.backendCodeSha, 'backendCodeSha'], ['Listings revision', receipt.lifecycleRevision, 'lifecycleRevision']] as const).map(([name, value, key]) => (
            <Fact key={key} label={name}>
              {value ? <CopyValue value={value} label={name.toLowerCase()} /> : <MissingValue variant="label" reason={reasonWord(envWhy(`receipt.${key}`))} detail={reasonText(envWhy(`receipt.${key}`))} subject={name} />}
            </Fact>
          ))}
        </dl>
      </Part>
    ) : null,
    receiptGuards: rowsIn('receipt'),
  }
  return { parts, signal, noModel, noPositions, skipped, sig }
}

export type RunParts = ReturnType<typeof runParts>['parts']

/**
 * The eight blocks, in order (frame §4.3): the signal-test view of the run page, which keeps
 * this layout (FO-4 restructures the strategy report into tabs from the same parts).
 */
export default function RunBlocks(props: Props) {
  const { parts: P, signal, noModel, noPositions } = runParts(props)
  const d = props.detail.ok && props.detail.data.status === 'completed' ? props.detail.data : null
  return (
    <div className="space-y-5">
      {/* 1 */}
      <Block id="claim" n={1} title={BLOCKS[0][1]}>
        {P.claimFacts}
        {P.notExercised}
        {P.checkStrip}
        {P.claimGuards}
        {P.findings}
        {P.envelopeFacts}
        {P.settings}
      </Block>

      {/* 2 */}
      <Block id="outcome" n={2} title={BLOCKS[1][1]} aside={P.outcomeAside}>
        {noPositions ? <NotExercised layer="portfolio" words={layerWords('portfolio')} /> : <>
        {P.headline}
        {P.sample}
        {P.detailProblem}
        {P.timeline}
        {P.seriesAbsent}
        {P.outcomeChecks}
        {P.outcomeNotBuilt}
        </>}
      </Block>

      {/* 3 */}
      <Block id="sure" n={3} title={BLOCKS[2][1]}>
        {P.ledger}
        {P.holdOut}
        {P.ranges}
        {P.chance}
        {P.deflated}
        {P.sureChecks}
        {P.judgedOn}
        {P.bootstrap}
        {P.folds}
        {P.foldTable}
      </Block>

      {/* 4 */}
      <Block id="when" n={4} title={BLOCKS[3][1]}>
        {P.years}
        {P.months}
        {P.falls}
        <NotBuilt names={['market conditions']} />
      </Block>

      {/* 5 */}
      <Block id="why" n={5} title={BLOCKS[4][1]}>
        {P.signalWhy}
        {noModel ? <NotExercised layer="prediction" words={layerWords('prediction')} /> : <>
        {P.contributions}
        {P.drivers}
        {P.direction}
        {P.driverTable}
        {P.calibration}
        {P.binTable}
        {P.audit}
        </>}
        {signal ? null : <NotBuilt names={['score by horizon', 'share of the best days']} />}
      </Block>

      {/* 6 */}
      <Block id="trade" n={6} title={BLOCKS[5][1]}>
        {noPositions ? <NotExercised layer="portfolio" words={layerWords('portfolio')} /> : <>
        {P.costYears}
        {P.costGrid}
        {P.stress}
        {P.tradeChecks}
        {P.unasked}
        {P.tradeGuards}
        </>}
      </Block>

      {/* 7 */}
      <Block id="data" n={7} title={BLOCKS[6][1]}>
        {P.dataFacts}
        {P.rowFilters}
        {P.timing}
        {P.rowSteps}
        {P.dataGuards}
        {P.namedLimit}
        <NotBuilt names={['stocks with data each day']} />
      </Block>

      {/* 8 */}
      <Block id="receipt" n={8} title={BLOCKS[7][1]}>
        {P.cost}
        {P.provenance}
        {P.everyHash}
        {P.receiptGuards}
        <NotBuilt names={['steps behind it']} />
      </Block>
      {(d?.blocks ?? []).filter((b) => !isKnownBlock(b)).map((b, i) => <GenericBlock key={b.id} block={b} n={BLOCKS.length + 1 + i} />)}
    </div>
  )
}

/* ---------- a block this site has no drawing for (K-architecture §2.10, N-decisions FO-0) ---------- */

function CellValue({ value, subject }: { value: Cell; subject: string }) {
  if (value === null) return <MissingValue reason={MISSING_REASON.notReported} subject={subject} />
  if (typeof value === 'boolean') return <>{value ? 'Yes' : 'No'}</>
  return <span className={typeof value === 'number' ? 'font-mono tabular-nums' : undefined}>{typeof value === 'number' ? value.toLocaleString('en-US', { maximumFractionDigits: 4 }) : value}</span>
}

/** A served block with an id this page does not know: its values as a generic table, never a failed page. */
export function GenericBlock({ block, n }: { block: ResultBlock; n: number }) {
  const id = `block-${block.id.replaceAll('.', '-')}`
  const title = keyLabel(block.id)
  if (block.state === 'locked') {
    // At its full size, the structure without values (FV-37); the block's data is not sent.
    return (
      <Block id={id} n={n} title={title}>
        <div className="space-y-2" data-generic-block={block.id} data-block-state="locked">
          <Tag>Locked · plan</Tag>
          <LockedBody structure={LOCKED_STRUCTURE[block.id] ?? null} reason={block.reason ? reasonText(block.reason) : null} />
        </div>
      </Block>
    )
  }
  if (block.state !== 'ok') {
    return (
      <Block id={id} n={n} title={title}>
        <p className="flex flex-wrap items-center gap-2 text-caption text-content-muted" data-generic-block={block.id} data-block-state={block.state}>
          {block.state === 'not_applicable' ? 'Does not apply' : <MissingValue variant="label" reason={reasonWord(block.reason ?? undefined)} detail={reasonText(block.reason ?? undefined)} subject={title} />}
        </p>
      </Block>
    )
  }
  return (
    <Block id={id} n={n} title={title}>
      <GenericTableView block={block} />
    </Block>
  )
}

/** A served block's values as tables, for an id this site has no drawing for. */
export function GenericTableView({ block }: { block: ResultBlock }) {
  const title = keyLabel(block.id)
  const table = genericTable(block.data)
  return (
      <div className="space-y-6" data-generic-block={block.id} data-block-state="ok">
        {table.metrics.length ? (
          <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-3">
            {table.metrics.map((m) => <Fact key={m.label} label={m.label}><CellValue value={m.value} subject={m.label} /></Fact>)}
          </dl>
        ) : null}
        {table.tables.map((t) => (
          <Part key={t.label} name={t.label}>
            <TableShell>
              <TableBase>
                <TableHead>
                  <tr>{t.columns.map((c) => <TableHeaderCell key={c}>{c}</TableHeaderCell>)}</tr>
                </TableHead>
                <TableBody>
                  {t.rows.map((row, r) => (
                    <TableRow key={r} index={r} hover={false}>
                      {row.map((value, c) => <TableCell key={c} className="py-2"><CellValue value={value} subject={t.columns[c]} /></TableCell>)}
                    </TableRow>
                  ))}
                </TableBody>
              </TableBase>
            </TableShell>
          </Part>
        ))}
        {!table.metrics.length && !table.tables.length ? <MissingValue variant="label" reason={MISSING_REASON.notReported} subject={title} /> : null}
      </div>
  )
}

/**
 * A failed guard as an inline PromptPanel warning in the block whose evidence answers it,
 * above its rows (model-lab-checks §3). Same words for every reader; the action jumps to the row.
 */
export function GuardWarning({ guards, checksHref = '' }: { guards: readonly GuardCheck[]; checksHref?: string }) {
  const failing = guards.filter((g) => g.state === 'does_not_hold')
  if (!failing.length) return null
  const names = failing.map((g) => GUARD_WORDS[g.id].question)
  return (
    <div data-guard-warning={failing.map((g) => g.id).join(' ')}>
      <StatePrompt
        id={failing.length === 1 ? 'lab.run.guard-fails' : 'lab.run.guards-fail'}
        params={failing.length === 1 ? { name: names[0] } : { count: failing.length, list: names.join(', ') }}
        actions={(copy) => <Link href={`${checksHref}#${guardAnchor(failing[0].id)}`} className={buttonClass({ variant: 'secondary', size: 'sm' })}>{copy.primary}</Link>}
      />
    </div>
  )
}

/** Where claims were judged: the test periods; with no hold-out kept, it says so (§3.5 rule 8). */
function JudgedOn({ family, kept }: { family: CheckFamily; kept: boolean }) {
  if (!family.checks.length) return null
  return <p className="text-caption text-content-muted" data-judged-on="">{kept ? 'Claims judged on the test periods.' : 'Claims judged on the test periods; no hold-out was kept.'}</p>
}

/** Stress checks this run did not ask for, and those that do not apply to it, each in one line. */
function Unasked({ family }: { family: CheckFamily }) {
  const name = (id: string) => FAMILY_CHECK_WORDS[id as FamilyCheckId]?.question ?? null
  const asked = family.notRequested.map(name).filter((x): x is string => x !== null)
  const off = family.doesNotApply.filter((x) => name(x.id) !== null)
  if (!asked.length && !off.length) return null
  return (
    <div className="space-y-1 text-caption text-content-muted" data-stress-unasked="">
      {asked.length ? <p data-not-requested="">Not asked for: {asked.join(' · ')}</p> : null}
      {off.map((x) => <p key={x.id} data-does-not-apply={x.id}>Does not apply: {name(x.id)}. {reasonText(x.reason)}</p>)}
    </div>
  )
}

/** What the run cost: the served total, its quote lines on one scale, and the work it counted. */
function CostFacts({ receipt, reason, stages }: { receipt: Quote | null; reason: string | undefined; stages: StageCounts | null }) {
  if (!receipt) return <Part name="Cost" absent={reason ?? 'not_recorded'} />
  const distinct = stages ?? readStageCounts(receipt.stageCounts)
  const unit = (x: number) => `${x.toFixed(1)} ${x.toFixed(1) === '1.0' ? receipt.unit.one : receipt.unit.many}`
  return (
    <div className="grid gap-6 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]" data-cost="">
      <div className="space-y-3">
        <dl><Fact label="Cost"><span className="font-mono text-[13px]">{unit(receipt.total)}</span></Fact></dl>
        {receipt.lines.length ? <CostLines receipt={receipt} /> : null}
      </div>
      <WorkCounts receipt={receipt} distinct={distinct} />
    </div>
  )
}
