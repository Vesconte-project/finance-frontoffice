import Link from 'next/link'
import EquityChart from '@/components/model-lab/EquityChart'
import AvailTag from '@/components/model-lab/frame/AvailTag'
import BeingBuilt, { BeingBuiltCell } from '@/components/ui/BeingBuilt'
import MissingValue from '@/components/ui/MissingValue'
import { boardElement } from '@/lib/model-lab/board-elements'
import { familyColor } from '@/lib/model-lab/frame'
import { fallText, percentText, pointsText, signTone, why, type CheckLine, type CostBar, type HeadlineBars } from '@/lib/model-lab/results-view'
import { PICKED_AFTER_RESULTS } from '@/lib/model-lab/checks'
import { cn } from '@/lib/utils'
import { GlyphMark, ZeroBar, toneClass } from './marks'

/*
 * The Overview of round-3 RunReport: the headline with the run and its benchmark as two bars,
 * the return over time (the run in its family's hue, the benchmark dotted), and three cards
 * that open their tabs: Worst fall, Trades and costs, Checks. Every value is served; a part
 * the platform does not serve yet is "Being built" at its place and size.
 */

/** The headline's right side: "This run" and the benchmark as bars from zero, each with its served percent. */
export function HeadlineBarsView({ bars, benchmark, family }: { bars: HeadlineBars; benchmark: string; family: string | null }) {
  const max = Math.max(Math.abs(bars.run ?? 0), Math.abs(bars.benchmark ?? 0), 1)
  return (
    <div className="grid grid-cols-[4.5rem_minmax(0,1fr)_4.5rem] items-center gap-x-3 gap-y-2 text-body-sm" data-headline-bars="" {...boardElement('run.headline-bars')}>
      <span className="text-content-primary">This run</span>
      {bars.run === null ? <BeingBuiltCell subject="This run" height={10} /> : <ZeroBar value={bars.run} max={max} color={familyColor(family)} width="100%" />}
      <span className="text-right font-mono text-[13px] tabular-nums text-content-primary" data-headline-run="">{bars.run === null ? null : percentText(bars.run)}</span>
      <span className="text-content-secondary">{benchmark}</span>
      {bars.benchmark === null ? <BeingBuiltCell subject={benchmark} height={10} /> : <ZeroBar value={bars.benchmark} max={max} color="var(--network-node)" width="100%" />}
      <span className="text-right font-mono text-[13px] tabular-nums text-content-secondary" data-headline-benchmark="">{bars.benchmark === null ? null : percentText(bars.benchmark)}</span>
    </div>
  )
}

/** "Return over time": the run after costs in its family's hue and the benchmark dotted, with their ends written. */
export function ReturnChart({ dates, run, benchmark, benchmarkName, family }: { dates: readonly string[] | null; run: readonly number[] | null; benchmark: readonly number[] | null; benchmarkName: string; family: string | null }) {
  if (!dates?.length || !run?.length) {
    return <BeingBuilt size="chart" height={370} label="Return over time" headingLevel="h2" element="run.return-chart">The run after costs and its benchmark, day by day.</BeingBuilt>
  }
  const items = [
    { name: 'This run, after costs', series: run, color: familyColor(family) },
    ...(benchmark?.length === run.length ? [{ name: benchmarkName, series: benchmark, color: 'var(--network-node)', dash: '2 3' }] : []),
  ]
  return (
    <section aria-label="Return over time" className="rounded-md border border-[var(--line)] bg-[var(--surface)] px-6 py-5" {...boardElement('run.return-chart')}>
      <h2 className="text-card-title text-content-primary">Return over time</h2>
      <div className="mt-2.5">
        <EquityChart dates={dates} items={items} label={`Return over time: this run after costs${items.length > 1 ? ` and ${benchmarkName}` : ''}`} height={290} />
      </div>
    </section>
  )
}

function Card({ title, href, element, children }: { title: string; href: string | null; element: string; children: React.ReactNode }) {
  return (
    <section aria-label={title} className="flex min-w-0 flex-col rounded-md border border-[var(--line)] bg-[var(--surface)] px-[18px] py-4" data-overview-card={element} {...boardElement(element)}>
      <div className="mb-2.5 flex items-baseline justify-between gap-3">
        <h2 className="text-card-title text-content-primary">{title}</h2>
        {href ? <Link href={href} aria-label={`Open ${title}`} className="inline-flex min-h-6 items-center text-label-sm text-content-primary underline-offset-2 hover:underline">Open</Link> : null}
      </div>
      {children}
    </section>
  )
}

/**
 * Worst fall: the run's served deepest fall (ENG-374), beside its benchmark's (not served yet:
 * Being built in place). With neither a value nor a reason (an older backend), Being built too.
 */
export function WorstFallCard({ fall, missing, benchmark, family, href }: { fall: number | null; missing: Readonly<{ word: string; detail: string }> | null; benchmark: string; family: string | null; href: string | null }) {
  return (
    <Card title="Worst fall" href={href} element="run.card-worst-fall">
      {fall === null ? (
        <p className="font-mono text-2xl">{missing ? <MissingValue variant="label" reason={missing.word} detail={missing.detail} subject="Worst fall" /> : <BeingBuiltCell subject="Worst fall" width={96} height={28} />}</p>
      ) : (
        <p className="font-mono text-2xl tabular-nums text-content-primary" data-worst-fall="">{fallText(fall)}</p>
      )}
      <div className="mt-3 grid grid-cols-[2.75rem_minmax(0,1fr)] items-center gap-x-3 gap-y-2 text-caption">
        <span className="text-content-primary">Run</span>
        {fall === null ? <BeingBuiltCell subject="Run" height={8} /> : <ZeroBar value={fall} max={Math.abs(fall)} color={familyColor(family)} width="100%" height={8} />}
        <span className="text-content-primary">{benchmark}</span>
        <BeingBuiltCell subject={`${benchmark} worst fall`} height={8} />
      </div>
      <div className="mt-3"><BeingBuiltCell subject={`How far ${benchmark} fell`} width={140} height={18} /></div>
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
 * Checks: how many of the "Does it hold up?" rows hold, one glyph each, then the luck part:
 * its glyphs on the internal plan, "Locked · plan" below it (FV-37).
 */
export function ChecksCard({ lines, locked, luck, luckLocked, href, pickedAfter = false, reason = null }: { lines: readonly CheckLine[] | null; locked: boolean; luck: readonly CheckLine[] | null; luckLocked: boolean; href: string | null; pickedAfter?: boolean; reason?: string | null }) {
  // With no rows, the served reason for the families in its own words; "Not evaluated" only with none.
  const none = why(reason, 'Not evaluated')
  const holds = lines?.filter((l) => l.glyph === 'holds').length ?? 0
  return (
    <Card title="Checks" href={href} element="run.card-checks">
      {locked ? (
        <div className="flex items-center gap-2"><AvailTag tag="Locked · plan" /><span className="text-caption text-content-muted">Not shown on your plan.</span></div>
      ) : lines && lines.length ? (
        <>
          <p className="font-mono text-2xl tabular-nums text-content-primary" data-checks-tally="">{`${holds} of ${lines.length}`}</p>
          <p className="mt-2.5 flex flex-wrap gap-1" aria-label="Each check">{lines.map((l) => <GlyphMark key={l.id} glyph={l.glyph} />)}</p>
          {pickedAfter ? <p className="mt-2"><span className="rounded-sm border border-[var(--text)] px-1 text-caption text-content-primary" data-picked-after-tag="">{PICKED_AFTER_RESULTS}</span></p> : null}
        </>
      ) : (
        <p className="text-caption text-content-muted"><MissingValue variant="label" reason={none.word} detail={none.detail} subject="Checks" /></p>
      )}
      <p className="mt-3 flex items-center gap-2 text-caption text-content-secondary" data-luck-line="">
        Luck
        {luckLocked ? <AvailTag tag="Locked · plan" /> : luck ? <span className="flex gap-1">{luck.map((l) => <GlyphMark key={l.id} glyph={l.glyph} />)}</span> : null}
      </p>
    </Card>
  )
}

export const headlineTone = (value: number | null) => cn(toneClass(signTone(value)))
export { pointsText }
