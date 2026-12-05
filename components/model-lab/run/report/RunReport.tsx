import Link from 'next/link'
import DepthSwitch from '@/components/model-lab/DepthSwitch'
import SetResults from '@/components/model-lab/SetResults'
import StatePrompt from '@/components/ui/StatePrompt'
import MissingValue from '@/components/ui/MissingValue'
import { buttonClass } from '@/components/ui/Button'
import BlockFrame from '../../frame/BlockFrame'
import FamilyMark from '../../frame/FamilyMark'
import LabTabs from '../../frame/LabTabs'
import PageFrame from '../../frame/PageFrame'
import { Tag, signed } from '../../ui'
import { Term } from '../../Glossary'
import KeepVariant from '../KeepVariant'
import SetView from '../SetView'
import { CheckRows, FamilyCheckRows } from '../Checks'
import { TimingSummary } from '../breakit'
import { GenericTableView, GuardWarning, runParts } from '../RunBlocks'
import { BenchmarkRows, EpisodeTable, RegimeRows, SeedRows } from './ContextBlocks'
import RunRail from '../../results/RunRail'
import RunPanel, { TickerChips, type PanelRow } from '../../results/RunPanel'
import { ChecksCard, CostsCard, HeadlineBarsView, ReturnChart, WorstFallCard } from '../../results/OverviewBlocks'
import { BaseRateLine, CheckList, StressView } from '../../results/ChecksBlocks'
import { EveryVariant, KeptCard, PickLuck, SettingDots, SettingGridView } from '../../results/SetBlocks'
import { GlyphKey, KeptRing } from '../../results/marks'
import { BeingBuiltCell } from '@/components/ui/BeingBuilt'
import type { RunIndexItem } from '@/lib/model-lab/run-index'
import { costBar, headlineBars, holdUpLines, luckLines, settingGrid, settingText, stressBars, tally, worstFall } from '@/lib/model-lab/results-view'
import { optionText, UNIVERSE_OPTIONS } from '@/lib/model-lab/thesis-sentence'
import type { Loaded } from '@/lib/model-lab/context'
import type { Capabilities } from '@/lib/model-lab/capabilities'
import type { TestResults, ThesisDetail, ThesisEvidence, Variant, VariantDetail, Viewer } from '@/lib/model-lab/contract'
import type { Depth } from '@/lib/model-lab/params'
import { labHref } from '@/lib/model-lab/ia'
import { LOCKED_STRUCTURE } from '@/lib/model-lab/frame'
import { guardCount, guardsHold } from '@/lib/model-lab/guards'
import { basisLabel, keptVariantId, reasonText, reasonWord } from '@/lib/model-lab/results'
import { PICKED_AFTER_RESULTS_LINE } from '@/lib/model-lab/checks'
import { jobEntry, jobMeasure, reportBlocks, reportHref, reportTabs, TAB_LABEL, type ReportTab, type ResolvedBlock } from '@/lib/model-lab/run-report'
import { formatDayRange, formatMonth } from '@/lib/format-date'
import { cn } from '@/lib/utils'

/*
 * The run report (FO-4; boards RunReport, RunReport-Checks, RunSet, ResultBlocks): one run of
 * one job in three tabs, each an address. Overview: the job's headline measure, its return over
 * time, and one frame per block the job lists, a short reading each, opened in full by address
 * (`?block=`). Checks: the guards and the keep rule, the claim and stress checks, luck, other
 * seeds, the hold-out, the placebo and leakage tests and what was tested. Variants (a set): the
 * set view and its results. Every block is drawn in one of four states by `BlockFrame`.
 */

/** The thesis's family, from the "who" of its sentence: the hue of its mark (FV-35). */
const FAMILY_OF_WHO: Readonly<Record<string, string>> = { momentum: 'Momentum', lowvol: 'Volatility', value: 'Value', quality: 'Quality', growth: 'Growth', liquid: 'Liquidity' }

/** Checks drawn as rows with a scale: they need the full width to keep their labels on a line. */
const WIDE_CHECKS: ReadonlySet<string> = new Set(['honesty.checks', 'honesty.check_families', 'honesty.envelope'])

/** The Checks tab reads guards first, then the claims, the ranges, luck, the hold-out, the break-it tests and what was tested. */
const CHECK_ORDER = ['honesty.checks', 'honesty.check_families', 'honesty.intervals', 'honesty.chance_line', 'honesty.seed_variance', 'honesty.hold_out', 'honesty.leakage_audit', 'honesty.envelope']
const checkPlace = (id: string) => (CHECK_ORDER.includes(id) ? CHECK_ORDER.indexOf(id) : CHECK_ORDER.length - 1)

type Props = Readonly<{
  results: TestResults
  variant: Variant
  /** How the variant was chosen: a single run's one variant, the address, the set's kept or base one. */
  chosen: 'single' | 'asked' | 'kept' | 'base'
  detail: Loaded<VariantDetail>
  evidence: ThesisEvidence | null
  thesis: ThesisDetail | null
  capabilities: Capabilities | null
  viewer: Viewer
  depth: Depth
  holdOut: boolean
  tab: ReportTab
  block: string | null
  title: string
  ledger: Readonly<{ at: number; of: number }> | null
  /** The thesis's runs of this job, from one read of the run index; null when it is not served. */
  runs: readonly RunIndexItem[] | null
}>

export default function RunReport(props: Props) {
  const { results: r, variant: v, chosen, detail, evidence, thesis, capabilities, viewer, depth, tab, block, title } = props
  const isSet = chosen !== 'single'
  const keptId = keptVariantId(r)
  const variantParam = chosen === 'asked' ? v.id : null
  const href = (t: ReportTab, b: string | null = null) => reportHref(r.id, { tab: t, variant: variantParam, block: b })
  const common = { results: r, variant: v, detail, evidence, ledger: props.ledger, holdOut: props.holdOut ? { kept: keptId === v.id } : null, namedLimitHref: `${href('details')}#what-was-tested`, checksHref: href('details') }
  // The lead reads at the chosen depth; a block opened in full shows its deeper parts too.
  const { parts: P, noPositions } = runParts({ ...common, depth })
  const { parts: D } = runParts({ ...common, depth: depth === 'guided' ? 'advanced' : depth })
  const d = detail.ok && detail.data.status === 'completed' ? detail.data : null
  const detailMissing = detail.ok ? (d ? null : 'test_purged') : 'detail_unread'
  const groups = reportBlocks(capabilities, { results: r, variant: v, detail: d, detailMissing, holdOutOffered: props.holdOut, ledger: props.ledger, contributions: evidence?.contributions?.length ?? 0 }, viewer.plan)
  const job = r.job ?? v.job ?? null
  const entry = jobEntry(capabilities, job)
  const benchmark = v.benchmarkSymbol
  const measure = jobMeasure(job, benchmark)
  const family = thesis ? FAMILY_OF_WHO[thesis.summary.sentence.who] ?? null : null
  const guards = v.checks?.guards ?? null
  const families = d?.checkFamilies ?? null
  const own = evidence && evidence.testId === r.id ? evidence : null

  const tabs = reportTabs().map((t) => ({ key: t, label: TAB_LABEL[t], href: href(t) }))
  const opened = tab === 'details' && block ? [...groups.overview, ...groups.checks].find((b) => b.id === block) ?? null : null

  /* ---------- each block's full content and its short reading ---------- */

  const full = (b: ResolvedBlock): React.ReactNode => {
    if (!b.known) return b.served ? <GenericTableView block={b.served} /> : null
    switch (b.id) {
      case 'outcome.drawdowns':
        return D.falls
      case 'outcome.periods':
        return <div className="space-y-6">{D.years}{D.months}</div>
      case 'outcome.named_episodes':
        return d?.namedEpisodes ? <EpisodeTable block={d.namedEpisodes} benchmark={benchmark ?? 'Benchmark'} /> : null
      case 'tradability.costs':
        return <div className="space-y-6">{D.costYears}{D.costGrid}</div>
      case 'tradability.stress':
        return <div className="space-y-6">{D.stress}{D.tradeChecks}{D.unasked}{D.tradeGuards}</div>
      case 'context.regimes':
        return d?.regimes ? <RegimeRows block={d.regimes} benchmark={benchmark ?? 'Benchmark'} /> : null
      case 'context.benchmarks':
        return d?.benchmarks ? <BenchmarkRows block={d.benchmarks} /> : null
      case 'prediction.calibration':
        return <div className="space-y-6">{D.calibration}{D.binTable}</div>
      case 'why.importance':
        return <div className="space-y-6">{D.contributions}{D.drivers}{D.direction}{D.driverTable}</div>
      case 'data.folds':
        return <div className="space-y-6">{D.folds}{D.foldTable}{D.rowFilters}{D.rowSteps}</div>
      case 'data.timing':
        return <div className="space-y-6">{D.timing}{D.dataFacts}{D.dataGuards}</div>
      default:
        return b.served ? <GenericTableView block={b.served} /> : null
    }
  }

  const reading = (b: ResolvedBlock): React.ReactNode => {
    const big = (text: string, note?: string | null, value?: number) => (
      <p className="space-y-1">
        <span className={cn('block font-mono text-2xl tabular-nums', value !== undefined && value < 0 ? 'text-[var(--down)]' : 'text-content-primary')}>{text}</span>
        {note ? <span className="block text-caption text-content-muted">{note}</span> : null}
      </p>
    )
    switch (b.id) {
      case 'outcome.drawdowns': {
        const deepest = d?.drawdownEpisodes?.[0]?.depth ?? null
        return deepest === null ? <p className="text-caption text-content-muted">It never fell below a high.</p> : big(`${signed(-Math.abs(deepest))}%`, 'Deepest fall below a high', -Math.abs(deepest))
      }
      case 'outcome.periods': {
        const years = d?.calendarYears ?? []
        const judged = years.filter((y) => y.excessPoints !== null)
        if (judged.length) return big(`${judged.filter((y) => (y.excessPoints ?? 0) > 0).length} of ${judged.length}`, `Years ahead of ${benchmark ?? 'the benchmark'}`)
        return big(`${years.filter((y) => (y.netReturn ?? 0) > 0).length} of ${years.length}`, 'Years that gained')
      }
      case 'outcome.named_episodes':
        return d?.namedEpisodes ? big(`${d.namedEpisodes.covered} of ${d.namedEpisodes.episodes.length}`, 'Episodes in this run’s dates') : null
      case 'tradability.costs':
        return v.costDragPoints === null || v.costDragPoints === undefined ? null : big(`${signed(-Math.abs(v.costDragPoints))} pts`, 'Costs over the period', -Math.abs(v.costDragPoints))
      case 'tradability.stress': {
        const x2 = d?.stress?.scenarios.find((s) => s.scenario === 'costs_x2')?.excessPoints ?? null
        return x2 === null ? null : big(`${signed(x2)} pts`, 'Ahead with costs doubled', x2)
      }
      case 'context.regimes': {
        const rough = d?.regimes?.regimes.find((x) => x.regime === 'high')
        return rough?.netReturn != null ? big(`${signed(rough.netReturn)}%`, `In rough markets, ${rough.days} days`, rough.netReturn) : null
      }
      case 'context.benchmarks':
        return d?.benchmarks ? big(`${d.benchmarks.series.length}`, 'Benchmarks over the same days') : null
      case 'prediction.calibration':
        return d?.prediction?.reliability ? big(d.prediction.reliability.count.toLocaleString('en-US'), 'Out-of-sample predictions') : null
      case 'why.importance': {
        const top = d?.prediction?.importanceRanges?.[0]
        if (top) return <p className="space-y-1"><span className="block font-mono text-body-sm text-content-primary">{top.feature}</span><span className="block text-caption text-content-muted">Weighed most</span></p>
        // Without the model's importance, the stock that added most still reads (served apart).
        const lead = [...(evidence?.contributions ?? [])].sort((x, y) => y.contributionPoints - x.contributionPoints)[0]
        return lead ? <p className="space-y-1" data-top-contribution=""><span className="block font-mono text-body-sm text-content-primary">{lead.ticker}</span><span className="block text-caption text-content-muted">Added most</span></p> : null
      }
      case 'data.folds':
        return d?.prediction?.folds?.length ? big(`${d.prediction.folds.length}`, 'Folds tested in turn') : null
      case 'data.timing':
        return d?.timing ? <TimingSummary timing={d.timing} /> : null
      default:
        return null
    }
  }

  const frame = (b: ResolvedBlock, body: React.ReactNode, opts: Readonly<{ level?: 2 | 3; aside?: React.ReactNode; className?: string; id?: string }> = {}) => (
    <div key={b.id} id={opts.id} data-result-block={b.id} className={cn('min-w-0', opts.className)}>
      <BlockFrame title={b.title} state={b.state} reason={b.reason} tag={b.tag ?? undefined} plan={b.capability?.plan} structure={LOCKED_STRUCTURE[b.id]} level={opts.level ?? 3} aside={opts.aside} className="h-full">
        {body}
      </BlockFrame>
    </div>
  )

  /* ---------- the board's parts ---------- */

  const isSingle = !isSet
  const plan = viewer.plan
  const internal = plan === 'internal'
  const benchName = benchmark ?? 'Benchmark'
  const indexRow = props.runs?.find((i) => i.testId === r.id) ?? null
  const stress = d?.stress ?? null
  const bars = headlineBars(v, d, isSingle ? indexRow?.numbers.benchmarkReturn : null)
  const fall = worstFall(d) ?? (isSingle && indexRow?.numbers.worstFall != null ? -Math.abs(indexRow.numbers.worstFall) : null)
  const fallMissing = fall === null ? { word: reasonWord(detailMissing ?? 'not_recorded'), detail: reasonText(detailMissing ?? 'not_recorded') } : null
  const cost = costBar(stress)
  const costMissing = cost ? null : { word: reasonWord(stress?.breakEven.reason ?? detailMissing ?? 'not_recorded'), detail: reasonText(stress?.breakEven.reason ?? detailMissing ?? 'not_recorded') }
  const holdUp = holdUpLines(families, stress)
  const holdTally = tally(holdUp)
  const familiesBlock = groups.checks.find((b) => b.id === 'honesty.check_families') ?? null
  const chanceBlock = groups.checks.find((b) => b.id === 'honesty.chance_line') ?? null
  const holdOutBlock = groups.checks.find((b) => b.id === 'honesty.hold_out') ?? null
  const luckLocked = !internal || chanceBlock?.state === 'locked'
  const luck = internal ? luckLines(families, r, stress) : null
  const value = v[measure.key]
  const headline = value === null ? null : measure.unit === 'pts' ? `${signed(value)} pts` : measure.unit === 'pct' ? `${signed(value)}%` : `${Math.round(value * 100)}%`
  const dates = d?.dates ?? v.dates ?? r.dates ?? []
  const period = dates.length ? formatDayRange(dates[0], dates[dates.length - 1]) : null
  const runSeries = d?.series?.netEquity ?? v.series
  const benchSeries = d?.series?.benchmarkEquity ?? v.benchmarkSeries ?? r.benchmarkSeries
  const n = r.variants.length
  const failed = r.failedVariants?.length ?? 0
  const short = (id: string) => id.replace(/^v0*/, 'v')

  /* ---------- the tabs ---------- */

  const overview = (
    <div className="space-y-4" data-report-overview="">
      {noPositions ? null : (
        <div data-result-block="outcome.headline" className="min-w-0" {...{ 'data-block-state': lead_state(groups) }}>
          <section aria-label={measure.title} className="rounded-md border border-[var(--line)] bg-[var(--surface)] px-6 py-5" data-board-element="run.headline">
            <div className="flex flex-wrap items-baseline justify-between gap-3">
              <h2 className="text-card-title text-content-primary">{measure.title}</h2>
              {entry ? <span className="text-caption text-content-secondary">{entry.question}</span> : null}
            </div>
            <div className="mt-3 grid gap-6 md:grid-cols-[minmax(0,16.5rem)_minmax(0,1fr)] md:items-center">
              <div className="space-y-2">
                <p className={cn('font-mono text-[3rem] leading-none tabular-nums', measure.unit !== 'share' && value !== null && value < 0 ? 'text-[var(--down)]' : measure.unit !== 'share' && value !== null && value > 0 ? 'text-[var(--up)]' : 'text-content-primary')} data-job-measure={measure.key}>
                  {headline ?? <MissingValue variant="label" reason={reasonWord(v.unavailable[measure.key])} detail={reasonText(v.unavailable[measure.key])} subject={measure.label} />}
                </p>
                <p className="text-caption text-content-secondary"><Term term={measure.key === 'excessPoints' ? 'Points ahead' : measure.key === 'hitRate' ? 'Gaining days' : 'Return after costs'}>After costs</Term>{period ? <span className="font-mono"> · {period}</span> : null}</p>
              </div>
              <HeadlineBarsView bars={bars} benchmark={benchName} family={family} />
            </div>
          </section>
        </div>
      )}
      {noPositions ? null : <div data-result-block="outcome.equity" className="min-w-0"><ReturnChart dates={dates} run={runSeries} benchmark={benchSeries} benchmarkName={benchName} family={family} /></div>}
      {P.detailProblem}
      <div className="grid gap-4 md:grid-cols-3" data-report-cards="">
        <div data-result-block="outcome.drawdowns" className="min-w-0"><WorstFallCard fall={fall} missing={fallMissing} benchmark={benchName} family={family} href={href('falls')} /></div>
        <div data-result-block="tradability.costs" className="min-w-0"><CostsCard bar={cost} missing={costMissing} href={href('costs')} /></div>
        <div data-result-block="checks-summary" className="min-w-0"><ChecksCard pickedAfter={!!families?.claim.pickedAfterResults} lines={families ? holdUp : null} locked={familiesBlock?.state === 'locked'} luck={luck} luckLocked={luckLocked} href={href('checks')} /></div>
      </div>
    </div>
  )

  const tabFrames = (ids: readonly string[]) => (
    <div className="space-y-4">
      {ids.map((id) => groups.overview.find((b) => b.id === id)).filter((b): b is ResolvedBlock => !!b).map((b) => frame(b, full(b) ?? reading(b), { level: 2 }))}
    </div>
  )
  const falls = tabFrames(['outcome.drawdowns', 'outcome.periods'])
  const costs = tabFrames(['tradability.costs', 'tradability.stress'])

  const rigor = families?.policy.rigor ?? null
  const checks = (
    <div className="space-y-4" data-report-checks="">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
        <p className="flex items-baseline gap-3">
          {families ? <span className="font-mono text-[1.75rem] tabular-nums text-content-primary" data-checks-tally="">{`${holdTally.holds} of ${holdTally.total}`}</span> : null}
          <span className="text-body-sm text-content-secondary" data-keep-rule="">{families ? `hold${rigor ? ` at ${rigor} rigor` : ''}` : guards ? guardCount(guards) : 'Checks were not run.'}</span>
        </p>
        <GlyphKey />
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        {familiesBlock ? frame(familiesBlock, families ? (
          <div>
            <CheckList lines={holdUp} label="Does it hold up?" />
            <BaseRateLine benchmark={benchName} />
            <div className="mt-3 space-y-1">
              {families.claim.pickedAfterResults ? <p className="text-caption text-content-primary" data-picked-after-line="">{PICKED_AFTER_RESULTS_LINE}</p> : null}
              {P.judgedOn}
            </div>
          </div>
        ) : null) : null}
        <div className="min-w-0"><StressView bars={stressBars(stress)} benchmark={benchName} /></div>
        {chanceBlock ? frame(chanceBlock, luck ? <CheckList lines={luck} label="Could it be luck?" /> : null) : null}
        {holdOutBlock ? frame(holdOutBlock, <div className="space-y-4">{P.ledger}{P.holdOut}</div>) : null}
      </div>
    </div>
  )

  const checkBody = (b: ResolvedBlock): React.ReactNode => {
    switch (b.id) {
      case 'honesty.checks':
        return guards ? <div className="space-y-3"><GuardWarning guards={guards} checksHref={href('details')} /><CheckRows guards={guards} source={depth !== 'guided'} /></div> : null
      case 'honesty.check_families':
        return families ? (
          <div className="space-y-4">
            <FamilyCheckRows checks={families.claim.checks} pickedAfter={!!families.claim.pickedAfterResults} />
            <FamilyCheckRows checks={families.stress.checks} />
            {P.judgedOn}
            {P.unasked}
          </div>
        ) : null
      case 'honesty.intervals':
        return <div className="space-y-3">{P.ranges}{P.sample}</div>
      case 'honesty.chance_line':
        return <div className="space-y-4">{P.chance}{P.deflated}{P.bootstrap}</div>
      case 'honesty.seed_variance':
        return d?.seedVariance ? <SeedRows block={d.seedVariance} /> : null
      case 'honesty.hold_out':
        return <div className="space-y-4">{P.ledger}{P.holdOut}</div>
      case 'honesty.leakage_audit':
        return P.audit
      case 'honesty.envelope':
        return <div className="space-y-5">{P.claimFacts}{P.findings}{P.envelopeFacts}{P.settings}{P.namedLimit}{P.cost}{P.provenance}{P.everyHash}</div>
      default:
        return b.served ? <GenericTableView block={b.served} /> : null
    }
  }

  const onOwnTab = new Set(['outcome.drawdowns', 'outcome.periods', 'tradability.costs', 'tradability.stress'])
  const details = opened ? (
    <div className="space-y-4">
      <Link href={href('details')} className="inline-flex min-h-6 items-center text-label-sm text-[var(--color-accent)] underline underline-offset-2" data-back-to-overview="">Back to details</Link>
      {frame(opened, opened.place === 'checks' ? checkBody(opened) : full(opened), { level: 2 })}
    </div>
  ) : (
    <div className="space-y-4" data-report-details="">
      {/* A set's every variant with its range, and its honest results: kept from the earlier report, so nothing is lost. */}
      {isSet ? <div className="space-y-4" data-set-record=""><SetView results={r} depth={depth} /><SetResults results={r} /></div> : null}
      {/* Every headline figure with its 90% range and n, then the return in full: before and after costs, on its log axis, with the sample it rests on. */}
      {noPositions ? null : frame({ ...groups.lead.find((x) => x.id === 'outcome.headline')!, title: 'Headline figures' }, P.headline, { level: 2 })}
      {noPositions ? null : frame(groups.lead.find((x) => x.id === 'outcome.equity')!, <div className="space-y-4">{P.timeline}{P.sample}</div>, { level: 2 })}
      <div className="grid gap-4 sm:grid-cols-2" data-report-cards="">
        {groups.overview.filter((b) => !onOwnTab.has(b.id)).map((b) => frame(b, reading(b) ?? (b.served ? <GenericTableView block={b.served} /> : <MissingValue variant="label" reason={reasonWord('not_drawn')} detail={reasonText('not_drawn')} subject={b.title} />), {
          aside: b.state === 'ok' && full(b) !== null ? <Link href={href('details', b.id)} aria-label={`Open ${b.title}`} className="inline-flex min-h-6 items-center text-label-sm text-content-primary underline underline-offset-2">Open</Link> : null,
        }))}
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        {/* The full record of every check block: the Checks tab is the board's summary of the same served rows. */}
        <div className="lg:col-span-2" data-result-block="checks-summary">{P.checkStrip}</div>
        {[...groups.checks].sort((x, y) => checkPlace(x.id) - checkPlace(y.id)).map((b) => frame(b, checkBody(b), { className: WIDE_CHECKS.has(b.id) ? 'lg:col-span-2' : undefined, id: b.id === 'honesty.envelope' ? 'what-was-tested' : undefined }))}
      </div>
    </div>
  )

  /* ---------- the frame: thesis bar, rail, tabs, panel ---------- */

  const assets = thesis?.summary.assets ?? []
  const universe = thesis ? (thesis.summary.sentence.universe === 'picks' ? `My list · ${assets.length} ${assets.length === 1 ? 'stock' : 'stocks'}` : optionText(UNIVERSE_OPTIONS, thesis.summary.sentence.universe)) : null
  const sentence = (
    <span className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
      {family ? <FamilyMark family={family} className="items-start [&>span:last-child]:whitespace-normal [&>span:first-child]:mt-[0.45em]">{r.statement}</FamilyMark> : <span>{r.statement}</span>}
      <span className="flex flex-wrap gap-2">
        {entry ? <span data-job={entry.id}><Tag className="h-auto py-0.5 text-caption"><span className="mr-1.5 text-content-muted">Job</span>{entry.name}</Tag></span> : null}
        {universe ? <span data-universe-chip=""><Tag className="h-auto py-0.5 text-caption">{universe}</Tag></span> : null}
      </span>
    </span>
  )

  const keptHere = keptId !== null
  const variantLine = isSet ? (
    <span className="inline-flex items-center gap-2 text-caption text-content-secondary" data-report-variant={v.id} data-variant-chosen={chosen}>
      {keptId === v.id ? <KeptRing /> : null}
      {`Variant ${short(v.id).slice(1)} of ${n}${keptId === v.id ? ' kept' : chosen === 'base' ? ', none kept' : ''}`}
      {chosen === 'asked' ? <span className="text-content-primary" data-variant-values="">{`· ${r.dimensions.map((dim) => `${dim.label} ${dim.labels[dim.values.findIndex((x) => x === v.values[dim.id])] ?? v.values[dim.id]}`).join(', ')}`}</span> : null}
      {chosen === 'asked' ? (
        <Link href={reportHref(r.id, { tab: 'variants' })} className="inline-flex min-h-6 items-center text-label-sm text-[var(--color-accent)] underline underline-offset-2" data-back-to-set="">Back to set</Link>
      ) : null}
    </span>
  ) : (
    <span className="text-caption text-content-secondary" data-run-kind="">Single run</span>
  )
  const actions = (
    <div className="flex min-w-0 max-w-[calc(100vw-2rem)] flex-wrap items-center gap-x-4 gap-y-2" data-report-actions="">
      {variantLine}
      <DepthSwitch depth={depth} lab={viewer.role === 'admin'} />
    </div>
  )

  const runCost = indexRow?.cost ?? thesis?.tests.find((t) => t.id === r.id)?.cost ?? null
  const fact = (id: string) => settingText(v.values, id)
  const missingFact = (subject: string) => <MissingValue variant="mark" reason="Not recorded" subject={subject} />
  const sharedRows: PanelRow[] = [
    { key: 'model', label: 'Model', value: fact('model') ?? missingFact('Model') },
    { key: 'horizon', label: 'Horizon', value: fact('horizon') ?? missingFact('Horizon') },
    { key: 'history', label: 'Learns from', value: fact('history') ?? missingFact('Learns from') },
    { key: 'features', label: 'Features', value: <BeingBuiltCell subject="Features" width={88} height={18} /> },
  ]
  const costRow: PanelRow = { key: 'cost', label: 'Cost', value: <span className="font-mono">{runCost === null ? missingFact('Cost') : `${runCost.toFixed(2)} coins`}</span> }
  const runRows: PanelRow[] = [
    { key: 'job', label: 'Job', value: entry?.name ?? missingFact('Job') },
    { key: 'stocks', label: 'Stocks', value: universe ?? missingFact('Stocks'), below: assets.length ? <TickerChips tickers={assets} /> : undefined },
    ...sharedRows,
    { key: 'variants', label: 'Variants', value: isSet ? `${n}${keptHere ? ` · ${short(keptId!)} kept` : ''}` : '1', below: isSet ? <p className="text-right text-caption text-content-secondary" data-run-kind="">{`Set of ${r.variants.length} variants · ${basisLabel(r.variants[0]?.returnBasis)}`}</p> : undefined },
    { key: 'days', label: 'Test days', value: <span className="whitespace-nowrap font-mono">{dates.length ? `${formatMonth(dates[0])} – ${formatMonth(dates[dates.length - 1])}` : missingFact('Test days')}</span> },
    costRow,
  ]
  const setRows: PanelRow[] = [
    ...r.dimensions.map((dim) => ({ key: `dim-${dim.id}`, label: dim.label, value: <span className="font-mono">{dim.labels.join(' · ')}</span> })),
    ...sharedRows.filter((row) => !r.dimensions.some((dim) => dim.id === row.key)),
    { key: 'finished', label: 'Finished', value: <span className="font-mono">{`${n} of ${n + failed}`}</span> },
    costRow,
  ]
  const panelActions = (setPage: boolean) => (
    <>
      {setPage ? (
        <Link href={reportHref(r.id, { variant: v.id })} className={buttonClass({ variant: 'primary', size: 'md' })} data-open-variant="">{`Open ${short(v.id)}`}</Link>
      ) : (
        <Link href={labHref.testAgain(r.id)} className={buttonClass({ variant: 'primary', size: 'md' })} data-test-again="">Test again</Link>
      )}
      <Link href={labHref.compare({ testId: r.id, variantId: v.id })} className={buttonClass({ variant: 'secondary', size: 'md' })} data-compare-entry="">Compare</Link>
      {internal ? <KeepVariant testId={r.id} variantId={v.id} guardsHold={guardsHold(guards)} kept={keptId === v.id} checksHref={href('details')} /> : null}
    </>
  )

  const rail = <RunRail items={props.runs} currentId={r.id} jobName={entry?.name ?? null} thesisId={r.thesisId} />
  const tabRow = (
    <div className="flex items-end justify-between gap-4 border-b border-[var(--line)]">
      <LabTabs items={tabs} activeKey={tab === 'variants' ? 'overview' : tab} label="Run report" className="border-b-0" />
      {isSet ? <Link href={reportHref(r.id, { tab: 'variants' })} className="mb-2 shrink-0 text-body-sm text-content-primary underline-offset-2 hover:underline" data-variants-link="">{`${n} variants`}</Link> : null}
    </div>
  )

  const variantsPage = tab === 'variants' && isSet
  const body = variantsPage ? (
    <div className="space-y-4" data-report-variants="">
      <KeptCard results={r} variant={v} kept={keptId === v.id} keptAt={r.kept?.keptAt ?? null} fall={worstFall(d)} pickedAfter={r.setResults ? r.setResults.keptPickedAfterResults : null} />
      <SettingGridView grid={settingGrid(r)} results={r} keptId={keptId} benchmark={benchName} family={family} href={(id) => reportHref(r.id, { variant: id })} />
      <div className="grid gap-4 lg:grid-cols-2 lg:items-start">
        <EveryVariant />
        <SettingDots results={r} family={family} />
      </div>
      <PickLuck set={r.setResults ?? null} locked={!internal} reason={internal ? null : reasonText('internal_plan_required')} />
    </div>
  ) : (
    <div className="space-y-4">
      {tabRow}
      {own?.staleDays ? (
        <StatePrompt id="lab.run.stale" params={{ count: `${own.staleDays} ${own.staleDays === 1 ? 'day' : 'days'}` }} actions={(copy) => <Link href={labHref.testAgain(r.id)} className={buttonClass({ variant: 'secondary', size: 'sm' })}>{copy.primary}</Link>} />
      ) : null}
      {tab === 'checks' ? checks : tab === 'falls' ? falls : tab === 'costs' ? costs : tab === 'details' ? details : overview}
    </div>
  )

  const pageTitle = variantsPage ? `${n} variants` : title
  const steps = variantsPage
    ? [{ label: r.statement, href: labHref.thesis(r.thesisId) }, { label: title, href: reportHref(r.id) }, { label: 'Variants' }]
    : [{ label: r.statement, href: labHref.thesis(r.thesisId) }, { label: title }]

  return (
    <div data-run-report={tab}>
      <PageFrame title={pageTitle} path={{ steps }} actions={variantsPage ? undefined : actions} sentence={sentence}>
        <div className="grid min-w-0 gap-5 xl:grid-cols-[12rem_minmax(0,1fr)_17.5rem] xl:items-start">
          <div className="order-3 min-w-0 xl:order-1">{rail}</div>
          <div className="order-1 min-w-0 xl:order-2">{body}</div>
          <RunPanel className="order-2 xl:order-3" title={variantsPage ? 'This set' : 'This run'} rows={variantsPage ? setRows : runRows} actions={panelActions(variantsPage)} element={variantsPage ? 'variants.panel' : 'run.panel'} />
        </div>
      </PageFrame>
    </div>
  )
}

/** The headline frame's state: the lead block's own. */
function lead_state(groups: Readonly<Record<string, readonly ResolvedBlock[]>>): string {
  return groups.lead.find((b) => b.id === 'outcome.headline')?.state ?? 'ok'
}
