import Link from 'next/link'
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
import { GenericTableView, GuardWarning, runParts } from '../RunBlocks'
import RunRail from '../../results/RunRail'
import RunPanel, { TickerChips, type PanelRow } from '../../results/RunPanel'
import { ChecksCard, CostsCard, HeadlineBarsView, ReturnChart, WorstFallCard } from '../../results/OverviewBlocks'
import { BaseRateLine, CheckList, GuardList, HoldOutBoard, StressView } from '../../results/ChecksBlocks'
import { LeakageAuditView, TimingView } from '../../results/DataChecks'
import Fold from '../../results/Fold'
import HashTarget from '../../results/HashTarget'
import { EveryVariant, KeptCard, PickLuck, SettingDots, SettingGridView } from '../../results/SetBlocks'
import { GlyphKey, KeptRing } from '../../results/marks'
import BeingBuilt, { BeingBuiltCell } from '@/components/ui/BeingBuilt'
import type { RunIndexItem } from '@/lib/model-lab/run-index'
import { baseRateView, costBar, headlineBars, holdUpLines, luckLines, settingGrid, settingText, stressBars, tally, worstFall } from '@/lib/model-lab/results-view'
import { optionText, UNIVERSE_OPTIONS } from '@/lib/model-lab/thesis-sentence'
import type { Loaded } from '@/lib/model-lab/context'
import type { Capabilities } from '@/lib/model-lab/capabilities'
import type { TestResults, ThesisDetail, ThesisEvidence, Variant, VariantDetail, Viewer } from '@/lib/model-lab/contract'
import { labHref } from '@/lib/model-lab/ia'
import { LOCKED_STRUCTURE, familyColor, type LockedStructure } from '@/lib/model-lab/frame'
import { GUARD_WORDS, guardCount, guardsHold } from '@/lib/model-lab/guards'
import { basisLabel, keptVariantId, reasonText, reasonWord } from '@/lib/model-lab/results'
import { PICKED_AFTER_RESULTS_LINE } from '@/lib/model-lab/checks'
import { blockTitle, jobEntry, jobMeasure, readReportTab, reportBlocks, reportHref, reportLayout, reportTabs, type ReportTab, type ResolvedBlock } from '@/lib/model-lab/run-report'
import { boardElement } from '@/lib/model-lab/board-elements'
import { formatDayRange, formatMonth } from '@/lib/format-date'
import { cn } from '@/lib/utils'

/*
 * The run report (FO-4; boards RunReport, RunReport-Checks, RunSet, ResultBlocks): one run of
 * one job in tabs, each an address. As ResultBlocks rules, the Overview draws the job's first
 * two blocks, with a card for every other tab; every other block the boards draw is its own tab,
 * generated from the job's block list; Checks draws the claims, stress, luck and the hold-out,
 * then the guards that gate a keep. A set's variants are their own page (RunSet). Every block
 * is drawn in one of four states by `BlockFrame`; what is not served stands as "Being built".
 */

/** The thesis's family, from the "who" of its sentence: the hue of its mark (FV-35). */
const FAMILY_OF_WHO: Readonly<Record<string, string>> = { momentum: 'Momentum', lowvol: 'Volatility', value: 'Value', quality: 'Quality', growth: 'Growth', liquid: 'Liquidity' }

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
  holdOut: boolean
  /** The tab asked for in the address; one the job does not have opens the Overview. */
  tab: ReportTab
  title: string
  ledger: Readonly<{ at: number; of: number }> | null
  /** The thesis's runs of this job, from one read of the run index; null when it is not served. */
  runs: readonly RunIndexItem[] | null
}>

/** Locked guards keep the guard v1 questions (fixed words, never values) as a compact grid. */
const GUARD_SHAPE: LockedStructure = { columns: Object.values(GUARD_WORDS).map((g) => g.question) }

export default function RunReport(props: Props) {
  const { results: r, variant: v, chosen, detail, evidence, thesis, capabilities, viewer, title } = props
  const isSet = chosen !== 'single'
  const keptId = keptVariantId(r)
  const variantParam = chosen === 'asked' ? v.id : null
  const href = (t: ReportTab) => reportHref(r.id, { tab: t, variant: variantParam })
  const internal = viewer.plan === 'internal'
  // Opening the hold-out is the internal plan's (finance-backend MINIMUM_PLAN `hold_out_open`).
  const common = { results: r, variant: v, detail, evidence, ledger: props.ledger, holdOut: props.holdOut ? { kept: keptId === v.id, canOpen: internal, foldRecord: true } : null, namedLimitHref: `${href('checks')}#guards`, checksHref: href('checks') }
  // One reading for every reader: no depth modes (FV-32, FV-38). Every part is drawn.
  const { parts: P, noPositions } = runParts(common)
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

  const all = [...groups.lead, ...groups.overview, ...groups.checks, ...groups.variants]
  const byId = new Map(all.map((b) => [b.id, b]))
  const layout = reportLayout(all, job)
  const tab = props.tab === 'variants' && isSet ? 'variants' : readReportTab(props.tab, isSet, layout)
  const tabs = reportTabs(layout).map((t) => ({ ...t, href: href(t.key) }))
  const blockTab = layout.tabs.find((t) => t.key === tab) ?? null

  /* ---------- each block's full content and its short reading ---------- */

  /** A board block's full content on its own tab; a block the page has no drawing for reads as its served table. */
  const full = (b: ResolvedBlock): React.ReactNode => {
    if (b.known && b.id === 'outcome.drawdowns') return P.falls
    if (b.known && b.id === 'tradability.costs') return <div className="space-y-6">{P.costYears}{P.costGrid}</div>
    if (b.id === 'outcome.equity') return noPositions ? null : <ReturnChart dates={dates} run={runSeries} benchmark={benchSeries} benchmarkName={benchName} family={family} />
    return b.served ? <GenericTableView block={b.served} /> : null
  }

  const frame = (b: ResolvedBlock, body: React.ReactNode, opts: Readonly<{ level?: 2 | 3; aside?: React.ReactNode; className?: string; id?: string; element?: string; structure?: LockedStructure }> = {}) => (
    <div key={b.id} id={opts.id} data-result-block={b.id} className={cn('min-w-0', opts.className)} {...(opts.element ? boardElement(opts.element) : {})}>
      <BlockFrame title={b.title} state={b.state} reason={b.reason} tag={b.tag ?? undefined} plan={b.capability?.plan} structure={opts.structure ?? LOCKED_STRUCTURE[b.id]} level={opts.level ?? 3} aside={opts.aside} className="h-full">
        {body}
      </BlockFrame>
    </div>
  )

  /* ---------- the board's parts ---------- */

  const isSingle = !isSet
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

  const headlineSection = (
    <div key="outcome.headline" data-result-block="outcome.headline" className="min-w-0" data-block-state={byId.get('outcome.headline')?.state ?? 'ok'}>
      <section aria-label={measure.title} className="rounded-md border border-[var(--line)] bg-[var(--surface)] px-5 py-5 sm:px-6" {...boardElement('run.headline')}>
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <h2 className="text-card-title text-content-primary">{measure.title}</h2>
          {entry ? <span className="text-caption text-content-secondary">{entry.question}</span> : null}
        </div>
        <div className="mt-3 grid gap-4 sm:gap-6 md:grid-cols-[minmax(0,16.5rem)_minmax(0,1fr)] md:items-center">
          <div className="space-y-2">
            <p className={cn('font-mono text-[2.5rem] leading-none tabular-nums sm:text-[3rem]', measure.unit !== 'share' && value !== null && value < 0 ? 'text-[var(--down)]' : measure.unit !== 'share' && value !== null && value > 0 ? 'text-[var(--up)]' : 'text-content-primary')} data-job-measure={measure.key}>
              {headline ?? <MissingValue variant="label" reason={reasonWord(v.unavailable[measure.key])} detail={reasonText(v.unavailable[measure.key])} subject={measure.label} />}
            </p>
            <p className="text-caption text-content-secondary"><Term term={measure.key === 'excessPoints' ? 'Points ahead' : measure.key === 'hitRate' ? 'Gaining days' : 'Return after costs'}>After costs</Term>{period ? <span className="font-mono"> · {period}</span> : null}</p>
          </div>
          <HeadlineBarsView bars={bars} benchmark={benchName} family={family} />
        </div>
      </section>
    </div>
  )

  /**
   * A board block the job does not list, or one served with nothing to draw yet, keeps its place
   * at full size as "Being built" (the board's "Not yet" in an available job).
   */
  const placed = (id: string): React.ReactNode => {
    const b = byId.get(id)
    const body = b ? full(b) : null
    if (b && (body !== null || b.state !== 'ok')) return frame(b, body, { level: 2 })
    return <div key={id} data-result-block={id} className="min-w-0"><BeingBuilt size="block" height={240} label={blockTitle(id)} headingLevel="h2">The chart named above, drawn for this run.</BeingBuilt></div>
  }

  /** One Overview block: the headline and the return chart as the board draws them, any other block in its frame. */
  const overviewBlock = (id: string): React.ReactNode => {
    if (id === 'outcome.headline') return noPositions ? null : headlineSection
    if (id === 'outcome.equity') return noPositions ? null : <div key={id} data-result-block="outcome.equity" className="min-w-0"><ReturnChart dates={dates} run={runSeries} benchmark={benchSeries} benchmarkName={benchName} family={family} /></div>
    return placed(id)
  }

  /** One card per other tab, as the board's three: Worst fall, Trades and costs, Checks. */
  const card = (t: Readonly<{ key: string; blockId: string; label: string }>): React.ReactNode => {
    const b = byId.get(t.blockId)
    if (!b) return null
    if (b.id === 'outcome.drawdowns') return <div key={b.id} data-result-block={b.id} className="min-w-0"><WorstFallCard fall={fall} missing={fallMissing} benchmark={benchName} family={family} href={href(t.key)} /></div>
    if (b.id === 'tradability.costs') return <div key={b.id} data-result-block={b.id} className="min-w-0"><CostsCard bar={cost} missing={costMissing} href={href(t.key)} /></div>
    return frame(b, null, { aside: <Link href={href(t.key)} aria-label={`Open ${b.title}`} className="inline-flex min-h-6 items-center text-label-sm text-content-primary underline underline-offset-2">Open</Link> })
  }

  const overview = (
    <div className="space-y-4" data-report-overview="">
      {layout.overview.map(overviewBlock)}
      {P.detailProblem}
      {/* On a phone the cards repeat the tab row above them, so they fold behind one line. */}
      <Fold summary={reportTabs(layout).slice(1).map((t) => t.label).join(' · ')} from="md">
        <div className="grid gap-4 md:grid-cols-3" data-report-cards="">
          {layout.tabs.map(card)}
          {layout.checks ? <div data-result-block="checks-summary" className="min-w-0"><ChecksCard pickedAfter={!!families?.claim.pickedAfterResults} reason={d ? d.unavailable.checkFamilies ?? null : 'detail_unread'} lines={families ? holdUp : null} locked={familiesBlock?.state === 'locked'} luck={luck} luckLocked={luckLocked} href={href('checks')} /></div> : null}
        </div>
      </Fold>
    </div>
  )

  /** A block's own tab: the block in full, in its frame. */
  const blockPage = (blockId: string): React.ReactNode => {
    return <div className="space-y-4" data-report-block-tab={blockId}>{placed(blockId)}</div>
  }

  const rigor = families?.policy.rigor ?? null
  const guardsBlock = groups.checks.find((b) => b.id === 'honesty.checks') ?? null
  const auditBlock = groups.checks.find((b) => b.id === 'honesty.leakage_audit') ?? null
  const timingBlock = groups.checks.find((b) => b.id === 'data.timing') ?? null
  const accent = familyColor(family)
  /**
   * The data story beside the guards (FV-38): served, the block in full; served null, its frame
   * with the reason (or locked with its shape); not served by this backend, "Being built" at its
   * final size. Each keeps its board height from 768 px in every state (board-elements.ts).
   */
  const dataBlock = (b: ResolvedBlock | null, element: string, served: unknown, minHeight: string, placeholder: (b: ResolvedBlock) => React.ReactNode, body: () => React.ReactNode): React.ReactNode => {
    if (!b) return null
    if (b.state === 'ok' && served) return frame(b, body(), { element, className: minHeight })
    if (d && served === undefined && b.state !== 'locked') {
      return <div key={b.id} data-result-block={b.id} className="min-w-0">{placeholder(b)}</div>
    }
    return frame(b, null, { element, className: minHeight })
  }
  const checks = (
    <div className="space-y-3 md:space-y-4" data-report-checks="">
      <HashTarget />
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
        <p className="flex items-baseline gap-3">
          {families ? <span className="font-mono text-[1.75rem] tabular-nums text-content-primary" data-checks-tally="">{`${holdTally.holds} of ${holdTally.total}`}</span> : null}
          <span className="text-body-sm text-content-secondary" data-keep-rule="">{families ? `hold${rigor ? ` at ${rigor} rigor` : ''}` : guards ? guardCount(guards) : 'Checks were not run.'}</span>
        </p>
        <GlyphKey />
      </div>
      <div className="grid gap-3 md:grid-cols-2 md:gap-4">
        {familiesBlock ? frame(familiesBlock, families ? (
          <div>
            <CheckList lines={holdUp} label="Does it hold up?" />
            <BaseRateLine benchmark={benchName} horizon={settingText(v.values, 'horizon')} view={baseRateView(d ?? null)} />
            <div className="mt-3 space-y-1">
              {families.claim.pickedAfterResults ? <p className="text-caption text-content-primary" data-picked-after-line="">{PICKED_AFTER_RESULTS_LINE}</p> : null}
              {P.judgedOn}
            </div>
          </div>
        ) : null, { element: 'checks.hold-up', className: 'grid md:min-h-[426px]' }) : null}
        <Fold summary={['Under stress', chanceBlock ? 'Could it be luck?' : null, holdOutBlock ? 'Hold-out' : null].filter(Boolean).join(' · ')} from="md" contents>
          <StressView bars={stressBars(stress)} benchmark={benchName} />
          {chanceBlock ? frame(chanceBlock, luck ? <CheckList lines={luck} label="Could it be luck?" /> : null, { element: 'checks.luck', className: 'grid md:min-h-[275px]' }) : null}
          {holdOutBlock ? frame(holdOutBlock, <HoldOutBoard holdOut={r.holdOut} served={props.holdOut ? P.holdOut : null} />, { element: 'checks.hold-out', className: 'grid md:min-h-[275px]' }) : null}
        </Fold>
      </div>
      {/* The guards gate a keep and the thesis page links each one here; the board leaves them out, so they stand last. */}
      {guardsBlock ? frame(guardsBlock, guards ? <div className="space-y-3"><GuardWarning guards={guards} checksHref={href('checks')} /><GuardList guards={guards} /></div> : null, { id: 'guards', structure: GUARD_SHAPE }) : null}
    </div>
  )

  /*
   * "Leakage and timing" (FV-38): what tried to break the result and when each input was known,
   * each block at its full size, beside Checks as its own tab (the Checks page has no room for
   * them within its FV-35 length).
   */
  const dataStory = (
    <div className="space-y-3 md:space-y-4" data-report-data="">
      <HashTarget />
      {dataBlock(auditBlock, 'data.leakage-audit', d?.leakageAudit, 'grid md:min-h-[200px]', (b) => (
        <BeingBuilt size="block" height={200} label={b.title} headingLevel="h3" element="data.leakage-audit">Each test breaks the data on purpose; a real result should fall apart under them.</BeingBuilt>
      ), () => <LeakageAuditView audit={d!.leakageAudit!} accent={accent} />)}
      {dataBlock(timingBlock, 'data.timing', d?.timing, 'grid md:min-h-[360px]', (b) => (
        <BeingBuilt size="block" height={360} label={b.title} headingLevel="h3" element="data.timing">When each input was measured, used and traded.</BeingBuilt>
      ), () => <TimingView timing={d!.timing!} accent={accent} />)}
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
    // One sentence that wraps as text, not three narrow columns, so a phone keeps it to two lines (FV-35).
    <span className="block text-caption leading-4 text-content-secondary" data-report-variant={v.id} data-variant-chosen={chosen}>
      {keptId === v.id ? <KeptRing className="mr-2 align-[-1px]" /> : null}
      <span className="whitespace-nowrap">{`Variant ${short(v.id).slice(1)} of ${n}${keptId === v.id ? ' kept' : chosen === 'base' ? ', none kept' : ''}`}</span>
      {chosen === 'asked' ? <span className="ml-2 text-content-primary" data-variant-values="">{`· ${r.dimensions.map((dim) => `${dim.label} ${dim.labels[dim.values.findIndex((x) => x === v.values[dim.id])] ?? v.values[dim.id]}`).join(', ')}`}</span> : null}
      {chosen === 'asked' ? (
        <Link href={reportHref(r.id, { tab: 'variants' })} className="-my-1 ml-3 inline-block whitespace-nowrap py-1 text-label-sm leading-4 text-[var(--color-accent)] underline underline-offset-2" data-back-to-set="">Back to set</Link>
      ) : null}
    </span>
  ) : (
    <span className="text-caption text-content-secondary" data-run-kind="">Single run</span>
  )
  const actions = (
    <div className="flex min-w-0 max-w-[calc(100vw-2rem)] flex-wrap items-center gap-x-4 gap-y-2" data-report-actions="">
      {variantLine}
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
      {internal ? <KeepVariant testId={r.id} variantId={v.id} guardsHold={guardsHold(guards)} kept={keptId === v.id} checksHref={href('checks')} /> : null}
    </>
  )

  const rail = <RunRail items={props.runs} currentId={r.id} jobName={entry?.name ?? null} thesisId={r.thesisId} />
  const tabRow = (
    <div className="flex flex-wrap items-end justify-between gap-x-4 border-b border-[var(--line)]">
      <LabTabs items={tabs} activeKey={tab === 'variants' ? 'overview' : tab} label="Run report" className="border-b-0" />
      {/* On a phone a variant picked from the grid already links back in its header (Back to set): one link, one row less (FV-35). */}
      {isSet ? <Link href={reportHref(r.id, { tab: 'variants' })} className={cn('mb-2 shrink-0 text-body-sm text-content-primary underline-offset-2 hover:underline', chosen === 'asked' && 'hidden md:inline')} data-variants-link="">{`${n} variants`}</Link> : null}
    </div>
  )

  const variantsPage = tab === 'variants' && isSet
  const body = variantsPage ? (
    <div className="space-y-4" data-report-variants="">
      <KeptCard results={r} variant={v} kept={keptId === v.id} keptAt={r.kept?.keptAt ?? null} fall={worstFall(d)} pickedAfter={r.setResults ? r.setResults.keptPickedAfterResults : null} />
      <SettingGridView grid={settingGrid(r)} results={r} keptId={keptId} benchmark={benchName} family={family} href={(id) => reportHref(r.id, { variant: id })} />
      <Fold summary="Every variant · What each setting changed · Could the pick be luck?" from="md">
        <div className="space-y-4">
          <div className="grid gap-4 lg:grid-cols-2 lg:items-start">
            <EveryVariant />
            <SettingDots results={r} family={family} />
          </div>
          <PickLuck set={r.setResults ?? null} setReason={r.unavailable.setResults ?? null} locked={!internal} reason={internal ? null : reasonText('internal_plan_required')} />
        </div>
      </Fold>
    </div>
  ) : (
    <div className="space-y-4">
      {tabRow}
      {own?.staleDays ? (
        <StatePrompt id="lab.run.stale" params={{ count: `${own.staleDays} ${own.staleDays === 1 ? 'day' : 'days'}` }} actions={(copy) => <Link href={labHref.testAgain(r.id)} className={buttonClass({ variant: 'secondary', size: 'sm' })}>{copy.primary}</Link>} />
      ) : null}
      {tab === 'checks' ? checks : tab === 'data' ? dataStory : blockTab ? blockPage(blockTab.blockId) : overview}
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
          <div className="order-1 min-w-0 xl:order-2">{body}</div>
          {/* The report first in reading and focus order, then the runs and this run's panel: on a phone behind one line, from 768 px each in its own place. */}
          <Fold summary={`Runs${entry ? ` · ${entry.name}` : ''} · ${variantsPage ? 'This set' : 'This run'}`} from="md" contents className="order-2">
            <div className="order-2 min-w-0 xl:order-1">{rail}</div>
            <div className="order-3 min-w-0 xl:order-3">
              <RunPanel title={variantsPage ? 'This set' : 'This run'} rows={variantsPage ? setRows : runRows} actions={panelActions(variantsPage)} element={variantsPage ? 'variants.panel' : 'run.panel'} />
            </div>
          </Fold>
        </div>
      </PageFrame>
    </div>
  )
}
