import { Fragment } from 'react'
import Link from 'next/link'
import EquityChart from '@/components/model-lab/EquityChart'
import AvailTag from '@/components/model-lab/frame/AvailTag'
import BeingBuilt, { BeingBuiltCell } from '@/components/ui/BeingBuilt'
import MissingValue from '@/components/ui/MissingValue'
import { boardElement } from '@/lib/model-lab/board-elements'
import { familyColor } from '@/lib/model-lab/frame'
import { fallText, percentText, why, type CheckLine, type CostBar, type HeadlineBars } from '@/lib/model-lab/results-view'
import { PICKED_AFTER_RESULTS } from '@/lib/model-lab/checks'
import { tallyOf, type CheckSummaryRead } from '@/lib/model-lab/check-summary'
import { reasonText } from '@/lib/model-lab/results'
import { MISSING_REASON } from '@/lib/missing-value'
import type { Gap } from '@/lib/model-lab/run-view'
import { cn } from '@/lib/utils'
import { GlyphMark, ZeroBar } from './marks'

/*
 * The Overview of round-3 RunReport: the headline with the run and its benchmark as two bars,
 * the return over time (the run in its family's hue, the benchmark dotted), and three cards
 * that open their tabs: Worst fall, Trades and costs, Checks. Every value is served; a part
 * the platform does not serve yet is "Being built" at its place and size.
 */

/** The headline's right side: "This run" and the benchmark as bars from zero, each with its served percent. */
export function HeadlineBarsView({ bars, benchmark, family, missing = null }: { bars: HeadlineBars; /** Null when the run declared no comparison: it stands alone. */ benchmark: string | null; family: string | null; /** Why the benchmark has no figure, when that is known. */ missing?: Gap | null }) {
  const max = Math.max(Math.abs(bars.run ?? 0), Math.abs(bars.benchmark ?? 0), 1)
  return (
    <div className="grid grid-cols-[4.5rem_minmax(0,1fr)_4.5rem] items-center gap-x-3 gap-y-2 text-body-sm" data-headline-bars="" {...boardElement('run.headline-bars')}>
      <span className="text-content-primary">This run</span>
      {bars.run === null ? <BeingBuiltCell subject="This run" height={10} /> : <ZeroBar value={bars.run} max={max} color={familyColor(family)} width="100%" />}
      <span className="text-right font-mono text-[13px] tabular-nums text-content-primary" data-headline-run="">{bars.run === null ? null : percentText(bars.run)}</span>
      {benchmark === null ? null : (
        <>
          <span className="text-content-secondary">{benchmark}</span>
          {bars.benchmark !== null ? <ZeroBar value={bars.benchmark} max={max} color="var(--network-node)" width="100%" /> : missing ? <MissingValue variant="label" reason={missing.word} detail={missing.detail} subject={benchmark} /> : <BeingBuiltCell subject={benchmark} height={10} />}
          <span className="text-right font-mono text-[13px] tabular-nums text-content-secondary" data-headline-benchmark="">{bars.benchmark === null ? null : percentText(bars.benchmark)}</span>
        </>
      )}
    </div>
  )
}

/** "Return over time": the run after costs in its family's hue and the benchmark dotted, with their ends written. */
export function ReturnChart({ dates, run, benchmark, benchmarkName, family, added = null }: { dates: readonly string[] | null; run: readonly number[] | null; benchmark: readonly number[] | null; benchmarkName: string; family: string | null; /** One more line, which the reader asked for. */ added?: Readonly<{ name: string; series: readonly number[] | null }> | null }) {
  if (!dates?.length || !run?.length) {
    return <BeingBuilt size="chart" height={370} label="Return over time" headingLevel="h2" element="run.return-chart">The run after costs and its benchmark, day by day.</BeingBuilt>
  }
  const items = [
    { name: 'This run, after costs', series: run, color: familyColor(family) },
    ...(benchmark?.length === run.length ? [{ name: benchmarkName, series: benchmark, color: 'var(--network-node)', dash: '2 3' }] : []),
    ...(added?.series?.length === run.length ? [{ name: added.name, series: added.series, color: 'var(--text)', dash: '6 4' }] : []),
  ]
  return (
    <section aria-label="Return over time" className="rounded-md border border-[var(--line)] bg-[var(--surface)] px-6 py-3 sm:py-5" {...boardElement('run.return-chart')}>
      <h2 className="text-card-title text-content-primary">Return over time</h2>
      <div className="mt-2.5">
        <EquityChart dates={dates} items={items} label={`Return over time: ${['this run after costs', ...items.slice(1).map((item) => item.name)].join(', ')}`} height={290} />
      </div>
    </section>
  )
}

function Card({ title, href, element, children }: { title: string; href: string | null; element: string; children: React.ReactNode }) {
  return (
    <section aria-label={title} className="flex h-full min-w-0 flex-col rounded-md border border-[var(--line)] bg-[var(--surface)] px-[18px] py-4" data-overview-card={element} {...boardElement(element)}>
      <div className="mb-2.5 flex items-baseline justify-between gap-3">
        <h2 className="text-card-title text-content-primary">{title}</h2>
        {href ? <Link href={href} aria-label={`Open ${title}`} className="inline-flex min-h-6 items-center text-label-sm text-content-primary underline-offset-2 hover:underline">Open</Link> : null}
      </div>
      {children}
    </section>
  )
}

/** Worst fall: the run's deepest fall, beside its comparison's and that of the one the reader added, on one scale. */
export function WorstFallCard({ fall, missing, others, family, href }: { fall: number | null; missing: Gap | null; others: readonly Readonly<{ name: string; fall: number | null; missing: Gap | null }>[]; family: string | null; href: string | null }) {
  const max = Math.max(...[fall, ...others.map((o) => o.fall)].map((x) => Math.abs(x ?? 0)), 0.1)
  return (
    <Card title="Worst fall" href={href} element="run.card-worst-fall">
      {fall === null ? (
        <p className="font-mono text-2xl">{missing ? <MissingValue variant="label" reason={missing.word} detail={missing.detail} subject="Worst fall" /> : <BeingBuiltCell subject="Worst fall" width={96} height={28} />}</p>
      ) : (
        <p className="font-mono text-2xl tabular-nums text-content-primary" data-worst-fall="">{fallText(fall)}</p>
      )}
      <div className="mt-3 grid grid-cols-[minmax(2.75rem,auto)_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 text-caption">
        <span className="text-content-primary">Run</span>
        {fall === null ? <span className="col-span-2"><BeingBuiltCell subject="Run" height={8} /></span> : <><ZeroBar value={fall} max={max} color={familyColor(family)} width="100%" height={8} /><span className="text-right font-mono tabular-nums">{fallText(fall)}</span></>}
        {others.map((o) => (
          <Fragment key={o.name}>
            <span className="text-content-primary">{o.name}</span>
            {o.fall !== null ? <><ZeroBar value={o.fall} max={max} color="var(--network-node)" width="100%" height={8} /><span className="text-right font-mono tabular-nums text-content-secondary" data-fall-of={o.name}>{Math.abs(o.fall) < 0.05 ? '0.0%' : fallText(o.fall)}</span></> : <span className="col-span-2"><MissingValue variant="label" reason={o.missing?.word ?? MISSING_REASON.notReported} detail={o.missing?.detail} subject={`${o.name} worst fall`} /></span>}
          </Fragment>
        ))}
      </div>
    </Card>
  )
}

/** Trades and costs: the break-even cost per trade, and what was charged on the cost grid's scale. */
export function CostsCard({ bar, missing, href }: { bar: CostBar | null; missing: Readonly<{ word: string; detail: string }> | null; href: string | null }) {
  return (
    <Card title="Trades and costs" href={href} element="run.card-costs">
      {bar ? (
        <>
          <p className="font-mono text-2xl tabular-nums text-content-primary" data-break-even="">{`${Math.round(bar.breakEven)} bps`}</p>
          <div className="relative mt-3 h-2.5 border-b border-[var(--line-soft,var(--line))]" aria-hidden="true">
            <span className="absolute left-0 top-0 h-2.5 rounded-[1px] bg-[var(--down)]" style={{ width: `${(bar.charged / bar.max) * 100}%` }} />
            <span className="absolute -top-2 h-[18px] border-l border-[var(--text)]" style={{ left: `${(bar.breakEven / bar.max) * 100}%` }} />
          </div>
          <div className="mt-1 flex justify-between font-mono text-[12px] text-content-secondary">
            <span>{`${Math.round(bar.charged)} charged`}</span>
            <span>{`${Math.round(bar.max)} bps`}</span>
          </div>
          <p className="mt-1 text-caption text-content-secondary">Break-even cost per trade</p>
        </>
      ) : (
        <>
          <p className="font-mono text-2xl">{missing ? <MissingValue variant="label" reason={missing.word} detail={missing.detail} subject="Break-even cost" /> : null}</p>
          <p className="mt-3 text-caption text-content-secondary">Break-even cost per trade</p>
        </>
      )}
    </Card>
  )
}

/**
 * Checks on the Overview: the three family counts the platform serves in `check_summary`, each
 * on its own, never one total across families (§11 item 1, FV-36), with each row's own mark,
 * then the luck part: its glyphs on the internal plan, "Locked · plan" below it (FV-37). Not
 * served, it says Being built with the served reason; locked by plan, Locked.
 */
export function ChecksCard({ summary, lines, locked, luck, luckLocked, href, pickedAfter = false, reason = null }: { summary: CheckSummaryRead | undefined; lines: readonly CheckLine[] | null; locked: boolean; luck: readonly CheckLine[] | null; luckLocked: boolean; href: string | null; pickedAfter?: boolean; reason?: string | null }) {
  const tally = tallyOf(summary)
  // With no summary and no rows, the served reason for the families in its own words.
  const none = why(reason, 'Not evaluated')
  return (
    <Card title="Checks" href={href} element="run.card-checks">
      {locked || tally.kind === 'locked' ? (
        <div className="flex items-center gap-2" data-overview-checks="locked"><AvailTag tag="Locked · plan" /><span className="text-caption text-content-muted">Not shown on your plan.</span></div>
      ) : (
        <>
          {tally.kind === 'being-built' ? (
            // The counts are not served (an older backend, or unreadable): Being built at the figures' size, with the served reason.
            <div className="space-y-1" data-overview-checks="being-built">
              <BeingBuiltCell subject="Checks counted" height={72} className="w-full" />
              {tally.reason ? <p className="text-caption text-content-muted" data-overview-checks-reason="">{reasonText(tally.reason)}</p> : !lines?.length ? <p className="text-caption text-content-muted"><MissingValue variant="label" reason={none.word} detail={none.detail} subject="Checks" /></p> : null}
            </div>
          ) : (
            <ul className="grid gap-1" data-overview-checks="served">
              {tally.stats.map((st) => (
                <li key={st.family} aria-label={st.name} className="flex min-h-6 items-baseline justify-between gap-3" data-overview-family={st.family}>
                  <span aria-hidden="true" className="text-caption text-content-secondary">{st.label}</span>
                  <span aria-hidden="true" className={cn('tabular-nums text-content-primary', st.word ? 'text-caption' : 'font-mono text-base')} data-overview-figure="">{st.figure}</span>
                </li>
              ))}
            </ul>
          )}
          {/* Each served row's own mark and the picked-after tag stand whatever the counts' state (FV-38, FV-40). */}
          {lines?.length ? <p className="mt-2.5 flex flex-wrap gap-1" aria-label="Each check" data-overview-glyphs="">{lines.map((l) => <GlyphMark key={l.id} glyph={l.glyph} />)}</p> : null}
          {pickedAfter ? <p className="mt-2"><span className="rounded-sm border border-[var(--text)] px-1 text-caption text-content-primary" data-picked-after-tag="">{PICKED_AFTER_RESULTS}</span></p> : null}
        </>
      )}
      <p className="mt-3 flex items-center gap-2 text-caption text-content-secondary" data-luck-line="">
        Luck
        {luckLocked ? <AvailTag tag="Locked · plan" /> : luck ? <span className="flex gap-1">{luck.map((l) => <GlyphMark key={l.id} glyph={l.glyph} />)}</span> : null}
      </p>
    </Card>
  )
}
