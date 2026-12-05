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
import { PastDataNote, Tag, signed } from '../../ui'
import { Term } from '../../Glossary'
import KeepVariant from '../KeepVariant'
import SetView from '../SetView'
import { CheckKey, CheckRows, FamilyCheckRows } from '../Checks'
import { TimingSummary } from '../breakit'
import { GenericTableView, GuardWarning, runParts } from '../RunBlocks'
import { BenchmarkRows, EpisodeTable, RegimeRows, SeedRows } from './ContextBlocks'
import type { Loaded } from '@/lib/model-lab/context'
import type { Capabilities } from '@/lib/model-lab/capabilities'
import type { TestResults, ThesisDetail, ThesisEvidence, Variant, VariantDetail, Viewer } from '@/lib/model-lab/contract'
import type { Depth } from '@/lib/model-lab/params'
import { RUN, labHref } from '@/lib/model-lab/ia'
import { LOCKED_STRUCTURE } from '@/lib/model-lab/frame'
import { guardCount, guardsHold } from '@/lib/model-lab/guards'
import { basisLabel, keptVariantId, reasonText, reasonWord } from '@/lib/model-lab/results'
import { jobEntry, jobMeasure, reportBlocks, reportHref, reportTabs, TAB_LABEL, type ReportTab, type ResolvedBlock } from '@/lib/model-lab/run-report'
import { formatDayRange } from '@/lib/format-date'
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
}>

export default function RunReport(props: Props) {
  const { results: r, variant: v, chosen, detail, evidence, thesis, capabilities, viewer, depth, tab, block, title } = props
  const isSet = chosen !== 'single'
  const keptId = keptVariantId(r)
  const variantParam = chosen === 'asked' ? v.id : null
  const href = (t: ReportTab, b: string | null = null) => reportHref(r.id, { tab: t, variant: variantParam, block: b })
  const common = { results: r, variant: v, detail, evidence, ledger: props.ledger, holdOut: props.holdOut ? { kept: keptId === v.id } : null, namedLimitHref: `${href('checks')}#what-was-tested`, checksHref: href('checks') }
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

  const tabs = reportTabs(isSet).map((t) => ({ key: t, label: t === 'variants' ? `${TAB_LABEL.variants} · ${r.variants.length}` : TAB_LABEL[t], href: href(t) }))
  const opened = tab === 'overview' && block ? groups.overview.find((b) => b.id === block) ?? null : null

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

  /* ---------- the tabs ---------- */

  const lead = groups.lead.find((b) => b.id === 'outcome.headline')!
  const equity = groups.lead.find((b) => b.id === 'outcome.equity')!
  const value = v[measure.key]
  const headline = value === null ? null : measure.unit === 'pts' ? `${signed(value)} pts` : measure.unit === 'pct' ? `${signed(value)}%` : `${Math.round(value * 100)}%`
  const period = (() => {
    const dates = d?.dates ?? v.dates ?? r.dates ?? []
    return dates.length ? formatDayRange(dates[0], dates[dates.length - 1]) : null
  })()

  const overview = opened ? (
    <div className="space-y-4">
      <Link href={href('overview')} className="inline-flex min-h-6 items-center text-label-sm text-[var(--color-accent)] underline underline-offset-2" data-back-to-overview="">Back to overview</Link>
      {frame(opened, full(opened), { level: 2 })}
    </div>
  ) : (
    <div className="space-y-5">
      {noPositions ? null : frame({ ...lead, title: measure.title }, (
        <div className="grid gap-6 lg:grid-cols-[auto_minmax(0,1fr)] lg:items-end">
          <div className="space-y-2">
            <p className={cn('font-mono text-[3rem] leading-none tabular-nums', measure.unit !== 'share' && value !== null && value < 0 ? 'text-[var(--down)]' : measure.unit !== 'share' && value !== null && value > 0 ? 'text-[var(--up)]' : 'text-content-primary')} data-job-measure={measure.key}>
              {headline ?? <MissingValue variant="label" reason={reasonWord(v.unavailable[measure.key])} detail={reasonText(v.unavailable[measure.key])} subject={measure.label} />}
            </p>
            <p className="text-caption text-content-muted"><Term term={measure.key === 'excessPoints' ? 'Points ahead' : measure.key === 'hitRate' ? 'Gaining days' : 'Return after costs'}>{measure.label}</Term>{period ? <span className="font-mono"> · {period}</span> : null}</p>
          </div>
          {P.headline}
        </div>
      ), { level: 2, aside: entry ? <span className="text-caption text-content-muted">{entry.question}</span> : null })}
      {noPositions ? null : frame(equity, <div className="space-y-4">{P.timeline}{P.sample}</div>, { level: 2 })}
      {P.detailProblem}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3" data-report-cards="">
        {groups.overview.map((b) => frame(b, reading(b) ?? (b.served ? <GenericTableView block={b.served} /> : <MissingValue variant="label" reason={reasonWord('not_drawn')} detail={reasonText('not_drawn')} subject={b.title} />), {
          aside: b.state === 'ok' && (full(b) !== null) ? <Link href={href('overview', b.id)} aria-label={`Open ${b.title}`} className="inline-flex min-h-6 items-center text-label-sm text-content-primary underline underline-offset-2">Open</Link> : null,
        }))}
        <div data-result-block="checks-summary" className="min-w-0">
          <BlockFrame title="Checks" level={3} className="h-full" aside={<Link href={href('checks')} aria-label="Open the checks" className="inline-flex min-h-6 items-center text-label-sm text-content-primary underline underline-offset-2">Open</Link>}>
            {P.checkStrip}
          </BlockFrame>
        </div>
      </div>
    </div>
  )

  const checkBody = (b: ResolvedBlock): React.ReactNode => {
    switch (b.id) {
      case 'honesty.checks':
        return guards ? <div className="space-y-3"><GuardWarning guards={guards} checksHref={href('checks')} /><CheckRows guards={guards} source={depth !== 'guided'} /></div> : null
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

  const checks = (
    <div className="space-y-5" data-report-checks="">
      <div className="flex flex-wrap items-baseline gap-x-4 gap-y-2">
        {guards ? <span className="font-mono text-2xl tabular-nums text-content-primary" data-guard-summary="">{guardCount(guards)}</span> : null}
        <span className="text-body-sm text-content-muted" data-keep-rule="">{guards ? (guardsHold(guards) ? 'Every guard that applies holds, so it can be kept.' : 'Keep needs every guard that applies to hold.') : 'Keep needs every guard that applies to hold.'}</span>
      </div>
      {guards ? <CheckKey /> : null}
      <div className="grid gap-4 lg:grid-cols-2">
        {[...groups.checks].sort((x, y) => checkPlace(x.id) - checkPlace(y.id)).map((b) => frame(b, checkBody(b), { className: WIDE_CHECKS.has(b.id) ? 'lg:col-span-2' : undefined, id: b.id === 'honesty.envelope' ? 'what-was-tested' : undefined }))}
      </div>
    </div>
  )

  const variants = isSet ? (
    <div className="space-y-5" data-report-variants="">
      <SetView results={r} depth={depth} />
      <SetResults results={r} />
    </div>
  ) : null

  const sentence = (
    <span className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
      {family ? <FamilyMark family={family} className="items-start [&>span:last-child]:whitespace-normal [&>span:first-child]:mt-[0.45em]">{r.statement}</FamilyMark> : <span>{r.statement}</span>}
      {entry ? <span data-job={entry.id}><Tag className="h-auto py-0.5 text-caption"><span className="mr-1.5 text-content-muted">Job</span>{entry.name}</Tag></span> : null}
    </span>
  )

  // What kind of run this is, in one line: a single run, or a set and the return it measures.
  const runKind = (
    <span className="text-caption text-content-muted" data-run-kind="">
      {isSet ? `Set of ${r.variants.length} variants · ${basisLabel(r.variants[0]?.returnBasis)}` : `Single ${RUN.one}`}
    </span>
  )
  const variantLine = isSet ? (
    <span className="inline-flex items-center gap-2 text-caption text-content-muted" data-report-variant={v.id} data-variant-chosen={chosen}>
      {`Variant ${v.id} of ${r.variants.length}`}
      {chosen === 'kept' || keptId === v.id ? <span className="text-content-primary" data-kept-mark-line="">· kept</span> : chosen === 'base' ? <span>· the base, none kept</span> : null}
      {chosen === 'asked' ? (
        <span className="text-content-primary" data-variant-values="">· {r.dimensions.map((dim) => `${dim.label} ${dim.labels[dim.values.findIndex((x) => x === v.values[dim.id])] ?? v.values[dim.id]}`).join(', ')}</span>
      ) : null}
    </span>
  ) : null

  // The title row's facts and actions wrap on a narrow screen; nothing is cut off.
  const actions = (
    <div className="flex min-w-0 max-w-[calc(100vw-2rem)] flex-wrap items-center gap-x-4 gap-y-2" data-report-actions="">
      {runKind}
      {variantLine}
      {chosen === 'asked' ? (
        <Link href={reportHref(r.id, { tab: 'variants' })} className="inline-flex min-h-6 items-center text-label-sm text-[var(--color-accent)] underline underline-offset-2" data-back-to-set="">
          Back to set
        </Link>
      ) : null}
      <KeepVariant testId={r.id} variantId={v.id} guardsHold={guardsHold(guards)} kept={keptId === v.id} checksHref={href('checks')} />
      <Link href={labHref.compare({ testId: r.id, variantId: v.id })} className="inline-flex min-h-6 items-center text-label-sm text-[var(--color-accent)] underline underline-offset-2" data-compare-entry="">
        Compare with…
      </Link>
      <DepthSwitch depth={depth} lab={viewer.role === 'admin'} />
    </div>
  )

  return (
    <div className="space-y-5" data-run-report={tab}>
      <PageFrame
        title={title}
        path={{ steps: [{ label: r.statement, href: labHref.thesis(r.thesisId) }, { label: title }] }}
        actions={actions}
        sentence={sentence}
        tabs={<LabTabs items={tabs} activeKey={tab} label="Run report" />}
      >
        <div className="space-y-5">
          {own?.staleDays ? (
            <StatePrompt id="lab.run.stale" params={{ count: `${own.staleDays} ${own.staleDays === 1 ? 'day' : 'days'}` }} actions={(copy) => <Link href={labHref.newRun(r.thesisId)} className={buttonClass({ variant: 'secondary', size: 'sm' })}>{copy.primary}</Link>} />
          ) : null}
          {tab === 'checks' ? checks : tab === 'variants' ? variants : overview}
        </div>
      </PageFrame>
      <PastDataNote />
    </div>
  )
}
