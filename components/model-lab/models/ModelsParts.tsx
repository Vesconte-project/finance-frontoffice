import Link from 'next/link'
import AvailTag from '@/components/model-lab/frame/AvailTag'
import FamilyMark from '@/components/model-lab/frame/FamilyMark'
import Sparkline from '@/components/model-lab/Sparkline'
import BeingBuilt, { BeingBuiltBadge, BeingBuiltCell, BeingBuiltHead } from '@/components/ui/BeingBuilt'
import { buttonClass } from '@/components/ui/Button'
import type { Availability } from '@/lib/model-lab/availability'
import { boardElement } from '@/lib/model-lab/board-elements'
import type { FamilyHue } from '@/lib/model-lab/frame'
import { labHref } from '@/lib/model-lab/ia'
import { stocksLabel } from '@/lib/model-lab/lab-home'
import { pointsText, type ModelRowView } from '@/lib/model-lab/models-view'
import { horizonWords, type JoinGroup } from '@/lib/model-lab/panel-join'
import { ratingName, type RatingsRead } from '@/lib/model-lab/ratings'
import { percent } from '@/lib/model-lab/runs-view'
import { formatDay } from '@/lib/format-date'
import { callCount, confidenceText, inWord, type BarrierOutcomes, type DailyCall, type LiveSlots } from '@/lib/model-lab/daily'
import { planName } from '@/lib/model-lab/frame'
import { cn } from '@/lib/utils'

/*
 * The round-3 Models board, part by part. Every part the platform serves draws its served
 * facts; every part it does not stays in its place at its board size as "Being built"
 * (FV-36, FV-37), with the board-element id the guard reads (`lib/model-lab/board-elements.ts`).
 */

/** The four columns of a job's table: model and stocks · result · today · status (board 354 / 482 / 224 / 140). */
export const MODEL_GRID = 'md:grid md:grid-cols-[minmax(0,354fr)_minmax(0,482fr)_minmax(0,224fr)_minmax(0,140fr)] md:gap-x-6'

const EYEBROW = 'font-mono text-[12px] uppercase tracking-[0.12em] text-content-muted'

/** Two cards over the list: the live slots and the three ways a model runs. */
export function ModelsOverview({ slots, statements, className }: { slots: LiveSlots | null; statements: ReadonlyMap<string, string>; className?: string }) {
  return (
    <div className={cn('grid items-start gap-5 md:grid-cols-2', className)} data-models-overview="">
      {slots ? (
        <SlotsCard slots={slots} statements={statements} />
      ) : (
        <BeingBuilt size="block" height={156} label="Live slots" headingLevel="h2" element="models.live-slots">
          How many models your plan runs each day, and which ones.
        </BeingBuilt>
      )}
      <section aria-labelledby="how-a-model-runs" className="rounded-md border border-[var(--line)] bg-[var(--surface)] px-5 py-4" {...boardElement('models.how-runs')}>
        <h2 id="how-a-model-runs" className="text-card-title text-content-primary">How a model runs</h2>
        <ol className="mt-3 grid gap-3 max-md:sm:grid-cols-3 max-md:sm:gap-0 lg:grid-cols-3 lg:gap-0">
          <RunWay mark="ring" name="Kept" what="Saved, no daily calls" tag={<AvailTag tag="Available" />} />
          <RunWay mark="half" name="Paper" what="Daily calls, tracked" tag={<BeingBuiltBadge />} />
          <RunWay mark="dot" name="Live" what="Daily calls and alerts" tag={<BeingBuiltBadge />} />
        </ol>
        <p className="mt-3 text-caption text-content-muted">Paper and live each use a slot.</p>
      </section>
    </div>
  )
}

/** The plan's live slots: each one empty or running a model. */
function SlotsCard({ slots, statements }: { slots: LiveSlots; statements: ReadonlyMap<string, string> }) {
  const used = slots.slots.filter((s) => s !== null).length
  const plan = planName(slots.plan)?.replace(' plan', '') ?? slots.plan
  return (
    <section aria-labelledby="live-slots" className="rounded-md border border-[var(--line)] bg-[var(--surface)] px-5 py-4" {...boardElement('models.live-slots')} data-live-slots="">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="live-slots" className="text-card-title text-content-primary">Live slots</h2>
        <span className="font-mono text-[13px] tabular-nums text-content-primary">{used} of {slots.slots.length} used</span>
      </div>
      <ol className="mt-3 grid grid-cols-3 gap-2">
        {slots.slots.map((model, i) => (
          <li key={i} className={cn('flex min-h-10 min-w-0 items-center justify-between gap-2 rounded-[3px] border px-3 py-2', model ? 'border-[var(--line-strong)]' : 'border-dashed border-[var(--line-strong)]')} data-slot={model ?? 'empty'}>
            <span className="font-mono text-[12px] uppercase tracking-[0.08em] text-content-muted">Slot {i + 1}</span>
            <span className="min-w-0 truncate text-caption text-content-secondary" title={model ? statements.get(model) : undefined}>{model ? statements.get(model) ?? 'A model' : 'Empty'}</span>
          </li>
        ))}
      </ol>
      <div className="mt-3 flex items-center justify-between gap-3 text-caption">
        <span className="inline-flex items-center gap-2 text-content-secondary">
          <span aria-hidden="true" className="flex gap-[3px]">{slots.slots.map((_, i) => <span key={i} className="h-[7px] w-[9px] rounded-[1px] bg-content-primary" />)}</span>
          {plan} · {slots.slots.length} {slots.slots.length === 1 ? 'slot' : 'slots'}
        </span>
        <Link href="/pricing" className="text-content-primary underline-offset-2 hover:underline">See plans</Link>
      </div>
    </section>
  )
}

function RunWay({ mark, name, what, tag }: { mark: 'ring' | 'half' | 'dot'; name: string; what: string; tag: React.ReactNode }) {
  const shape = mark === 'ring' ? 'border border-content-primary' : mark === 'half' ? 'border border-content-primary bg-[linear-gradient(90deg,var(--text)_50%,transparent_50%)]' : 'bg-content-primary'
  return (
    <li className="min-w-0 max-md:sm:border-l max-md:sm:border-[var(--line)] max-md:sm:px-4 max-md:sm:first:border-l-0 max-md:sm:first:pl-0 lg:border-l lg:border-[var(--line)] lg:px-4 lg:first:border-l-0 lg:first:pl-0">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-2 text-[14px] font-medium text-content-primary">
          <span aria-hidden="true" className={cn('inline-block h-[10px] w-[10px] rounded-full', shape)} />
          {name}
        </span>
        {tag}
      </div>
      <p className="mt-1 text-caption text-content-muted">{what}</p>
    </li>
  )
}

/** The column heads of one job's table. */
export function GroupHead({ measure, today }: { measure: string; today: boolean }) {
  return (
    <div className={cn('hidden border-b border-[var(--line)] pb-2', MODEL_GRID)} aria-hidden="true">
      <span className={EYEBROW}>Model and stocks</span>
      <span className={EYEBROW}>{measure}</span>
      {today ? <span className={EYEBROW}>Today</span> : <span><BeingBuiltHead><span className={EYEBROW}>Today</span></BeingBuiltHead></span>}
      <span className={EYEBROW}>Status</span>
    </div>
  )
}

/** One kept model: what it is, its result from its own run, today's calls and its status. */
export function ModelRow({ row, held, beat, calls, outcomes, className }: {
  row: ModelRowView
  held: ReadonlySet<FamilyHue>
  beat: boolean
  /** Today's calls, when served. */
  calls: readonly DailyCall[] | null
  /** A gain-before-loss model's outcomes, when served. */
  outcomes: BarrierOutcomes | null
  className?: string
}) {
  const { model } = row
  const stocks = row.assets ? stocksLabel(row.assets) : null
  return (
    <li className={cn('grid gap-3 border-b border-[var(--line)] py-4 max-md:grid-cols-2 max-md:gap-x-4 md:items-center md:py-5', MODEL_GRID, className)} data-model-row={model.id}>
      <div className="min-w-0 space-y-1.5 max-md:col-span-2">
        <Link href={labHref.model(model.id)} className="block text-[15px] font-medium text-content-primary underline-offset-2 hover:underline" title={model.statement}>
          <FamilyMark family={row.family} held={held}>
            <span className="line-clamp-2 whitespace-normal">{model.statement}</span>
          </FamilyMark>
        </Link>
        <p className="flex flex-wrap items-center gap-x-1.5 pl-5 text-caption text-content-muted" data-model-kind="">
          {row.kind ? <span>{row.kind}</span> : <BeingBuiltCell subject="Model kind" width={96} height={20} />}
          <span aria-hidden="true">·</span>
          {row.horizonDays ? <span>{horizonWords(row.horizonDays)}</span> : <BeingBuiltCell subject="Horizon" width={96} height={20} />}
        </p>
        <p className="flex flex-wrap items-center gap-2 pl-5 text-caption text-content-muted">
          {stocks ? <span className="rounded-[3px] border border-[var(--line)] px-1.5 font-mono text-[12px]" title={row.assets?.join(', ')}>{stocks}</span> : <BeingBuiltCell subject="Stocks" width={110} height={20} />}
          <span>{row.family === 'Other' ? null : row.family}</span>
        </p>
      </div>
      <div className="min-w-0 space-y-3 max-md:col-span-2">
        <ResultCell row={row} beat={beat} />
        {model.job === 'barrier' ? (outcomes ? <WinsLosses outcomes={outcomes} /> : <BeingBuiltCell subject="Wins and losses" width={300} height={56} element="models.outcomes" />) : null}
      </div>
      <div className="min-w-0">
        <span className="mb-1 block text-caption text-content-muted md:hidden">Today</span>
        {calls ? <TodayCell calls={calls} job={model.job ?? null} modelId={model.id} /> : <BeingBuiltCell subject="Today’s calls" width={150} height={40} element="models.today" />}
      </div>
      <div className="min-w-0 space-y-1.5 text-caption">
        <p className="inline-flex items-center gap-2 text-[14px] text-content-primary">
          <span aria-hidden="true" className="inline-block h-[10px] w-[10px] rounded-full border border-content-primary" />
          {model.standing ? 'Kept' : 'Earlier keep'}
        </p>
        <p className="text-content-muted">
          <span className="font-mono tabular-nums" title="Variant">{model.variantId}</span> · <time dateTime={model.kept.keptAt} className="font-mono tabular-nums">{formatDay(model.kept.keptAt) ?? model.kept.keptAt}</time>
        </p>
        <span className="flex flex-wrap items-center gap-2">
          <button type="button" disabled className={cn(buttonClass({ variant: 'secondary', size: 'sm' }), 'h-8 opacity-60')} title="Daily calls are being built">Run daily</button>
          <BeingBuiltBadge />
        </span>
      </div>
    </li>
  )
}

/** Today's calls: "5 in, of 8" with its bar and the calls behind it; one stock reads as its call. */
function TodayCell({ calls, job, modelId }: { calls: readonly DailyCall[]; job: string | null; modelId: string }) {
  const { inCount, of } = callCount(calls)
  if (of === 1) {
    const [c] = calls
    return (
      <div className="min-w-0 space-y-1" {...boardElement('models.today')} data-today={modelId}>
        <p className="flex items-center gap-2 text-[14px] text-content-primary">
          <CallMark call={c} />
          {c.in ? inWord(job) : 'Out'}
          <span className="font-mono text-[12px] tabular-nums text-content-muted">{confidenceText(c.confidence)}</span>
        </p>
        <p className="text-caption text-content-muted">{c.symbol} only</p>
      </div>
    )
  }
  return (
    <div className="min-w-0 space-y-1.5" {...boardElement('models.today')} data-today={modelId}>
      <p className="text-caption text-content-muted"><span className="mr-1 font-mono text-[16px] tabular-nums text-content-primary">{inCount}</span>in, of {of}</p>
      <span aria-hidden="true" className="block h-[4px] w-[150px] max-w-full rounded-full bg-[var(--line)]">
        <span className="block h-full rounded-full bg-content-primary" style={{ width: `${(inCount / of) * 100}%` }} />
      </span>
      <details className="text-caption">
        <summary className="cursor-pointer text-content-primary underline-offset-2 hover:underline">See calls</summary>
        <ul className="mt-1.5 space-y-0.5">
          {calls.map((c) => (
            <li key={c.symbol} className="flex items-center gap-2 font-mono text-[12px] tabular-nums text-content-secondary">
              <CallMark call={c} />
              <span className="w-12">{c.symbol}</span>
              {confidenceText(c.confidence)}
            </li>
          ))}
        </ul>
      </details>
    </div>
  )
}

/** ▲ in, ○ out. */
export function CallMark({ call }: { call: DailyCall }) {
  return call.in ? (
    <svg viewBox="0 0 10 10" width="10" height="10" role="img" aria-label="In" className="shrink-0 fill-current text-content-primary"><path d="M5 1 9.5 9h-9z" /></svg>
  ) : (
    <svg viewBox="0 0 10 10" width="10" height="10" role="img" aria-label="Out" className="shrink-0 text-content-muted"><circle cx="5" cy="5" r="3.6" fill="none" stroke="currentColor" strokeWidth="1.3" /></svg>
  )
}

/** A gain-before-loss model's test trades: which barrier each met first. */
function WinsLosses({ outcomes }: { outcomes: BarrierOutcomes }) {
  const parts = [
    { key: 'gain', label: 'gain first', value: outcomes.gainFirst, fill: 'var(--up)' },
    { key: 'neither', label: 'neither', value: outcomes.neither, fill: 'var(--text-small)' },
    { key: 'loss', label: 'loss first', value: outcomes.lossFirst, fill: 'var(--down)' },
  ]
  return (
    <div className="max-w-[300px] space-y-1.5" {...boardElement('models.outcomes')} data-outcomes="">
      <p className="text-caption text-content-secondary">Wins and losses</p>
      <span className="flex h-[8px] gap-[2px]" role="img" aria-label={parts.map((p) => `${p.value}% ${p.label}`).join(', ')}>
        {parts.map((p) => <span key={p.key} className="h-full rounded-[2px]" style={{ width: `${p.value}%`, background: p.fill }} />)}
      </span>
      <p className="flex flex-wrap gap-x-3 font-mono text-[12px] tabular-nums text-content-muted">
        {parts.map((p) => <span key={p.key}>{p.value}% {p.label}</span>)}
      </p>
    </div>
  )
}

/** The model's own run: its path against the benchmark (dashed) and its result after costs. */
function ResultCell({ row, beat }: { row: ModelRowView; beat: boolean }) {
  const r = row.result
  if (!r) return <BeingBuiltCell subject="Result after costs" width={300} height={40} element="models.result" />
  const points = beat && r.excessPoints !== null
  return (
    <div className="flex min-w-0 items-center gap-4" {...boardElement('models.result')} data-model-result="">
      {r.sparkline && r.sparkline.thesis.length > 1 ? (
        <Sparkline thesis={r.sparkline.thesis} benchmark={r.sparkline.benchmark} width={170} height={40} label={`This model against ${r.benchmark}, its own run`} className="shrink-0" />
      ) : null}
      <div className="min-w-0">
        <p className={cn('font-mono text-[20px] tabular-nums', (points ? r.excessPoints! : r.returnAfterCosts) < 0 ? 'text-[var(--down)]' : 'text-[var(--up)]')}>
          {points ? pointsText(r.excessPoints!) : percent(r.returnAfterCosts)}
        </p>
        <p className="font-mono text-[12px] tabular-nums text-content-muted">
          {points || r.benchmarkReturn !== null ? `${percent(r.returnAfterCosts)} vs ${r.benchmark} ${r.benchmarkReturn !== null ? percent(r.benchmarkReturn) : ''}`.trim() : 'after costs'}
        </p>
      </div>
    </div>
  )
}

/** The panel row inside a job: the models that share job, stocks and horizon (BE-42), and the way to build one. */
export function PanelRow({ group, served, member }: { group: JoinGroup | null; served: boolean; member: string | null }) {
  const href = member ? labHref.panelBuild(member) : null
  return (
    <div className="flex min-h-[50px] flex-wrap items-center gap-x-4 gap-y-2 border-b border-[var(--line)] py-3" {...boardElement('models.panel-row')} data-panel-row="">
      <span className="inline-flex items-center gap-2 text-[15px] font-medium text-content-primary">
        <PanelGlyph />
        Panel
      </span>
      {/* The board's "Core panel · Draft": no panel is stored or named yet, so its status stays in place as Being built. */}
      <BeingBuiltCell subject="Panel status" width={96} height={22} element="models.panel-status" />
      {group ? (
        <span className="text-caption text-content-muted max-md:order-last max-md:basis-full" data-panel-facts="">
          {group.size === 1 ? '1 model' : `${group.size} models can join`} · {stocksLabel(group.stocks.assets)} · {horizonWords(group.horizonDays)}
          {group.size === 1 ? <span className="ml-3 text-content-primary">One more model like this</span> : null}
        </span>
      ) : served ? (
        <span className="text-caption text-content-muted max-md:order-last max-md:basis-full">No two models share job, stocks and horizon.</span>
      ) : (
        <span className="max-w-full max-md:order-last max-md:basis-full"><BeingBuiltCell subject="Who can join" width={320} height={24} className="max-w-full" /></span>
      )}
      <span className="ml-auto flex items-center gap-2">
        {href ? <Link href={href} className={cn(buttonClass({ variant: 'secondary', size: 'sm' }), 'h-8')}>Build panel</Link> : null}
      </span>
    </div>
  )
}

export function PanelGlyph({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" className={className}>
      <g fill="none" stroke="currentColor" strokeWidth="1.4">
        <circle cx="5" cy="5" r="2.6" />
        <circle cx="11" cy="5" r="2.6" />
        <circle cx="8" cy="11" r="2.6" />
      </g>
    </svg>
  )
}

/** "Our ratings": the site's fixed-weight ratings, their weights when served, and the way to compare them with a model. */
export function OurRatings({ read, tag, compareHref, className }: { read: RatingsRead; tag: Availability | null; compareHref: string | null; className?: string }) {
  return (
    <section aria-labelledby="our-ratings" className={cn('space-y-3', className)} {...boardElement('models.ratings')} data-our-ratings="">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-2">
        <h2 id="our-ratings" className="flex flex-wrap items-baseline gap-x-4 text-[20px] font-medium text-content-primary">
          Our ratings
          <span className="text-caption font-normal text-content-muted">
            Fixed weights, set by us{read.companies !== null ? ` · ${read.companies} companies` : ''}
          </span>
        </h2>
        <span className="flex items-center gap-3 text-caption">
          {compareHref ? <Link href={compareHref} className="text-content-primary underline-offset-2 hover:underline">Ratings vs models</Link> : <span className="text-content-primary">Ratings vs models</span>}
          {tag ? <AvailTag tag={tag.tag} reason={tag.reason} /> : null}
        </span>
      </div>
      <div className="hidden border-b border-[var(--line)] pb-2 md:grid md:grid-cols-[minmax(0,354fr)_minmax(0,482fr)_minmax(0,224fr)_minmax(0,140fr)] md:gap-x-6" aria-hidden="true">
        <span className={EYEBROW}>Rating</span>
        <span className={EYEBROW}>Weights</span>
        <span className={EYEBROW}>Evidence</span>
        <span><BeingBuiltHead><span className={EYEBROW}>Load</span></BeingBuiltHead></span>
      </div>
      <ul>
        {read.ratings.map((r) => (
          <li key={r.key} className={cn('grid gap-2 border-b border-[var(--line)] py-3 md:items-center', MODEL_GRID)} data-rating-row={r.key}>
            <span className="inline-flex items-center gap-2.5 text-[15px] font-medium text-content-primary">
              <RatingGlyph parts={r.weights?.length ?? 3} />
              {ratingName(r.key)}
            </span>
            {r.weights ? (
              <span className="flex min-w-0 items-center gap-x-4">
                <span className="flex w-[120px] shrink-0 gap-[3px]" role="img" aria-label={r.weights.map((w) => `${w.part} ${w.weight}%`).join(', ')}>
                  {r.weights.map((w, i) => (
                    <span key={w.part} className="h-[4px] rounded-full" style={{ width: `${w.weight}%`, background: i === 0 ? 'var(--text)' : 'var(--text-small)', opacity: i === 0 ? 1 : 0.75 - i * 0.1 }} />
                  ))}
                </span>
                <span className="min-w-0 truncate text-caption text-content-muted">{r.weights.map((w) => `${w.part} ${w.weight}`).join(' · ')}</span>
              </span>
            ) : (
              <BeingBuiltCell subject={`${r.name} weights`} width={330} height={24} />
            )}
            <span><span className="inline-flex h-6 items-center rounded-[3px] border border-dashed border-[var(--line-strong)] px-2 text-caption text-content-muted">Not tested</span></span>
            <span>
              <button type="button" disabled className={cn(buttonClass({ variant: 'secondary', size: 'sm' }), 'h-8 opacity-60')} title="Loading a rating into a thesis is being built">Load</button>
            </span>
          </li>
        ))}
      </ul>
    </section>
  )
}

function RatingGlyph({ parts }: { parts: number }) {
  return (
    <span aria-hidden="true" className="inline-flex gap-[2px]">
      {Array.from({ length: Math.min(5, Math.max(2, parts)) }, (_, i) => (
        <span key={i} className="inline-block h-[5px] rounded-[1px] bg-content-primary" style={{ width: i === 0 ? 8 : 4, opacity: i === 0 ? 1 : 0.55 }} />
      ))}
    </span>
  )
}
