import { Suspense } from 'react'
import Link from 'next/link'
import ChoiceLink from '@/components/ui/ChoiceLink'
import StatePrompt from '@/components/ui/StatePrompt'
import MissingValue from '@/components/ui/MissingValue'
import Skeleton from '@/components/ui/Skeleton'
import { LiveViewControls } from '@/components/charts/ViewControls'
import { buttonClass } from '@/components/ui/Button'
import BlockFrame, { LockedBody } from '../../frame/BlockFrame'
import FamilyMark from '../../frame/FamilyMark'
import LabTabs from '../../frame/LabTabs'
import PageFrame from '../../frame/PageFrame'
import { Tag } from '../../ui'
import { Term } from '../../Glossary'
import KeepVariant from '../KeepVariant'
import RunWarnings from '../RunWarnings'
import { FailedVariants, PeriodCount, PeriodsLeftOut } from '../TestPeriods'
import OfferDelete from '../../OfferDelete'
import { GenericTableView, Part, runParts } from '../RunBlocks'
import { Episodes } from '../charts'
import Problem from '../../Problem'
import { ComparedWith } from './ContextBlocks'
import AddComparison from './AddComparison'
import IdleMoney from './IdleMoney'
import RunViewRegion from './RunViewRegion'
import RunRail from '../../results/RunRail'
import RunPanel, { TickerChips, type PanelRow } from '../../results/RunPanel'
import { ChecksCard, CostsCard, HeadlineBarsView, ReturnChart, WorstFallCard } from '../../results/OverviewBlocks'
import ChecksTab, { EvidenceIndex, EvidenceShell, LuckOnPlan, type Dest } from '../../results/ChecksTab'
import { LeakageAuditView, TimingView } from '../../results/DataChecks'
import Fold from '../../results/Fold'
import HashArrival from '@/components/arrival/HashArrival'
import { EveryVariant, KeptCard, PickLuck, SettingDots, SettingGridView } from '../../results/SetBlocks'
import { KeptRing } from '../../results/marks'
import { TimeToOutcomeView, WinsLossesView } from '../../results/OutcomeBlocks'
import BeingBuilt, { BeingBuiltCell } from '@/components/ui/BeingBuilt'
import type { RunIndexItem } from '@/lib/model-lab/run-index'
import { baseRateView, periodsView, unscoredTailLine, costBar, headlineBars, holdUpLines, luckLines, servedFall, settingGrid, settingText, stressBars } from '@/lib/model-lab/results-view'
import { optionText, UNIVERSE_OPTIONS } from '@/lib/model-lab/thesis-sentence'
import { inCalendarDays } from '@/lib/model-lab/calendar-days'
import type { Loaded } from '@/lib/model-lab/context'
import type { Capabilities } from '@/lib/model-lab/capabilities'
import type { TestResults, ThesisDetail, ThesisEvidence, Variant, VariantDetail, Viewer } from '@/lib/model-lab/contract'
import { labHref } from '@/lib/model-lab/ia'
import { ModelLabError } from '@/lib/model-lab/contract'
import { REFUSED_STATE, VIEW_CHOICES, blockMoney, blockNote, measureText, missingText, moneySentences, officialLine, plainSentences, runFigures, type RunViewAnswer, type RunViewChoice } from '@/lib/model-lab/run-view'
import { LOCKED_STRUCTURE, familyColor, type LockedStructure } from '@/lib/model-lab/frame'
import { guardsHold } from '@/lib/model-lab/guards'
import { keepMeanwhile } from '@/lib/model-lab/holdout-step'
import { basisLabel, keptVariantId, reasonText, reasonWord, shortVariant } from '@/lib/model-lab/results'
import { EVIDENCE_PAGES, FIRST_AND_WHEN, SINGLE_BLOCK_PAGES, LOCKED_REASONS, blockTitle, jobEntry, jobMeasure, readReportTab, reportBlocks, reportHref, reportLayout, reportTabs, type EvidencePage, type ReportTab, type ResolvedBlock } from '@/lib/model-lab/run-report'
import { boardElement } from '@/lib/model-lab/board-elements'
import { formatDayRange, formatMonth } from '@/lib/format-date'
import { cn } from '@/lib/utils'

/*
 * The run report (FO-4; boards RunReport, RunReport-Checks, RunSet, ResultBlocks): one run of
 * one job in tabs, each an address. As ResultBlocks rules, the Overview draws the job's own
 * first blocks, with a card for every other tab; every other block the boards draw is its own tab,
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
  /** The evidence under Checks the address asks for (`&evidence=`): the index, one page, or none. */
  evidencePage?: EvidencePage | 'all' | null
  title: string
  ledger: Readonly<{ at: number; of: number }> | null
  /** The thesis's runs of this job, from one read of the run index; null when it is not served. */
  runs: readonly RunIndexItem[] | null
  /** What the address asks the run to be shown in and beside, and the run worked out so (ENG-1724). */
  choice: RunViewChoice
  view: Promise<Loaded<RunViewAnswer>>
}>

/** The page stands at once; what is counted in the chosen money comes in its place when it is read. */
export default function RunReport(props: Props) {
  return reportOf(props, null).page(
    <Suspense fallback={<ReportLoading />}>
      <ReportContent {...props} />
    </Suspense>
  )
}

async function ReportContent(props: Props) {
  return reportOf(props, await props.view).content
}

function ReportLoading() {
  return (
    <div className="space-y-4" aria-busy="true" data-report-loading="">
      <span className="sr-only" role="status">Working out the figures</span>
      <Skeleton className="h-9 w-72 max-w-full" />
      <Skeleton className="h-[220px] w-full rounded-md" />
      <Skeleton className="h-[370px] w-full rounded-md" />
      <Skeleton className="h-[340px] w-full rounded-md" />
    </div>
  )
}

/** The report's frame, and its content from the view as it was read; without one, the frame alone is of use. */
function reportOf(props: Props, read: Loaded<RunViewAnswer> | null): Readonly<{ page: (content: React.ReactNode) => React.ReactNode; content: React.ReactNode }> {
  const { choice, results: r, variant: v, chosen, detail, evidence, thesis, capabilities, viewer, title } = props
  const isSet = chosen !== 'single'
  const keptId = keptVariantId(r)
  const variantParam = chosen === 'asked' ? v.id : null
  const href = (t: ReportTab) => reportHref(r.id, { tab: t, variant: variantParam, view: choice })
  const internal = viewer.plan === 'internal'
  // Opening the hold-out is the internal plan's (finance-backend MINIMUM_PLAN `hold_out_open`).
  const common = { results: r, variant: v, detail, evidence, ledger: props.ledger, holdOut: props.holdOut ? { kept: keptId === v.id, canOpen: internal, unit: viewer.quota.unit, foldRecord: true } : null, namedLimitHref: `${href('checks')}#guards`, checksHref: href('checks') }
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

  /* ---------- every figure of the headline, its bars, the chart, the falls and the table: one source ---------- */

  const benchName = benchmark ?? 'Benchmark'
  const indexRow = props.runs?.find((i) => i.testId === r.id) ?? null
  const bars = headlineBars(v, d, isSet ? null : indexRow?.numbers.benchmarkReturn)
  // ENG-374: the variant's served worst fall (the run index's figure for a single run), never derived from the detail.
  const served = servedFall(v)
  const f = runFigures(read ?? { ok: false, error: new ModelLabError('upstream') }, measure, {
    value: v[measure.key],
    valueMissing: { word: reasonWord(v.unavailable[measure.key]), detail: reasonText(v.unavailable[measure.key]) },
    run: bars.run,
    benchmark: bars.benchmark,
    symbol: benchmark,
    dates: d?.dates ?? v.dates ?? r.dates ?? [],
    runSeries: d?.series?.netEquity ?? v.series,
    benchmarkSeries: d?.series?.benchmarkEquity ?? v.benchmarkSeries ?? r.benchmarkSeries,
    fall: served.kind === 'value' ? served.value : null,
    fallMissing: served.kind === 'missing' ? { word: served.word, detail: served.detail } : null,
  })
  const others = [f.official, f.added].flatMap((line) => (line ? [line] : []))
  const { dates, value } = f
  const period = dates.length ? formatDayRange(dates[0], dates[dates.length - 1]) : null
  const headline = value === null ? null : measureText(measure, value)
  const chosenMoney = Object.values(choice).some((asked) => asked !== null)
  const officialHref = reportHref(r.id, { tab: props.tab, variant: variantParam, evidence: props.evidencePage ?? null })

  /* ---------- each block's full content and its short reading ---------- */

  /** A board block's full content on its own tab; a block the page has no drawing for reads as its served table. */
  const full = (b: ResolvedBlock): React.ReactNode => {
    if (b.known && b.id === 'outcome.drawdowns') return f.falls ? (
      <Part name="Deepest falls">
        {f.falls.rows.length ? <Episodes rows={f.falls.rows} count={f.falls.count} /> : <p className="text-caption text-content-muted">It never fell below a high.</p>}
        {others.some((o) => o.fall !== null) ? <p className="mt-2 text-caption text-content-secondary" data-other-falls="">{`Worst fall of ${others.filter((o) => o.fall !== null).map((o) => `${o.name} ${measureText({ ...measure, unit: 'pct' }, o.fall!)}`).join(', of ')}`}</p> : null}
      </Part>
    ) : P.falls
    if (b.known && b.id === 'tradability.costs') return <div className="space-y-6">{P.costYears}{P.costGrid}</div>
    if (b.id === 'outcome.wins_losses') return d?.winsLosses ? <WinsLossesView block={d.winsLosses} values={v.values} /> : null
    if (b.id === 'outcome.time_to_outcome') return d?.timeToOutcome ? <TimeToOutcomeView block={d.timeToOutcome} /> : null
    return b.served ? <GenericTableView block={b.served} /> : null
  }

  const frame = (b: ResolvedBlock, body: React.ReactNode, opts: Readonly<{ level?: 2 | 3; aside?: React.ReactNode; className?: string; id?: string; element?: string; structure?: LockedStructure }> = {}) => (
    <div key={b.id} id={opts.id} data-result-block={b.id} className={cn('min-w-0', opts.className)} {...(opts.element ? boardElement(opts.element) : {})}>
      <BlockFrame title={b.title} state={b.state} reason={b.reason} tag={b.tag ?? undefined} plan={b.capability?.plan} structure={opts.structure ?? LOCKED_STRUCTURE[b.id]} level={opts.level ?? 3} aside={opts.aside} note={blockNote(f, blockMoney(b.id))} className="h-full">
        {body}
      </BlockFrame>
    </div>
  )

  /* ---------- the board's parts ---------- */

  const stress = d?.stress ?? null
  const cost = costBar(stress)
  const costMissing = cost ? null : { word: reasonWord(stress?.breakEven.reason ?? detailMissing ?? 'not_recorded'), detail: reasonText(stress?.breakEven.reason ?? detailMissing ?? 'not_recorded') }
  const holdUp = holdUpLines(families, stress)
  const familiesBlock = groups.checks.find((b) => b.id === 'honesty.check_families') ?? null
  const chanceBlock = groups.checks.find((b) => b.id === 'honesty.chance_line') ?? null
  const luckLocked = !internal || chanceBlock?.state === 'locked'
  const luck = internal ? luckLines(families, r, stress) : null
  const n = r.variants.length
  const failed = r.failedVariants?.length ?? 0
  const short = shortVariant

  /* ---------- the tabs ---------- */

  const headlineSection = (
    <div key="outcome.headline" data-result-block="outcome.headline" className="min-w-0" data-block-state={byId.get('outcome.headline')?.state ?? 'ok'}>
      <section aria-label={measure.title} className="rounded-md border border-[var(--line)] bg-[var(--surface)] px-5 py-5 sm:px-6" {...boardElement('run.headline')}>
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <h2 className="text-card-title text-content-primary">{measure.title}</h2>
          {entry ? <span className="text-caption text-content-secondary">{entry.question}</span> : null}
        </div>
        <p className="mt-2 text-body-sm text-content-primary sm:text-body-md" data-plain-result="">{plainSentences(f, measure).join(' ')}</p>
        <div className="mt-3 grid gap-4 sm:gap-6 md:grid-cols-[minmax(0,16.5rem)_minmax(0,1fr)] md:items-center">
          <div className="space-y-2">
            <p className={cn('font-mono text-[2.5rem] leading-none tabular-nums sm:text-[3rem]', measure.unit !== 'share' && value !== null && value < 0 ? 'text-[var(--down)]' : measure.unit !== 'share' && value !== null && value > 0 ? 'text-[var(--up)]' : 'text-content-primary')} data-job-measure={measure.key}>
              {headline ?? <MissingValue variant="label" reason={f.valueMissing.word} detail={f.valueMissing.detail} subject={measure.label} />}
            </p>
            <p className="text-caption text-content-secondary"><Term term={measure.key === 'excessPoints' ? 'Points ahead' : measure.key === 'hitRate' ? 'Gaining days' : 'Return after costs'}>After costs</Term>{period ? <span className="font-mono"> · {period}</span> : null}</p>
          </div>
          <HeadlineBarsView bars={{ run: f.run, benchmark: f.official?.totalReturn ?? null }} benchmark={f.source === 'view' ? f.official?.name ?? null : benchName} family={family} missing={f.official?.missing} />
        </div>
        <p className="mt-3 text-caption text-content-secondary" data-view-money="">{f.source === 'view' ? moneySentences(f.view!).join(' ') : 'These are the official figures.'}</p>
        {f.source === 'view' && f.view!.differsFromOfficial ? <p className="mt-1 text-caption text-content-primary" data-official-line="">{officialLine(f.view!, measure)}</p> : null}
      </section>
    </div>
  )

  /**
   * A board block the job does not list, or one served with nothing to draw yet, keeps its place
   * at full size as "Being built" (the board's "Not yet" in an available job).
   */
  const placed = (id: string): React.ReactNode => {
    const kept = byId.get(id)
    // The view brings its own falls, whatever the detail could not.
    const b = kept && id === 'outcome.drawdowns' && f.falls ? { ...kept, state: 'ok' as const, reason: null } : kept
    // The return chart is a card of its own, on the Overview and on its own tab. A run without its daily series says why in the block's frame.
    if (id === 'outcome.equity' && (!b || b.state === 'ok') && !noPositions) return <div key={id} data-result-block={id} className="min-w-0"><ReturnChart dates={dates} run={f.runSeries} benchmark={f.official?.series ?? null} benchmarkName={f.official?.name ?? benchName} added={f.added} family={family} /></div>
    const body = b ? full(b) : null
    if (b && (body !== null || b.state !== 'ok')) return frame(b, body, { level: 2 })
    return <div key={id} data-result-block={id} className="min-w-0"><BeingBuilt size="block" height={240} label={blockTitle(id)} headingLevel="h2">The chart named above, drawn for this run.</BeingBuilt></div>
  }

  /**
   * "What came first, and when": one question in two parts, side by side where both have room. On
   * a phone the second part, once there is something to draw, opens from one line (FV-35 length).
   */
  const firstAndWhen = () => {
    const [first, when] = FIRST_AND_WHEN
    return (
      <div key="first-and-when" className="grid gap-4 md:grid-cols-2" data-first-and-when="">
        {placed(first)}
        {byId.get(when)?.state === 'ok' ? <Fold summary={blockTitle(when)} from="md" contents>{placed(when)}</Fold> : placed(when)}
      </div>
    )
  }

  /** One Overview block: the headline and the return chart as the board draws them, any other block in its frame. */
  const overviewBlock = (id: string): React.ReactNode => {
    if (noPositions && (id === 'outcome.headline' || id === 'outcome.equity')) return null
    if (id === 'outcome.headline') return headlineSection
    if (id === FIRST_AND_WHEN[0]) return firstAndWhen()
    if (id === FIRST_AND_WHEN[1]) return null
    return placed(id)
  }

  /** One card per other tab, as the board's three: Worst fall, Trades and costs, Checks. The headline above is the return's. */
  const cards = layout.tabs.filter((t) => t.blockId !== 'outcome.equity')
  const card = (t: Readonly<{ key: string; blockId: string; label: string }>): React.ReactNode => {
    const b = byId.get(t.blockId)
    if (!b) return null
    if (b.id === 'outcome.drawdowns') return <div key={b.id} data-result-block={b.id} className="min-w-0"><WorstFallCard fall={f.fall} missing={f.fallMissing} others={others} family={family} href={href(t.key)} /></div>
    if (b.id === 'tradability.costs') return <div key={b.id} data-result-block={b.id} className="min-w-0"><CostsCard bar={cost} missing={costMissing} href={href(t.key)} /></div>
    return frame(b, null, { aside: <Link href={href(t.key)} aria-label={`Open ${b.title}`} className="inline-flex min-h-6 items-center text-label-sm text-content-primary underline underline-offset-2">Open</Link> })
  }

  /**
   * "Compared with", or why it is not there. A choice of the address that was not taken is said above
   * the figures, which are then the official ones; a run that never could be, in the block's place.
   */
  const problem = f.problem
  const missingRun = problem?.kind === 'missing' ? problem.why : problem?.kind === 'expired' ? { reason: 'test_purged', symbol: null, currency: null, day: null, knownTo: null, knownFrom: null } : null
  const toOfficial = (label: string) => <ChoiceLink chooses={VIEW_CHOICES} href={officialHref} replace scroll={false} className={buttonClass({ variant: 'secondary', size: 'sm' })} data-view-choice="official">{label}</ChoiceLink>
  const notTaken = !problem || noPositions ? null : (
    <div data-view-problem={problem.kind === 'refused' ? problem.reason : missingRun?.reason ?? (problem.kind === 'failed' ? problem.error.code : problem.kind)}>
      {problem.kind === 'refused' ? <StatePrompt compact id={REFUSED_STATE[problem.reason]} params={{ name: problem.official ?? benchName }} actions={(copy) => toOfficial(copy.primary!)} />
        : problem.kind === 'failed' ? <Problem error={problem.error} surface="inline" back={chosenMoney ? { href: officialHref, label: 'Back to official' } : { href: labHref.thesis(r.thesisId), label: 'Open thesis' }} />
          : <StatePrompt compact id="lab.run.view-old" params={{ name: missingText(missingRun!) }} actions={(copy) => <><Link href={labHref.newRun(r.thesisId, { again: r.id })} className={buttonClass({ variant: 'secondary', size: 'sm' })}>{copy.primary}</Link>{chosenMoney ? toOfficial('Back to official') : null}</>} />}
    </div>
  )
  const against = (symbol: string | null) => reportHref(r.id, { variant: variantParam, view: { ...choice, against: symbol } })
  const onlyOfficial = job === 'beat'
  const compared = noPositions ? null : f.view?.run ? (
    <div data-result-block="context.comparisons" className="min-w-0">
      <Fold summary={`Compared with ${f.view.lines.filter((line) => line.symbol).map((line) => line.symbol).join(', ')}${f.view.lines.some((line) => line.symbol) ? ' and ' : ''}cash`} from="never" opened={f.added !== null && f.added.fall === null}>
        <BlockFrame title={blockTitle('context.comparisons')} aside={onlyOfficial ? null : <AddComparison />}>
          <ComparedWith view={f.view} hrefFor={against} onlyOfficial={onlyOfficial} />
        </BlockFrame>
      </Fold>
    </div>
  ) : chosenMoney ? null : notTaken

  /** The two choices of the money, above whatever follows them. The third, the comparison, is in its own block. */
  const ownMoney = f.view?.stockCurrencies?.length === 1 ? f.view.stockCurrencies[0] : f.view?.stockCurrencies ? 'Each stock’s own' : 'Stock currency'
  const moneyControls = (
    <div className="flex flex-wrap items-center gap-2 max-sm:[&_[data-currency-from]]:hidden" data-money-controls="">
      <LiveViewControls views={[{ param: 'currency', own: ownMoney, note: 'As the stocks are quoted' }]} />
      <IdleMoney asked={choice.idle} />
    </div>
  )
  const following = !noPositions && (tab === 'overview' || (blockTab !== null && blockMoney(blockTab.blockId) === 'view'))
  const officialNote = blockNote(f, 'official')

  const overview = (
    <div className="space-y-4" data-report-overview="">
      {layout.overview.map(overviewBlock)}
      {compared}
      {P.detailProblem}
      {/* On a phone the cards repeat the tab row above them, so they fold behind one line. */}
      <Fold summary={[...cards.map((t) => t.label), ...(layout.checks ? ['Checks'] : [])].join(' · ')} from="md">
        <div className="grid gap-4 md:grid-cols-3" data-report-cards="">
          {cards.map(card)}
          {layout.checks ? <div data-result-block="checks-summary" className="min-w-0"><ChecksCard summary={d?.checkSummary} pickedAfter={!!families?.claim.pickedAfterResults} reason={d ? d.unavailable.checkFamilies ?? null : 'detail_unread'} lines={families ? holdUp : null} locked={familiesBlock?.state === 'locked'} luck={luck} luckLocked={luckLocked} href={href('checks')} /></div> : null}
        </div>
        {officialNote ? <p className="mt-2 text-caption text-content-secondary" data-official-note="">{`Costs and checks show the ${officialNote.charAt(0).toLowerCase()}${officialNote.slice(1)}`}</p> : null}
      </Fold>
    </div>
  )

  const guardsBlock = groups.checks.find((b) => b.id === 'honesty.checks') ?? null
  const auditBlock = groups.checks.find((b) => b.id === 'honesty.leakage_audit') ?? null
  const timingBlock = groups.checks.find((b) => b.id === 'data.timing') ?? null
  const accent = familyColor(family)
  /**
   * The data story (FV-38): served, the block in full; served null, its frame with the reason (or
   * locked with its shape); not served by this backend, "Being built" at its final size. Each
   * keeps its board height from 768 px in every state (board-elements.ts).
   */
  const dataBlock = (b: ResolvedBlock | null, element: string, served: unknown, minHeight: string, placeholder: (b: ResolvedBlock) => React.ReactNode, body: () => React.ReactNode, level: 2 | 3 = 3): React.ReactNode => {
    if (!b) return null
    if (b.state === 'ok' && served) return frame(b, body(), { element, className: minHeight, level })
    if (d && served === undefined && b.state !== 'locked') {
      return <div key={b.id} data-result-block={b.id} className="min-w-0">{placeholder(b)}</div>
    }
    return frame(b, null, { element, className: minHeight, level })
  }
  // The audit is its evidence page's one block: its title is the page's h2 (§9 "Headings").
  const auditView = dataBlock(auditBlock, 'data.leakage-audit', d?.leakageAudit, 'grid md:min-h-[200px]', (b) => (
    <BeingBuilt size="block" height={700} label={b.title} headingLevel="h2" element="data.leakage-audit">Each test breaks the data on purpose, and each row says what a good run shows.</BeingBuilt>
  ), () => <LeakageAuditView audit={d!.leakageAudit!} accent={accent} lines />, 2)
  const timingAt = (level: 2 | 3) => dataBlock(timingBlock, 'data.timing', d?.timing, 'grid md:min-h-[360px]', (b) => (
    <BeingBuilt size="block" height={360} label={b.title} headingLevel={`h${level}`} element="data.timing">When each input was measured, used and traded.</BeingBuilt>
  ), () => <TimingView timing={d!.timing!} accent={accent} />, level)
  // On Worst fall the timing is a block under the tab; on its evidence page its title is the page's h2 (§9 "Headings").
  const timingView = timingAt(3)
  const fallsTab = layout.tabs.find((t) => t.blockId === 'outcome.drawdowns')?.key ?? null

  /** A block's own tab: the block in full, in its frame. The timing track stands on Worst fall (FV-40). */
  const blockPage = (blockId: string): React.ReactNode => {
    return (
      <div className="space-y-4" data-report-block-tab={blockId}>
        {placed(blockId)}
        {/* FV-35 length: on a phone the timing opens from one line below the falls; from 768 px it is plain content. */}
        {blockId === 'outcome.drawdowns' && timingView ? <Fold summary="When data was known" from="md"><div id="timing" className="scroll-mt-24" data-report-timing="">{timingView}</div></Fold> : null}
      </div>
    )
  }

  /* ---------- Checks: the check list, the evidence index and the evidence pages (C2, FV-40/41) ---------- */

  const costsTab = layout.tabs.find((t) => t.blockId === 'tradability.costs')?.key ?? null
  const evidenceHref = (page: EvidencePage | 'all') => reportHref(r.id, { evidence: page, variant: variantParam, view: choice })
  /** Where each row and entry opens: a tab of this report, a card of the check list, or an evidence page under Checks. */
  const dest = (to: Dest | EvidencePage | 'all'): string => {
    if (to === 'list') return href('checks')
    if (to === 'overview') return href('overview')
    if (to === 'costs') return costsTab ? href(costsTab) : evidenceHref('tested')
    if (to === 'falls-timing') return fallsTab && timingView ? `${href(fallsTab)}#timing` : evidenceHref('timing')
    if (to === 'stress') return `${href('checks')}#under-stress`
    return evidenceHref(to)
  }
  const auditReason = d ? d.unavailable.leakageAudit ?? null : detailMissing
  const familiesReason = d ? d.unavailable.checkFamilies ?? null : detailMissing
  const auditInfo = { served: d ? d.leakageAudit : undefined, reason: auditReason, locked: auditBlock?.state === 'locked' || (!!auditReason && LOCKED_REASONS.has(auditReason)) }
  const luckShown = internal && chanceBlock?.state !== 'locked' ? luck : null
  const checkList = (
    <>
      <HashArrival />
      <ChecksTab
        summary={d?.checkSummary}
        families={families}
        familiesReason={familiesReason}
        familiesLocked={familiesBlock?.state === 'locked' || (!!familiesReason && LOCKED_REASONS.has(familiesReason))}
        holdUp={holdUp}
        luck={luckShown}
        guards={guards}
        guardsReason={guards ? null : v.unavailable.checks ?? 'not_recorded'}
        guardsLocked={guardsBlock?.state === 'locked'}
        datedBy={d?.datedBy}
        audit={auditInfo}
        stress={stressBars(stress)}
        benchmark={benchName}
        horizon={settingText(v.values, 'horizon')}
        baseRate={baseRateView(d ?? null)}
        judgedOn={P.judgedOn}
        runId={r.id}
        holdOut={r.holdOut}
        holdOutServed={props.holdOut ? P.holdOut : null}
        variantId={v.id}
        href={dest}
        lockedWords={{ families: familiesBlock?.state === 'locked' ? familiesBlock.reason : null, luck: chanceBlock?.state === 'locked' ? chanceBlock.reason : null, guards: guardsBlock?.state === 'locked' ? guardsBlock.reason : null }}
      />
    </>
  )
  const block = (id: string) => byId.get(id) ?? null
  const evidenceBody = (page: EvidencePage): React.ReactNode => {
    switch (page) {
      case 'leak':
        return auditView ?? <BeingBuilt size="block" height={700} label="Placebo and leakage" headingLevel="h2" element="data.leakage-audit">Each test breaks the data on purpose, and each row says what a good run shows.</BeingBuilt>
      case 'timing':
        return timingAt(2) ?? <BeingBuilt size="block" height={360} label="When data was known" headingLevel="h2" element="data.timing">When each input was measured, used and traded.</BeingBuilt>
      case 'luck':
        return luckShown ? (
          <div className="space-y-6">{P.chance}{P.deflated}{P.ranges}{P.bootstrap}</div>
        ) : (
          <LuckOnPlan
            structure={<LockedBody structure={LOCKED_STRUCTURE['honesty.chance_line']} reason={null} plan={chanceBlock?.capability?.plan ?? 'internal'} />}
            reason={chanceBlock?.reason ?? reasonText('internal_plan_required')}
            summary={d?.checkSummary}
            families={families}
            audit={auditInfo}
            href={dest('leak')}
          />
        )
      case 'calib':
        return block('prediction.calibration')?.state === 'locked' ? frame(block('prediction.calibration')!, null) : <div className="space-y-6">{P.calibration}{P.binTable}</div>
      case 'folds':
        return <div className="space-y-6">{P.folds}{P.foldTable}{P.rowSteps}{P.rowFilters}</div>
      case 'drivers':
        return <div className="space-y-6">{P.drivers}{P.direction}{P.driverTable}{P.contributions}</div>
      case 'tested':
        return <div className="space-y-6">{P.envelopeFacts}{P.settings}{P.provenance}{P.everyHash}</div>
    }
  }
  // What drove it, on the index: the inputs the prediction block serves and the stocks the thesis evidence serves.
  const ranges = d?.prediction === undefined ? undefined : d.prediction === null ? null : d.prediction.importanceRanges
  const driversInfo = { inputs: ranges === undefined ? undefined : ranges === null ? null : ranges.length, stocks: own?.contributions?.length ?? null, reason: d ? d.unavailable['prediction.importanceRanges'] ?? d.unavailable.prediction ?? null : detailMissing }
  const checks = props.evidencePage === 'all' ? (
    <EvidenceIndex href={dest} back={href('checks')} lines={[...holdUp, ...(luckShown ?? [])]} guards={guards} luckLocked={!luckShown} summary={d?.checkSummary} families={families} audit={auditInfo} drivers={driversInfo} />
  ) : props.evidencePage ? (
    <EvidenceShell page={props.evidencePage} all={evidenceHref('all')} href={dest} pages={EVIDENCE_PAGES} titled={!SINGLE_BLOCK_PAGES.has(props.evidencePage) && !(props.evidencePage === 'luck' && !luckShown)}>
      {evidenceBody(props.evidencePage)}
    </EvidenceShell>
  ) : checkList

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
        <Link href={reportHref(r.id, { tab: 'variants', view: choice })} className="-my-1 ml-3 inline-block whitespace-nowrap py-1 text-label-sm leading-4 text-[var(--color-accent)] underline underline-offset-2" data-back-to-set="">Back to set</Link>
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
  const tail = unscoredTailLine(d?.unscoredTail)
  const periods = periodsView(v)
  const runRows: PanelRow[] = [
    { key: 'job', label: 'Job', value: entry?.name ?? missingFact('Job') },
    { key: 'stocks', label: 'Stocks', value: universe ?? missingFact('Stocks'), below: assets.length ? <TickerChips tickers={assets} /> : undefined },
    ...sharedRows,
    { key: 'variants', label: 'Variants', value: isSet ? `${n}${keptHere ? ` · ${short(keptId!)} kept` : ''}` : '1', below: isSet ? <p className="text-right text-caption text-content-secondary" data-run-kind="">{`Set of ${r.variants.length} variants · ${basisLabel(r.variants[0]?.returnBasis)}`}</p> : undefined },
    { key: 'days', label: 'Test days', value: <span className="whitespace-nowrap font-mono">{dates.length ? `${formatMonth(dates[0])} – ${formatMonth(dates[dates.length - 1])}` : missingFact('Test days')}</span> },
    // ENG-1570: how many test periods were scored, and why the others were left out; no row from an older backend.
    ...(periods ? [{ key: 'periods', label: 'Test periods', value: <PeriodCount view={periods} />, below: periods.kind === 'value' && periods.periods.leftOut ? <PeriodsLeftOut periods={periods.periods} /> : undefined }] : []),
    // ENG-667, ENG-616: the last sessions left without a return, a label or a prediction, and why; no row when none is.
    ...(tail ? [{ key: 'tail', label: 'Last sessions', value: tail.value, below: <p className="text-right text-caption text-content-secondary" data-unscored-tail="">{tail.why}</p> }] : []),
    costRow,
  ]
  const setRows: PanelRow[] = [
    // "55% · 60%"; the lengths in calendar days are long, so each has its own line.
    ...r.dimensions.map((dim) => ({ key: `dim-${dim.id}`, label: dim.label, value: <span className="font-mono">{inCalendarDays(dim.id) ? dim.labels.map((label) => <span key={label} className="block">{label}</span>) : dim.labels.join(' · ')}</span> })),
    ...sharedRows.filter((row) => !r.dimensions.some((dim) => dim.id === row.key)),
    { key: 'finished', label: 'Finished', value: <span className="font-mono">{`${n} of ${n + failed}`}</span>, below: r.failedVariants?.length ? <FailedVariants variants={r.failedVariants} /> : undefined },
    costRow,
  ]
  const panelActions = (setPage: boolean) => (
    <>
      {setPage ? (
        <Link href={reportHref(r.id, { variant: v.id, view: choice })} className={buttonClass({ variant: 'primary', size: 'md' })} data-open-variant="">{`Open ${short(v.id)}`}</Link>
      ) : (
        <Link href={labHref.newRun(r.thesisId, { again: r.id })} className={buttonClass({ variant: 'primary', size: 'md' })} data-test-again="">Test again</Link>
      )}
      <Link href={labHref.compare({ testId: r.id, variantId: v.id })} className={buttonClass({ variant: 'secondary', size: 'md' })} data-compare-entry="">Compare</Link>
      {internal ? <KeepVariant testId={r.id} variantId={v.id} guardsHold={guardsHold(guards)} kept={keptId === v.id} checksHref={href('checks')} meanwhile={props.holdOut ? keepMeanwhile(r.holdOut, v.id) : null} /> : null}
      {/* The whole run (a set with all its variants), after the run's own actions; a running run has no report, so no delete. */}
      <OfferDelete kind="run" id={r.id} after={labHref.thesis(r.thesisId)} models={keptId ? 1 : 0} className="self-start" />
    </>
  )

  const rail = <RunRail items={props.runs} currentId={r.id} jobName={entry?.name ?? null} thesisId={r.thesisId} />
  const tabRow = (
    <div className="flex flex-wrap items-end justify-between gap-x-4 border-b border-[var(--line)]">
      <LabTabs chooses={['tab', 'evidence']} items={tabs} activeKey={tab === 'variants' ? 'overview' : tab} label="Run report" className="border-b-0" />
      {/* On a phone a variant picked from the grid already links back in its header (Back to set): one link, one row less (FV-35). */}
      {isSet ? <Link href={reportHref(r.id, { tab: 'variants', view: choice })} className={cn('mb-2 shrink-0 text-body-sm text-content-primary underline-offset-2 hover:underline', chosen === 'asked' && 'hidden md:inline')} data-variants-link="">{`${n} variants`}</Link> : null}
    </div>
  )

  const variantsPage = tab === 'variants' && isSet
  /** What waits for the view; the tab row and what qualifies the whole run stand above it. */
  const content = variantsPage ? (
    <div className="space-y-4" data-report-variants="">
      {officialNote ? <p className="text-caption text-content-secondary" data-official-note="">{officialNote}</p> : null}
      <RunWarnings receipt={r.receipt} />
      <KeptCard results={r} variant={v} kept={keptId === v.id} keptAt={r.kept?.keptAt ?? null} pickedAfter={r.setResults ? r.setResults.keptPickedAfterResults : null} />
      <SettingGridView grid={settingGrid(r)} results={r} keptId={keptId} benchmark={benchName} family={family} href={(id) => reportHref(r.id, { variant: id, view: choice })} />
      <Fold summary="Every variant · What each setting changed · Could the pick be luck?" from="md">
        <div className="space-y-4">
          <div className="grid gap-4 lg:grid-cols-2 lg:items-start">
            <EveryVariant results={r} keptId={keptId} family={family} href={(id) => reportHref(r.id, { variant: id, view: choice })} />
            <SettingDots results={r} family={family} />
          </div>
          <PickLuck set={r.setResults ?? null} setReason={r.unavailable.setResults ?? null} locked={!internal} reason={internal ? null : reasonText('internal_plan_required')} />
        </div>
      </Fold>
    </div>
  ) : (
    <RunViewRegion>
      {/* A run that cannot be worked out as it is offers no other money. */}
      {following && (!missingRun || chosenMoney) ? moneyControls : null}
      {following && chosenMoney ? notTaken : null}
      {tab === 'checks' && officialNote ? <p className="text-caption text-content-secondary" data-official-note="">{officialNote}</p> : null}
      {tab === 'checks' ? checks : blockTab ? blockPage(blockTab.blockId) : overview}
    </RunViewRegion>
  )
  const body = (content: React.ReactNode) => variantsPage ? content : (
    <div className="space-y-4">
      {tabRow}
      {own?.staleDays ? (
        <StatePrompt id="lab.run.stale" params={{ count: `${own.staleDays} ${own.staleDays === 1 ? 'day' : 'days'}` }} actions={(copy) => <Link href={labHref.newRun(r.thesisId, { again: r.id })} className={buttonClass({ variant: 'secondary', size: 'sm' })}>{copy.primary}</Link>} />
      ) : null}
      {/* The warnings stored with the run qualify every tab, as the stale prices do (ENG-600). */}
      <RunWarnings receipt={r.receipt} />
      {content}
    </div>
  )

  const pageTitle = variantsPage ? `${n} variants` : title
  const steps = variantsPage
    ? [{ label: r.statement, href: labHref.thesis(r.thesisId) }, { label: title, href: reportHref(r.id, { view: choice }) }, { label: 'Variants' }]
    : [{ label: r.statement, href: labHref.thesis(r.thesisId) }, { label: title }]

  const page = (content: React.ReactNode) => (
    <div data-run-report={tab}>
      {/* On a phone the day of another year ("Dec 30, 2026 run") sends the variant to a line of its own: tighter gaps keep the page to its length (FV-35). */}
      <PageFrame className="max-sm:space-y-4" title={pageTitle} path={{ steps }} actions={variantsPage ? undefined : actions} sentence={sentence}>
        <div className="grid min-w-0 gap-5 xl:grid-cols-[12rem_minmax(0,1fr)_17.5rem] xl:items-start">
          <div className="order-1 min-w-0 xl:order-2">{body(content)}</div>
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

  return { page, content }
}
