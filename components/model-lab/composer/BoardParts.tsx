'use client'

import Link from 'next/link'
import { useId, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import BoardSlot from './BoardSlot'
import AvailTag from '@/components/model-lab/frame/AvailTag'
import PricesStamp from '@/components/model-lab/frame/PricesStamp'
import FamilyMark from '@/components/model-lab/frame/FamilyMark'
import { capabilityTag, type CapabilityBlock, type CapabilityJob, type CapabilityOption, type FeatureEntry } from '@/lib/model-lab/capabilities'
import { aboutTests, catalogueRows, classesGloss, gapText, jobFactCell, learnsText, reportChips, testsText, walkSchedule, type SelectedFeature } from '@/lib/model-lab/composer-board'
import { UNSERVED_PARTS, boardElement, servedPayload } from '@/lib/model-lab/board-elements'
import { CALENDAR_DAYS_PER_YEAR } from '@/lib/model-lab/calendar-days'
import { parseStep, type ComposerStep } from '@/lib/model-lab/composer-steps'
import type { Plan } from '@/lib/model-lab/contract'
import type { FamilyHue } from '@/lib/model-lab/frame'
import { IDEAS } from '@/lib/model-lab/ideas'
import { labHref } from '@/lib/model-lab/ia'
import { formatDay, formatFullDay, formatMonth } from '@/lib/format-date'
import MissingValue from '@/components/ui/MissingValue'
import type { PricesOnFileState } from '@/lib/model-lab/price-spans'
import { composerStamp, type DatasetStamp } from '@/lib/model-lab/dataset'
import { useResolvedDataset } from './ResolvedDataset'
import { cn } from '@/lib/utils'
import StatePrompt from '@/components/ui/StatePrompt'
import { buttonClass } from '@/components/ui/Button'
import Skeleton from '@/components/ui/Skeleton'
import { confidenceScale, emaSmooth, heldDays, heldSpans, rulesNotDrawn, type ConfidenceRead, type ConfidenceRuleSettings } from '@/lib/model-lab/confidence'
import type { ThesisContext } from '@/lib/model-lab/theses'
import { runContextView, type ContextPart, type RunContextView } from '@/lib/model-lab/thesis-context-view'
import { modelCardView, type ModelCardPrice } from '@/lib/model-lab/model-card'

/*
 * The round-3 composer boards' blocks (Composer1..7) beyond the settings themselves. Each
 * draws served fields only; where nothing is served the element keeps its place and size as
 * "Being built" (FV-36, FV-37). Board element ids are registered in `board-elements.ts`.
 */

type Viewer = Readonly<{ plan: Plan }>

function SubHead({ children, aside, id }: { children: React.ReactNode; aside?: React.ReactNode; id?: string }) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-2">
      <h3 id={id} className="text-card-title text-content-primary">{children}</h3>
      {aside ? <span className="font-mono text-caption text-content-muted">{aside}</span> : null}
    </div>
  )
}

/**
 * Composer0..7, beside the title: "Prices to Nov 11, 2026", marked for the step on screen
 * (`?step=` changes in place). It reads the research dataset a new run would use from the
 * capabilities (`stamp`, finance-backend #207 top-level `dataset`) on every step; once the stocks
 * resolve, the resolution's own `resolved.dataset` takes its place. A cutoff not recorded, or a
 * dataset served as null, names the served reason in the dashed mark; only a platform that sends
 * neither key keeps it in place as Being built (ENG-827, as the Lab home's stamp).
 */
export function PricesTo({ stamp, first }: { stamp: DatasetStamp; first?: ComposerStep }) {
  const step = parseStep(useSearchParams().get('step'), first)
  const shown = composerStamp(useResolvedDataset(), stamp)
  const element = `composer-${step}.prices-to`
  // Drawn beside the title, outside the composer's provider: its payload is the stamp it reads.
  return (
    <BoardSlot element={element} payload={servedPayload({ fields: shown.state === 'not-served' ? [] : ['dataset'] })} placeholder={{ kind: 'cell', subject: 'Prices to', width: 180, height: 32 }}>
      {() => <PricesStamp stamp={shown} element={element} width={180} height={32} className="justify-center rounded-full border border-[var(--line)] px-3" />}
    </BoardSlot>
  )
}

/* ---------- Composer1: the job ---------- */

/** A small static picture of what each job asks (Composer1 tiles): a line against a dashed one, a barrier dot, bars… */
export function JobGlyph({ job }: { job: string }) {
  const common = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.5, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const }
  let body: React.ReactNode
  switch (job) {
    case 'beat':
      body = (
        <>
          <path d="M2 26 L20 22 L34 24 L52 16 L70 14 L88 8" {...common} className="text-[var(--accent)]" />
          <path d="M2 28 L30 25 L60 22 L88 16" {...common} strokeDasharray="3 3" className="text-content-muted" />
        </>
      )
      break
    case 'rise':
      body = (
        <>
          <path d="M2 24 L88 24" {...common} strokeDasharray="3 3" className="text-content-muted" />
          <path d="M2 26 L22 25 L40 22 L60 16 L88 8" {...common} />
        </>
      )
      break
    case 'barrier':
      body = (
        <>
          <path d="M2 10 L88 10 M2 30 L88 30" {...common} className="text-content-muted" />
          <path d="M2 20 L18 22 L32 18 L48 16 L60 11" {...common} />
          <circle cx="60" cy="10" r="2.5" fill="currentColor" />
        </>
      )
      break
    case 'size':
      body = <path d="M4 20 V14 M14 20 V24 M24 20 V10 M34 20 V26 M44 20 V16 M54 20 V22 M64 20 V12 M74 20 V24 M84 20 V17 M2 20 H88" {...common} />
      break
    case 'crash':
      body = (
        <>
          <path d="M2 30 L88 30" {...common} strokeDasharray="3 3" className="text-content-muted" />
          <path d="M2 10 L20 9 L34 12 L46 11 L58 28 L74 26 L88 24" {...common} />
        </>
      )
      break
    case 'risk':
      body = <path d="M2 20 L10 19 L16 21 L24 20 L30 10 L36 30 L42 12 L48 26 L56 20 L70 21 L88 20" {...common} />
      break
    case 'rank':
      body = <path d="M2 6 H86 M2 12 H70 M2 18 H58 M2 24 H44 M2 30 H30" {...common} strokeWidth={2.5} strokeLinecap="butt" />
      break
    case 'rating':
      body = <path d="M2 30 H14 V24 H2 Z M20 30 H32 V20 H20 Z M38 30 H50 V16 H38 Z M56 30 H68 V10 H56 Z M74 30 H86 V4 H74 Z" {...common} />
      break
    default:
      body = <path d="M2 20 L30 16 L60 22 L88 14" {...common} />
  }
  return (
    <svg viewBox="0 0 90 36" width="90" height="36" aria-hidden="true" className="my-1 text-content-primary max-sm:hidden" data-job-glyph={job}>
      {body}
    </svg>
  )
}

/** One job fact in its table cell: the served value, the dashed mark with its reason, or Being built at the cell's size. */
function JobFactTd({ job, field, subject, width }: { job: CapabilityJob; field: 'measure' | 'classes' | 'benchmark_role'; subject: string; width: number }) {
  const cell = jobFactCell(job, field)
  // Served rows are a little taller: the heads lose their badge line, and the table keeps its board size.
  return (
    <td className={cn('pr-3', cell.kind === 'being-built' ? 'py-1.5' : 'py-2.5')} data-job-fact={field}>
      <BoardSlot link={{ field: `job.facts:${job.id}` }} placeholder={{ kind: 'cell', subject: `${job.name} ${subject}`, width, height: 20 }}>
        {() => (
          // The value keeps the Being built slot's height, so the table keeps its board size once served.
          <span className="inline-flex min-h-[26px] items-center">
            {cell.kind === 'value' ? <span className={cn('text-caption text-content-primary', field === 'classes' && 'font-mono', field !== 'measure' && 'whitespace-nowrap')}>{cell.text}</span>
              : cell.kind === 'missing' ? <MissingValue variant="mark" reason={cell.word} detail={cell.detail} subject={`${job.name} ${subject}`} /> : null}
          </span>
        )}
      </BoardSlot>
    </td>
  )
}

/** A fact column's head: plain once any job serves its facts, else with the Being built badge. */
function FactHead({ children }: { children: string }) {
  return <th scope="col" className="py-2 pr-3 font-normal"><BoardSlot link={{ field: 'job.facts' }} placeholder={{ kind: 'head', text: children }}>{() => children}</BoardSlot></th>
}

/**
 * Composer1 "What the job decides": each job's row with what it is judged on, its classes and
 * the benchmark's part (served `measure`, `classes`, `benchmark_role`), then the report blocks it
 * shows (served `result_blocks`, each with its served availability). A backend that does not
 * serve the facts yet leaves those columns Being built: each fact cell and head is its own slot
 * (ENG-975), so the served job names and report blocks stay drawn.
 */
export function JobDecides({ jobs, chosen, blocks }: { jobs: readonly CapabilityJob[]; chosen: CapabilityJob | null; blocks: readonly CapabilityBlock[] }) {
  const [more, setMore] = useState(false)
  const bodyId = useId()
  const rows = jobs.filter((j) => j.availability.state !== 'needs_decision' && !j.example)
  // FV-35 length: the jobs that run today (and the chosen one) stay open; the rest fold.
  const open = (job: CapabilityJob) => more || job.availability.state === 'available' || job.id === chosen?.id
  const folded = rows.filter((j) => !open(j)).length
  const served = rows.some((j) => j.facts !== null)
  return (
    <div className="space-y-2" {...boardElement('composer-job.job-decides')}>
      <SubHead aside="Measure · benchmark · report">What the job decides</SubHead>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[44rem] border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-[var(--line)] font-mono text-caption uppercase tracking-wide text-content-muted">
              <th scope="col" className="py-2 pr-3 font-normal">Job</th>
              <FactHead>Measure</FactHead>
              <FactHead>Classes</FactHead>
              <FactHead>Benchmark</FactHead>
              <th scope="col" className="py-2 font-normal">Result blocks</th>
            </tr>
          </thead>
          <tbody id={bodyId}>
            {rows.map((job) => {
              const { chips } = reportChips(job, blocks)
              const on = chosen?.id === job.id
              return (
                <tr key={job.id} hidden={!open(job)} className="border-b border-[var(--line)] align-top" data-job-row={job.id} aria-current={on ? 'true' : undefined}>
                  <th scope="row" className={cn('whitespace-nowrap pr-3 font-normal', served ? 'py-2.5' : 'py-1.5', on ? 'font-medium text-content-primary' : 'text-content-secondary')}>
                    {on ? <span aria-hidden="true" className="mr-1 text-[var(--accent)]">▸</span> : null}
                    {job.name}
                  </th>
                  <JobFactTd job={job} field="measure" subject="measure" width={150} />
                  <JobFactTd job={job} field="classes" subject="classes" width={64} />
                  <JobFactTd job={job} field="benchmark_role" subject="benchmark" width={80} />
                  <td className={served ? 'py-2.5' : 'py-1.5'}>
                    {chips.length === 0 ? (
                      <span className="inline-flex rounded-sm border border-dashed border-[var(--line-strong)] px-2 py-0.5 text-caption text-content-muted">Not defined yet</span>
                    ) : (
                      <ReportChipLine chips={chips} />
                    )}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      {folded > 0 || more ? (
        <FoldSwitch open={more} onToggle={() => setMore((m) => !m)} controls={bodyId} more={`Show ${folded} more jobs`} fewer="Show fewer jobs" data="data-job-more" />
      ) : null}
    </div>
  )
}

function ReportChipLine({ chips }: { chips: ReturnType<typeof reportChips>['chips'] }) {
  return (
    <span className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-caption text-content-primary">
      {chips.map((c, i) => (
        <span key={c.id} className="inline-flex items-center gap-1.5">
          {i > 0 ? <span aria-hidden="true" className="text-content-muted">·</span> : null}
          {c.availability && c.availability.state !== 'available' ? (
            <span className="rounded-sm border border-dashed border-[var(--line-strong)] px-1.5 py-0.5 text-content-muted" title={c.availability.reason ?? undefined}>{c.title}</span>
          ) : (
            <span>{c.title}</span>
          )}
        </span>
      ))}
    </span>
  )
}

/** Composer1 "From a thesis": the starting ideas, each opening the composer with its sentence. */
export function IdeaChips({ jobs }: { jobs: readonly CapabilityJob[] }) {
  return (
    <div className="flex flex-wrap items-center gap-2" {...boardElement('composer-job.ideas')}>
      <span className="text-sm text-content-muted">From a thesis</span>
      {IDEAS.map((idea) => {
        const job = jobs.find((j) => j.derivedFrom?.field === 'sentence.does' && j.derivedFrom.value === idea.sentence.does)
        return (
          <Link
            key={idea.key}
            href={labHref.newThesis({ idea: idea.key })}
            className="inline-flex min-h-9 items-center gap-2 rounded-md border border-[var(--line)] px-3 text-sm text-content-primary hover:border-[var(--line-strong)] focus-visible:outline-2 focus-visible:outline-[var(--accent)]"
          >
            {idea.title}
            {job ? <span className="font-mono text-caption text-content-muted">{job.name}</span> : null}
          </Link>
        )
      })}
    </div>
  )
}

/** Composer7 "Report shows": the chosen job's report, as chips; Being built while the report blocks are not served (ENG-975). */
export function ReportShows(props: { job: CapabilityJob | null; blocks: readonly CapabilityBlock[] }) {
  if (!props.job) return null
  return <BoardSlot element="composer-review.report-shows" placeholder={{ kind: 'block', height: 60, label: 'Report shows', text: 'The blocks this job’s report shows.' }}>{() => <ReportShowsServed {...props} />}</BoardSlot>
}

function ReportShowsServed({ job, blocks }: { job: CapabilityJob | null; blocks: readonly CapabilityBlock[] }) {
  if (!job) return null
  const { chips } = reportChips(job, blocks)
  return (
    <div className="space-y-2" {...boardElement('composer-review.report-shows')}>
      <SubHead aside="set by the job">Report shows</SubHead>
      <ul className="flex flex-wrap gap-2" aria-label="Report shows">
        {chips.map((c) => (
          <li
            key={c.id}
            className={cn('rounded-md border px-3 py-1.5 text-sm', c.availability && c.availability.state !== 'available' ? 'border-dashed border-[var(--line-strong)] text-content-muted' : 'border-[var(--line)] text-content-primary')}
          >
            {c.title}
          </li>
        ))}
      </ul>
    </div>
  )
}

/* ---------- Composer2: the stocks ---------- */

/**
 * Composer2 "Prices on file": each stock's prices in the research data, first to last day, on one
 * axis, with the years this run uses outlined from the data's last day back (finance-backend #207
 * `resolved.price_spans`), for a rule's list and for stocks picked by hand alike (ENG-827). A null
 * day keeps its mark and served reason. With no stock chosen yet it shows an empty
 * PromptPanel in the chart's place, with no button: the list beside it and This run already offer
 * one (ENG-879). While the stocks' spans are asked it shows a loading block, and a failed ask the
 * error state with Try again (ENG-888). A list kind the platform answers as not available shows
 * its served tag and reason (ENG-974). Being built only on a platform that serves no
 * `resolved.price_spans` (see `pricesOnFileState`). Every state takes the empty state's height,
 * so nothing moves when the chart lands (ENG-889).
 */
export function PricesOnFile({ read, viewer, onRetry }: { read: PricesOnFileState; viewer: Viewer; onRetry: () => void }) {
  return (
    <BoardSlot element="composer-stocks.prices-on-file" placeholder={{ kind: 'chart', height: PRICES_ON_FILE_HEIGHT, label: 'Prices on file', text: 'Each stock’s years of prices, with the years this run uses outlined.' }}>
      {() => <PricesOnFileServed read={read} viewer={viewer} onRetry={onRetry} />}
    </BoardSlot>
  )
}

/** The empty state's height (heading and inline panel, measured at 1440 px): every state of the block takes it (ENG-889). */
const PRICES_ON_FILE_HEIGHT = 222

function PricesOnFileServed({ read, viewer, onRetry }: { read: PricesOnFileState; viewer: Viewer; onRetry: () => void }) {
  // Try again goes with the error: focus stays on the block, whichever state replaces it, not on the page.
  const retry = (event: React.MouseEvent<HTMLElement>) => {
    event.currentTarget.closest<HTMLElement>('[data-prices-on-file-block]')?.focus()
    onRetry()
  }
  return <div tabIndex={-1} className="min-w-0 outline-none" data-prices-on-file-block="">{pricesOnFileBody(read, viewer, retry)}</div>
}

function pricesOnFileBody(read: PricesOnFileState, viewer: Viewer, retry: (event: React.MouseEvent<HTMLElement>) => void) {
  if (read.state === 'no-stocks' || read.state === 'not-served') {
    return (
      <div className="flex min-h-[222px] min-w-0 flex-col gap-2" data-prices-on-file-empty="" {...boardElement('composer-stocks.prices-on-file')}>
        <SubHead>Prices on file</SubHead>
        <StatePrompt
          id="lab.composer.prices.no-stocks"
          actions={() => null}
        />
      </div>
    )
  }
  if (read.state === 'unavailable') {
    // ENG-974: the list kind is not offered; the spans are. Its served tag, and the reason written beside it.
    const tag = capabilityTag(read.availability, viewer)
    return (
      <div className="flex min-h-[222px] min-w-0 flex-col gap-2" data-prices-on-file-unavailable="" {...boardElement('composer-stocks.prices-on-file')}>
        <SubHead>Prices on file</SubHead>
        <div className="flex min-h-0 flex-1 items-center justify-center rounded-md border border-dashed border-[var(--line-strong)] px-4 py-6">
          <p className="flex flex-wrap items-center justify-center gap-2 text-caption text-content-muted">
            <AvailTag tag={tag.tag} />
            {tag.reason ? <span>{tag.reason}</span> : null}
          </p>
        </div>
      </div>
    )
  }
  if (read.state === 'none-on-file') {
    return (
      <div className="flex min-h-[222px] min-w-0 flex-col gap-2" data-prices-on-file-none="" {...boardElement('composer-stocks.prices-on-file')}>
        <SubHead>Prices on file</SubHead>
        <StatePrompt id="lab.composer.prices.none" actions={() => null} />
      </div>
    )
  }
  if (read.state === 'loading') {
    return (
      <div className="flex h-[222px] min-w-0 flex-col gap-2" data-prices-on-file-loading="" aria-busy="true" role="status" aria-label="Loading prices on file" {...boardElement('composer-stocks.prices-on-file')}>
        <SubHead>Prices on file</SubHead>
        <Skeleton className="min-h-0 w-full flex-1" />
      </div>
    )
  }
  if (read.state === 'failed') {
    return (
      <div className="flex min-h-[222px] min-w-0 flex-col gap-2" data-prices-on-file-failed="" {...boardElement('composer-stocks.prices-on-file')}>
        <SubHead>Prices on file</SubHead>
        <StatePrompt
          id="lab.composer.prices.failed"
          actions={(copy) => <button type="button" onClick={retry} className={buttonClass({ size: 'sm' })}>{copy.primary}</button>}
        />
      </div>
    )
  }
  const { view } = read
  const pct = (at: number) => `${at * 100}%`
  return (
    <div className="flex h-[222px] min-w-0 flex-col gap-2" data-prices-on-file="" {...boardElement('composer-stocks.prices-on-file')}>
      <SubHead aside={view.start && view.end ? `${formatDay(view.start)} – ${formatDay(view.end)}` : undefined}>Prices on file</SubHead>
      <ul className="min-h-0 flex-1 space-y-1.5 overflow-y-auto pr-1" aria-label="Prices on file, each stock" tabIndex={0}>
        {view.rows.map((row) => (
          <li key={row.ticker} className="grid grid-cols-[3.5rem_minmax(0,1fr)] items-center gap-2 text-caption" data-price-span={row.ticker}>
            <span className="font-mono text-content-primary">{row.ticker}</span>
            {row.first.day !== null && row.last.day !== null && view.start !== null ? (
              <span className="relative block h-3" role="img" aria-label={`${row.ticker}: prices from ${formatDay(row.first.day)} to ${formatDay(row.last.day)}`}>
                <span aria-hidden="true" className="absolute inset-x-0 top-1/2 border-t border-[var(--line)]" />
                <span aria-hidden="true" className="absolute top-0.5 block h-2 rounded-[1px] bg-[var(--text)]" style={{ left: pct(row.first.at), width: `max(2px, ${pct(row.last.at - row.first.at)})` }} />
              </span>
            ) : (
              <span className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-content-muted">
                <span className="inline-flex items-center gap-1">From {row.first.day !== null ? <span className="font-mono text-content-primary">{formatDay(row.first.day)}</span> : <MissingValue variant="label" reason={row.first.word} detail={row.first.detail} subject={`${row.ticker} first day`} />}</span>
                <span className="inline-flex items-center gap-1">to {row.last.day !== null ? <span className="font-mono text-content-primary">{formatDay(row.last.day)}</span> : <MissingValue variant="label" reason={row.last.word} detail={row.last.detail} subject={`${row.ticker} last day`} />}</span>
              </span>
            )}
          </li>
        ))}
      </ul>
      <div className="grid grid-cols-[3.5rem_minmax(0,1fr)] gap-2 text-caption text-content-muted">
        <span aria-hidden="true" />
        <span className="relative block h-5">
          {view.used ? <span aria-hidden="true" className="absolute inset-y-0 rounded-[2px] border border-dashed border-[var(--text-muted)]" style={{ left: pct(view.used.from), right: 0 }} data-years-used="" /> : null}
          <span className="absolute right-1 top-0.5 whitespace-nowrap">{view.used ? `This run uses ${view.used.years} ${view.used.years === 1 ? 'year' : 'years'}` : null}</span>
        </span>
      </div>
    </div>
  )
}

/** Composer2 "Stored with the run": the rule, the tickers and the day the list was resolved. */
export function StoredWithRun({ rule, tickers, resolved }: { rule: string; tickers: readonly string[]; resolved: string | null }) {
  const day = formatDay(resolved)
  return (
    <div className="space-y-2" {...boardElement('composer-stocks.stored-with-run')}>
      <SubHead>Stored with the run</SubHead>
      <dl className="divide-y divide-[var(--line)] border-y border-[var(--line)] text-sm">
        <div className="grid grid-cols-[6rem_minmax(0,1fr)] gap-3 py-2">
          <dt className="text-content-muted">Rule</dt>
          <dd className="m-0 font-mono text-content-primary">{rule}</dd>
        </div>
        <div className="grid grid-cols-[6rem_minmax(0,1fr)] gap-3 py-2">
          <dt className="text-content-muted">Tickers</dt>
          <dd className="m-0 break-words font-mono text-content-primary">{tickers.length > 0 ? tickers.slice(0, 24).join(' ') + (tickers.length > 24 ? ` +${tickers.length - 24}` : '') : 'None yet'}</dd>
        </div>
        {day ? (
          <div className="grid grid-cols-[6rem_minmax(0,1fr)] gap-3 py-2">
            <dt className="text-content-muted">Resolved</dt>
            <dd className="m-0 font-mono text-content-primary">{day}</dd>
          </div>
        ) : null}
      </dl>
      <p className="text-caption text-content-muted">A sector or watchlist rule stores today’s members only.</p>
    </div>
  )
}

/* ---------- Composer3: the target ---------- */

/**
 * Composer3 "Classes": how many answers the chosen job's model picks between (served `classes`).
 * No job chosen yet: an empty state asking for one. A backend that does not serve the job's facts:
 * Being built in place.
 */
export function ClassesRow({ job, onChooseJob }: { job: CapabilityJob | null; onChooseJob: () => void }) {
  if (!job) {
    return (
      <div className="space-y-2" data-classes-no-job="" {...boardElement('composer-target.classes')}>
        <SubHead>Classes</SubHead>
        <StatePrompt id="lab.composer.no-job" actions={(copy) => <button type="button" onClick={onChooseJob} className={buttonClass({ size: 'sm', variant: 'secondary' })}>{copy.primary}</button>} />
      </div>
    )
  }
  return (
    <BoardSlot link={{ field: `job.facts:${job.id}` }} element="composer-target.classes" placeholder={{ kind: 'inline', label: 'Classes', text: 'How many answers the model picks between, set by the job.' }}>
      {() => <ClassesServed job={job} />}
    </BoardSlot>
  )
}

function ClassesServed({ job }: { job: CapabilityJob }) {
  const cell = jobFactCell(job, 'classes')
  const gloss = cell.kind === 'value' && job.facts?.classes != null ? classesGloss(job, job.facts.classes) : null
  return (
    // The board's size for this row (97 px to the tablet width, 76 px on desktop), served or not.
    <div className="min-h-[97px] space-y-1 lg:min-h-[76px]" {...boardElement('composer-target.classes')}>
      <SubHead>Classes</SubHead>
      <p className="text-caption text-content-muted">Set by the job.</p>
      <p className="flex flex-wrap items-baseline gap-3 text-sm text-content-primary">
        {cell.kind === 'value' ? (
          <>
            <span className="font-mono">{cell.text}</span>
            {gloss ? <span>{gloss}</span> : null}
          </>
        ) : cell.kind === 'missing' ? (
          <MissingValue variant="label" reason={cell.word} detail={cell.detail} subject="Classes" />
        ) : null}
      </p>
    </div>
  )
}

/** Composer3 "Hit means": the job's own definition, read from the served setting label, with the way back to the job. */
export function HitMeans({ text, onChangeJob }: { text: string; onChangeJob: () => void }) {
  // `text`: the hit rule as the platform compiles the job (`hitRule`), else the job's question.
  return (
    <div className="space-y-1" {...boardElement('composer-target.hit-means')}>
      <SubHead>Hit means</SubHead>
      <p className="text-caption text-content-muted">Set by the job.</p>
      <p className="flex flex-wrap items-baseline gap-3 text-sm text-content-primary">
        <span>{text}</span>
        <button type="button" onClick={onChangeJob} className="min-h-6 font-mono text-caption text-content-primary underline decoration-[var(--line-strong)] underline-offset-4">Change job</button>
      </p>
    </div>
  )
}

/** Composer3 "Past hit rate": how often these stocks beat the benchmark before any model. No base rate is served. */
export function PastHitRate() {
  return <BoardSlot element="composer-target.past-hit-rate" placeholder={{ kind: 'chart', height: 270, label: 'Past hit rate', text: 'How often your stocks met the target in the past, before any model.' }}>{() => null}</BoardSlot>
}

/* ---------- Composer4: the features ---------- */

/** Composer4 "Start from a set": saved sets and the set of an earlier run. No sets route is served. */
export function StartFromSet() {
  return <BoardSlot element="composer-features.feature-sets" placeholder={{ kind: 'block', height: 190, label: 'Start from a set', text: 'Your saved feature sets and those of earlier runs, ready to start from.' }}>{() => null}</BoardSlot>
}

/**
 * Composer4 "Catalogue": one row per served source, one tick per feature, "In this run"
 * ticks solid. Drawn only when the full catalogue is served (BE-40); otherwise Being built.
 */
/** FV-35 length: the largest sources stay open; the rest sit behind "Show N more", at every width. */
const OPEN_SOURCES = 4

/** FV-35 length: the "Show N more" switch for a list folded at every width. Nothing is dropped. */
function FoldSwitch({ open, onToggle, controls, more, fewer, data }: { open: boolean; onToggle: () => void; controls: string; more: string; fewer: string; data: string }) {
  return (
    <button
      type="button"
      aria-expanded={open}
      aria-controls={controls}
      onClick={onToggle}
      className="min-h-11 cursor-pointer font-mono text-caption text-content-primary underline decoration-[var(--line-strong)] underline-offset-4 focus-visible:outline-2 focus-visible:outline-[var(--accent)]"
      {...{ [data]: '' }}
    >
      {open ? fewer : more}
    </button>
  )
}

type CatalogueProps = { catalogue: readonly FeatureEntry[] | null; inRun: ReadonlySet<string>; families: readonly { id: string; availability: CapabilityBlock['availability'] }[]; viewer: Viewer }

export function CatalogueBars({ catalogue, ...rest }: CatalogueProps) {
  return (
    <BoardSlot element="composer-features.catalogue" placeholder={{ kind: 'chart', height: 210, label: 'Catalogue', text: 'Every feature on file, one tick each, grouped by where it comes from.' }}>
      {() => (catalogue && catalogue.length > 0 ? <CatalogueServed catalogue={catalogue} {...rest} /> : null)}
    </BoardSlot>
  )
}

function CatalogueServed({ catalogue, inRun, families, viewer }: Omit<CatalogueProps, 'catalogue'> & { catalogue: readonly FeatureEntry[] }) {
  const [more, setMore] = useState(false)
  const listId = useId()
  const rows = catalogueRows(catalogue, inRun)
  const max = Math.max(...rows.map((r) => r.ticks.length))
  const fundamentals = families.filter((f) => f.availability.state !== 'available')
  return (
    <div className="space-y-2" {...boardElement('composer-features.catalogue')} data-catalogue="served">
      <SubHead aside={`${catalogue.length} features · one tick each`}>Catalogue</SubHead>
      <ul id={listId} className="divide-y divide-[var(--line)] border-y border-[var(--line)]" aria-label="Catalogue">
        {rows.map((row, index) => (
          <li key={row.source} hidden={index >= OPEN_SOURCES && !more} className="grid grid-cols-[minmax(7rem,11rem)_minmax(0,1fr)_2.5rem_minmax(6rem,auto)] items-center gap-3 py-2 text-sm" data-catalogue-source={row.source}>
            <span className="text-content-primary">{row.label}</span>
            <span
              role="img"
              aria-label={`${row.label}: ${row.ticks.length} features, ${row.ticks.filter((t) => t.used).length} in this run`}
              className="flex h-4 items-stretch gap-px"
              style={{ width: `${Math.max(6, (row.ticks.length / max) * 100)}%` }}
            >
              {row.ticks.map((t) => (
                <i key={t.id} className={cn('block flex-1', t.used ? 'bg-[var(--text)]' : t.available ? 'bg-[var(--line-strong)]' : 'bg-[var(--line)]')} />
              ))}
            </span>
            <span className="text-right font-mono text-caption tabular-nums text-content-muted">{row.ticks.length}</span>
            <span className="text-right text-caption text-content-muted">
              {row.available > 0 && row.notYet > 0 ? `${row.available} available · ${row.notYet} not yet` : row.available > 0 ? `${row.available} available` : <AvailTag tag="Not yet" />}
            </span>
          </li>
        ))}
        {/* Families the catalogue does not list yet (fundamentals…): one row per served tag. */}
        {[...new Set(fundamentals.map((f) => capabilityTag(f.availability, viewer).tag))].map((tag) => {
          const group = fundamentals.filter((f) => capabilityTag(f.availability, viewer).tag === tag)
          return (
            <li key={tag} className="grid grid-cols-[minmax(7rem,1fr)_auto] items-center gap-3 py-2 text-sm">
              <span className="text-content-primary">{group.map((f) => f.id).join(', ')}</span>
              <AvailTag tag={tag} reason={group[0].availability.reason} />
            </li>
          )
        })}
      </ul>
      {rows.length > OPEN_SOURCES ? (
        <FoldSwitch open={more} onToggle={() => setMore((m) => !m)} controls={listId} more={`Show ${rows.length - OPEN_SOURCES} more sources`} fewer="Show fewer sources" data="data-catalogue-more" />
      ) : null}
      <p className="flex flex-wrap items-center gap-4 text-caption text-content-muted" aria-hidden="true">
        <span className="inline-flex items-center gap-1.5"><i className="inline-block h-3 w-0.5 bg-[var(--text)]" />In this run</span>
        <span className="inline-flex items-center gap-1.5"><i className="inline-block h-3 w-0.5 bg-[var(--line-strong)]" />Not used</span>
      </p>
    </div>
  )
}

/**
 * Composer4 "Selected features": every column this run reads, with its family's ring. What
 * each measures comes from the catalogue when served; today's value and its link to the move
 * ahead are not served, so those columns stand as Being built.
 */
/**
 * FV-35 length: the first selected features stay open; the rest sit behind "Show N more", at
 * every width. Rows with a served description run taller, so fewer stay open.
 */
const OPEN_FEATURES = { described: 7, plain: 9 } as const

export function SelectedFeatures(props: { rows: readonly SelectedFeature[]; held: ReadonlySet<FamilyHue> }) {
  return <BoardSlot element="composer-features.selected-features" placeholder={{ kind: 'block', height: 400, label: 'Selected features', text: 'Each feature this run learns from, with what it measures.' }}>{() => <SelectedFeaturesServed {...props} />}</BoardSlot>
}

function SelectedFeaturesServed({ rows, held }: { rows: readonly SelectedFeature[]; held: ReadonlySet<FamilyHue> }) {
  const [more, setMore] = useState(false)
  const bodyId = useId()
  const openRows = rows.some((r) => r.measures !== null) ? OPEN_FEATURES.described : OPEN_FEATURES.plain
  return (
    <div className="space-y-2" {...boardElement('composer-features.selected-features')}>
      <SubHead aside={`${rows.length} · from the Feature Lab`}>Selected features</SubHead>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[40rem] border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-[var(--line)] font-mono text-caption uppercase tracking-wide text-content-muted">
              <th scope="col" className="py-2 pr-3 font-normal">Family</th>
              <th scope="col" className="py-2 pr-3 font-normal">Feature</th>
              <th scope="col" className="py-2 pr-3 font-normal"><BoardSlot link={{ field: 'features.catalogue' }} placeholder={{ kind: 'head', text: 'Measures' }}>{() => 'Measures'}</BoardSlot></th>
              <th scope="col" className="py-2 pr-3 font-normal"><BoardSlot link={UNSERVED_PARTS.latestValue} placeholder={{ kind: 'head', text: 'Latest value' }}>{() => 'Latest value'}</BoardSlot></th>
              <th scope="col" className="py-2 font-normal"><BoardSlot link={UNSERVED_PARTS.featureLink} placeholder={{ kind: 'head', text: 'Link to the move ahead' }}>{() => 'Link to the move ahead'}</BoardSlot></th>
            </tr>
          </thead>
          <tbody id={bodyId}>
            {rows.map((r, index) => (
              <tr key={r.id} hidden={index >= openRows && !more} className="border-b border-[var(--line)]" data-selected-feature={r.id}>
                <td className="py-1 pr-3">
                  {r.family ? <FamilyMark family={r.family} held={held} className="text-caption" /> : (
                    <span className="inline-flex items-center gap-2 text-caption text-content-primary">
                      <span aria-hidden="true" className="inline-block h-3 w-3 rounded-full border-2 border-[var(--text)]" />Always in
                    </span>
                  )}
                </td>
                <td className="py-1 pr-3 font-mono text-content-primary">{r.id}</td>
                <td className="max-w-[22rem] py-1 pr-3 text-content-secondary"><BoardSlot link={{ field: `feature.measures:${r.id}` }} placeholder={{ kind: 'cell', subject: `${r.id} measures`, width: 160, height: 18 }}>{() => <span>{r.measures}</span>}</BoardSlot></td>
                <td className="py-1 pr-3"><BoardSlot link={UNSERVED_PARTS.latestValue} placeholder={{ kind: 'cell', subject: `${r.id} latest value`, width: 72, height: 18 }}>{() => null}</BoardSlot></td>
                <td className="py-1"><BoardSlot link={UNSERVED_PARTS.featureLink} placeholder={{ kind: 'cell', subject: `${r.id} link to the move ahead`, width: 150, height: 18 }}>{() => null}</BoardSlot></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {rows.length > openRows ? (
        <FoldSwitch open={more} onToggle={() => setMore((m) => !m)} controls={bodyId} more={`Show ${rows.length - openRows} more features`} fewer="Show fewer features" data="data-features-more" />
      ) : null}
    </div>
  )
}

/* ---------- Composer5: how it is tested ---------- */

/**
 * Composer5 "How it is tested": the walk-forward windows the settings on screen describe,
 * learn then test, step by step, with the sealed final months hatched. Drawn from the served
 * settings (history, learning window, test length, gap, hold-out), before any run. When the quote
 * says that the final months asked for are not kept apart (`notKept`), they are drawn as the run
 * will use them, with the rest of the history, and the chart says so.
 */
type TestingChartProps = { historyYears: number; train: number; test: number; embargo: number; holdoutMonths: number | null; notKept?: boolean; expanding?: boolean }

export function TestingChart(props: TestingChartProps) {
  return <BoardSlot element="composer-model.how-tested" placeholder={{ kind: 'block', height: 90, label: 'How it is tested', text: 'Each learn-then-test step of this run, with the months kept apart.' }}>{() => <TestingChartServed {...props} />}</BoardSlot>
}

function TestingChartServed({ historyYears, train, test, embargo, holdoutMonths, notKept = false, expanding = false }: TestingChartProps) {
  const plan = walkSchedule({ historyYears, train, test, embargo, holdoutMonths: notKept ? null : holdoutMonths, expanding })
  const rowH = 8
  const total = plan ? plan.days + plan.sealed : 1
  // Drawn in percent of the width (the SVG stretches; labels are HTML, so text stays 12 px at every width).
  const x = (d: number) => (d / total) * 100
  const rows = plan?.steps ?? []
  const H = Math.max(rows.length, 4) * rowH
  const years = Math.max(1, Math.round(historyYears))
  return (
    <div className="space-y-2" {...boardElement('composer-model.how-tested')}>
      <SubHead aside={`${years} ${years === 1 ? 'year' : 'years'} of prices`}>How it is tested</SubHead>
      {plan && rows.length > 0 ? (
        <>
          <svg viewBox={`0 0 100 ${H}`} preserveAspectRatio="none" className="block w-full" style={{ height: H }} role="img" aria-label={[aboutTests(plan.count), `${learnsText(plan)}.`, `${testsText(plan)}.`, ...(plan.sealed ? [`The last ${holdoutMonths} months are kept apart.`] : [])].join(' ')}>
            {rows.map((s, i) => (
              <g key={i}>
                <rect x={x(s.learnFrom)} y={i * rowH} width={Math.max(0.1, x(s.learnTo) - x(s.learnFrom))} height={rowH - 3} fill="var(--line-strong)" />
                <rect x={x(s.testTo - plan.test)} y={i * rowH} width={Math.max(0.25, x(s.testTo) - x(s.testTo - plan.test))} height={rowH - 3} fill="var(--accent)" />
              </g>
            ))}
            {plan.sealed > 0 ? (
              <rect x={x(plan.days)} y={0} width={x(total) - x(plan.days)} height={H} fill="none" stroke="var(--line-strong)" strokeDasharray="4 3" vectorEffect="non-scaling-stroke" />
            ) : null}
          </svg>
          <div aria-hidden="true" className="relative h-4 font-mono text-caption text-content-muted">
            {Array.from({ length: years + 1 }, (_, i) => (
              <span key={i} className="absolute top-0 -translate-x-1/2 first:translate-x-0 last:-translate-x-full" style={{ left: `${x(i * CALENDAR_DAYS_PER_YEAR)}%` }}>
                {i === 0 ? `−${years}y` : i === years ? 'now' : `−${years - i}y`}
              </span>
            ))}
          </div>
          <p className="flex flex-wrap gap-x-5 gap-y-1 text-caption text-content-muted">
            <span className="inline-flex items-center gap-1.5"><i aria-hidden="true" className="inline-block h-1.5 w-4 bg-[var(--line-strong)]" />{learnsText(plan)}</span>
            <span className="inline-flex items-center gap-1.5"><i aria-hidden="true" className="inline-block h-1.5 w-4 bg-[var(--accent)]" />{testsText(plan)}</span>
            <span data-how-tested="count">{aboutTests(plan.count)}</span>
            <span>{gapText(plan.embargo)}</span>
            {plan.sealed > 0 ? <span className="inline-flex items-center gap-1.5"><i aria-hidden="true" className="inline-block h-3 w-3 border border-dashed border-[var(--line-strong)]" />Last {holdoutMonths} months, kept apart</span> : null}
          </p>
          {notKept && holdoutMonths ? <p className="text-caption text-content-secondary" data-how-tested="not-kept">{`The last ${holdoutMonths} months are not kept apart: the history is too short.`}</p> : null}
        </>
      ) : (
        <p className="rounded-md border border-dashed border-[var(--line-strong)] px-4 py-6 text-sm text-content-primary" data-how-tested="too-short">
          The learning window and one test step do not fit in {years} {years === 1 ? 'year' : 'years'}. Use more history or a shorter window.
        </p>
      )}
    </div>
  )
}

/* ---------- Composer6: rules on confidence ---------- */


/**
 * Composer6 "Rules on confidence": the buy, sell and smoothing rules drawn on one stock's daily
 * confidence from the reader's own last run of this job (ENG-365; finance-backend
 * `GET /v1/model-lab/tests/{id}/variants/{variant}/predictions`, read by `lib/model-lab/confidence.ts`
 * through the BFF when the Rules step opens). The smoothing and the held days follow the engine
 * (`emaSmooth`, `heldDays`). Nothing is made up: with no run, or a run whose series is not served,
 * the block says so in a PromptPanel, and with no job yet it asks for one; a platform that does not
 * serve the route keeps Being built.
 */
type ConfidenceChartProps = { read: ConfidenceRead | 'loading' | null; onRetry: () => void; onChooseJob: () => void; buyAt: readonly number[]; sellBelow: number; smooth: number; rules: ConfidenceRuleSettings }

export function ConfidenceChart(props: ConfidenceChartProps) {
  return (
    <BoardSlot element="composer-rules.rules-chart" placeholder={{ kind: 'chart', height: 300, label: 'Rules on confidence', text: 'One stock’s daily confidence, with your buy and sell lines and the days held.' }}>
      {() => <ConfidenceServed {...props} />}
    </BoardSlot>
  )
}

function ConfidenceServed({ read, onRetry, onChooseJob, buyAt, sellBelow, smooth, rules }: ConfidenceChartProps) {
  if (!read) {
    // No job chosen yet: the chart reads the last run of a job, so it asks for one.
    return (
      <div className="space-y-2" {...boardElement('composer-rules.rules-chart')} data-rules-chart="no-job">
        <SubHead>Rules on confidence</SubHead>
        <StatePrompt id="lab.composer.no-job" actions={(copy) => <button type="button" onClick={onChooseJob} className={buttonClass({ size: 'sm', variant: 'secondary' })}>{copy.primary}</button>} />
      </div>
    )
  }
  if (read !== 'loading' && read.state === 'not-served') return null
  if (read === 'loading') {
    return (
      <div className="space-y-2" {...boardElement('composer-rules.rules-chart')} data-rules-chart="loading" aria-busy="true">
        <SubHead>Rules on confidence</SubHead>
        <Skeleton className="h-[240px] w-full max-sm:h-[210px]" />
      </div>
    )
  }
  if (read.state !== 'series') {
    const id = read.state === 'no-run' ? 'lab.composer.rules.no-run' : read.state === 'expired' ? 'lab.composer.rules.expired' : read.state === 'no-series' ? 'lab.composer.rules.no-series' : 'lab.composer.rules.failed'
    return (
      <div className="space-y-2" {...boardElement('composer-rules.rules-chart')} data-rules-chart={read.state} data-rules-reason={read.state === 'no-series' ? read.reason : undefined}>
        <SubHead>Rules on confidence</SubHead>
        <StatePrompt
          id={id}
          actions={(copy) =>
            read.state === 'failed' ? (
              <button type="button" onClick={onRetry} className={buttonClass({ size: 'sm' })}>{copy.primary}</button>
            ) : (
              <Link href={labHref.runs()} className={buttonClass({ size: 'sm', variant: 'secondary' })}>{copy.primary}</Link>
            )
          }
        />
      </div>
    )
  }
  const { daily, dates } = read
  const line = emaSmooth(daily, smooth)
  // The engine's hysteresis is on for a buy line only when the sell line is below it.
  const lines = rules.ridge ? [] : buyAt
  const sells = lines.some((buy) => rules.probability && sellBelow < buy)
  const notDrawn = rulesNotDrawn(rules)
  const { lo, hi, ticks } = confidenceScale([...daily, ...lines, ...(sells ? [sellBelow] : [])])
  // Percent of the plot box (the SVG stretches; labels are HTML, so text stays 12 px at every width).
  const x = (i: number) => (i / Math.max(1, daily.length - 1)) * 100
  const y = (v: number) => (1 - (v - lo) / (hi - lo)) * 100
  const path = (s: readonly number[]) => s.map((v, i) => `${i === 0 ? 'M' : 'L'}${x(i).toFixed(2)} ${y(v).toFixed(2)}`).join(' ')
  const held = lines.map((buy) => ({
    buy,
    spans: heldSpans(heldDays(line, { enter: buy, exit: sellBelow, hysteresis: rules.probability && sellBelow < buy, minHold: rules.minHold, cooldown: rules.cooldown })),
  }))
  const label = 'absolute right-0 left-2 -translate-y-1/2 text-caption text-content-primary'
  const first = formatFullDay(dates[0] ?? null)
  const last = formatFullDay(dates[dates.length - 1] ?? null)
  const firstMonth = formatMonth(dates[0] ?? null)
  const lastMonth = formatMonth(dates[dates.length - 1] ?? null)
  const runOn = formatDay(read.runAt)
  return (
    <div className="space-y-2" {...boardElement('composer-rules.rules-chart')} data-rules-chart="series">
      <SubHead aside={runOn ? `${read.symbol} · your run of ${runOn}` : read.symbol}>Rules on confidence</SubHead>
      <p className="flex flex-wrap gap-4 text-caption text-content-muted" aria-hidden="true">
        <span className="inline-flex items-center gap-1.5"><i className="inline-block h-px w-4 bg-[var(--text-small)]" />Daily confidence</span>
        <span className="inline-flex items-center gap-1.5"><i className="inline-block h-0.5 w-4 bg-[var(--text)]" />{Math.round(smooth) > 1 ? `Smoothed over ${smooth} days` : 'Not smoothed'}</span>
      </p>
      <div className="grid grid-cols-[2.5rem_minmax(0,1fr)_7.5rem]" role="img" aria-label={`${read.symbol}, your last run: ${lines.length ? `buy at ${lines.join(' or ')}%` : 'no buy line'}${sells ? `, sell at or below ${sellBelow}%` : ''}, smoothed over ${smooth} days, ${daily.length} trading days${first && last ? ` from ${first} to ${last}` : ''}`}>
        <div aria-hidden="true" className="relative h-[176px] font-mono text-caption text-content-muted max-sm:h-[150px]">
          {ticks.map((v) => <span key={v} className="absolute left-0 -translate-y-1/2" style={{ top: `${y(v)}%` }}>{v}%</span>)}
        </div>
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="block h-[176px] w-full max-sm:h-[150px]" aria-hidden="true">
          <path d={path(daily)} fill="none" stroke="var(--text-small)" strokeWidth="1" vectorEffect="non-scaling-stroke" />
          <path d={path(line)} fill="none" stroke="var(--text)" strokeWidth="2" vectorEffect="non-scaling-stroke" />
          {lines.map((b, i) => (
            <line key={b} x1="0" x2="100" y1={y(b)} y2={y(b)} stroke="var(--accent)" strokeWidth="1.5" strokeDasharray={i === 0 ? undefined : '6 4'} vectorEffect="non-scaling-stroke" />
          ))}
          {sells ? <line x1="0" x2="100" y1={y(sellBelow)} y2={y(sellBelow)} stroke="var(--accent)" strokeWidth="1.5" strokeDasharray="2 3" vectorEffect="non-scaling-stroke" /> : null}
        </svg>
        <div aria-hidden="true" className="relative h-[176px] max-sm:h-[150px]">
          {lines.map((b, i) => <span key={b} className={label} style={{ top: `${y(b) - 5}%` }}>{i === 0 ? `Buy at ${b}%` : `or at ${b}%`}</span>)}
          {sells ? <span className={label} style={{ top: `${y(sellBelow) + 5}%` }}>Sell at {sellBelow}%</span> : null}
        </div>
        {held.map((h) => (
          <div key={h.buy} className="col-span-3 grid grid-cols-subgrid items-center pt-2" aria-hidden="true">
            <span />
            <span className="relative block h-1.5">
              {h.spans.map(([a, b]) => <i key={a} className="absolute inset-y-0 block bg-[var(--text)]" style={{ left: `${x(a)}%`, width: `${Math.max(0.5, x(b) - x(a))}%` }} />)}
            </span>
            <span className="pl-2 text-caption text-content-primary">Held · {h.buy}%</span>
          </div>
        ))}
        {/* Phones keep the months at the ends; the count is in the chart's label. */}
        <span className="col-start-2 flex justify-between gap-2 whitespace-nowrap pt-2 font-mono text-caption text-content-muted" aria-hidden="true">
          <span><span className="max-sm:hidden">{first}</span><span className="sm:hidden">{firstMonth}</span></span>
          <span className="max-sm:hidden">{daily.length} trading days</span>
          <span><span className="max-sm:hidden">{last}</span><span className="sm:hidden">{lastMonth}</span></span>
        </span>
        {notDrawn.length ? <span className="col-span-3 pt-1 text-caption text-content-muted" data-rules-not-drawn>Not drawn: {notDrawn.join(', ')}</span> : null}
      </div>
    </div>
  )
}

/* ---------- Composer7: costs and the variant grid ---------- */

/** Composer7 round trip: a buy and a sell each pay the cost and the slippage. */
export function RoundTrip(props: { cost: number; slip: number }) {
  return <BoardSlot element="composer-review.round-trip" placeholder={{ kind: 'block', height: 50, label: 'Round trip', text: 'What a buy and a sell pay together.' }}>{() => <RoundTripServed {...props} />}</BoardSlot>
}

function RoundTripServed({ cost, slip }: { cost: number; slip: number }) {
  const total = 2 * (cost + slip)
  const share = (n: number) => `${total > 0 ? (n / total) * 100 : 25}%`
  return (
    <div className="space-y-1.5" {...boardElement('composer-review.round-trip')}>
      <div className="flex flex-wrap items-end justify-between gap-2">
        <span role="img" aria-label={`Round trip: cost ${cost} + ${cost}, slippage ${slip} + ${slip} bps`} className="flex h-3 w-full max-w-[15rem] overflow-hidden rounded-sm border border-[var(--line-strong)]">
          <i className="block bg-[var(--text)]" style={{ width: share(cost) }} />
          <i className="block border-x border-[var(--line-strong)]" style={{ width: share(slip) }} />
          <i className="block bg-[var(--text)]" style={{ width: share(cost) }} />
          <i className="block border-l border-[var(--line-strong)]" style={{ width: share(slip) }} />
        </span>
        <span className="text-right font-mono text-sm tabular-nums text-content-primary">
          {total} bps a round trip
          <span className="block text-caption text-content-muted">= {(total / 100).toFixed(2)}% of the trade</span>
        </span>
      </div>
      <p className="flex flex-wrap gap-4 text-caption text-content-muted" aria-hidden="true">
        <span className="inline-flex items-center gap-1.5"><i className="inline-block h-2.5 w-2.5 bg-[var(--text)]" />Cost {cost} + {cost}</span>
        <span className="inline-flex items-center gap-1.5"><i className="inline-block h-2.5 w-2.5 border border-[var(--line-strong)]" />Slippage {slip} + {slip}</span>
      </p>
    </div>
  )
}

/* ---------- Composer5: the model cards ---------- */

/**
 * Composer5: what one model's card holds under its name. The served option gives the name, its
 * note, its tag, what it does and how flexible it is; the quote's `per_model` gives the price of
 * one variant (finance-backend ENG-892). A null shows its served reason; a field an older backend
 * does not send keeps its slot as Being built.
 */
export function ModelCardBody({ option, viewer, price }: { option: CapabilityOption; viewer: Viewer; price: ModelCardPrice }) {
  const tag = capabilityTag(option.availability, viewer)
  const view = modelCardView(option, price)
  return (
    <span className="flex flex-col gap-1.5 text-left" data-model-card={String(option.id)}>
      {view.whatItDoes.kind === 'value' ? (
        <span className="text-caption text-content-muted" data-model-fact="what">{view.whatItDoes.value}</span>
      ) : (
        <CardFactGap part={view.whatItDoes} field={`model.what_it_does:${option.id}`} subject="What it does" className="w-full" />
      )}
      <span className="inline-flex max-w-full min-w-0 items-center gap-2 font-mono text-caption text-content-muted">
        Flexible
        {view.flexibility.kind === 'value' ? (
          <FlexibilityMark level={view.flexibility.value.level} max={view.flexibility.value.max} />
        ) : (
          <CardFactGap part={view.flexibility} field={`model.flexibility:${option.id}`} subject="Flexibility" className="w-24 max-w-full" />
        )}
      </span>
      {option.note ? (
        <span className="flex items-start gap-1.5 text-caption text-content-primary" data-model-note="">
          <span aria-hidden="true" className="mt-0.5 inline-block h-3 w-3 shrink-0 rounded-full border border-[var(--text-small)]" />
          {option.note}
        </span>
      ) : null}
      {/* FV-35 length: the price cell shares its line with the tag; narrow cards (phone) wrap them. */}
      <span className="flex min-w-0 flex-wrap items-center justify-between gap-1.5">
        <AvailTag tag={tag.tag} reason={tag.reason} />
        {view.price.kind === 'value' ? (
          <span className="font-mono text-caption tabular-nums text-content-primary" data-model-price="">{view.price.value} a variant</span>
        ) : view.price.kind === 'loading' ? (
          <Skeleton className="h-[22px] w-24 max-w-full" />
        ) : (
          <CardFactGap part={view.price} field="quote.per_model" subject="Price a variant" width={96} className="max-w-full" />
        )}
      </span>
    </span>
  )
}

/** Composer5 flexibility: the served level as filled squares on its served scale, 1 stiff to `max`. */
function FlexibilityMark({ level, max }: { level: number; max: number }) {
  return (
    <span role="img" aria-label={`Flexibility ${level} of ${max}`} className="inline-flex items-center gap-1.5" data-model-flex={level}>
      <span aria-hidden="true" className="inline-flex items-center gap-0.5">
        {Array.from({ length: max }, (_, i) => (
          <i key={i} className={cn('block h-2.5 w-2.5 rounded-[1px] border', i < level ? 'border-[var(--text)] bg-[var(--text)]' : 'border-[var(--line-strong)]')} />
        ))}
      </span>
      <span aria-hidden="true" className="tabular-nums">{level}/{max}</span>
    </span>
  )
}

/** A model-card fact that is not a value: its served reason in place, or Being built at its size while its field is not served. */
function CardFactGap({ part, field, subject, width, className }: { part: Exclude<ModelCardPrice, { kind: 'value' | 'loading' }>; field: string; subject: string; width?: number; className?: string }) {
  return (
    <BoardSlot link={{ field }} placeholder={{ kind: 'cell', subject, width, height: 22, className }}>
      {() => (part.kind === 'missing' ? <span className="inline-flex items-center" data-model-missing={subject}><MissingValue variant="label" reason={part.word} detail={part.detail} subject={subject} /></span> : null)}
    </BoardSlot>
  )
}

/** Composer3 "Judge against": a benchmark card's line under its ticker, and the served tag. */
export function BenchCardBody({ option, sub, viewer }: { option: CapabilityOption; sub: string | null; viewer: Viewer }) {
  const tag = capabilityTag(option.availability, viewer)
  return (
    <span className="flex flex-col gap-1.5 text-left" data-bench-card={String(option.id)}>
      {sub ? <span className="text-caption text-content-muted">{sub}</span> : null}
      {option.note ? <span className="text-caption text-content-primary">{option.note}</span> : null}
      <span><AvailTag tag={tag.tag} reason={tag.reason} /></span>
    </span>
  )
}

/* ---------- Composer7: the run context ---------- */

/** One served value of the run context, its reason in place, or Being built at its size while its field is not served. */
function ContextValue({ part, field, subject, width, tip = false, children }: { part: ContextPart<unknown>; field: string; subject: string; width: number; tip?: boolean; children?: React.ReactNode }) {
  return (
    <BoardSlot link={{ field }} placeholder={{ kind: 'cell', subject, width, height: 22 }}>
      {() => part.kind === 'value' ? <span className="font-mono tabular-nums" data-context-value={subject}>{children}</span>
        : part.kind === 'missing' ? <span className="inline-flex items-center" data-context-missing={subject}><MissingValue variant="label" tip={tip} reason={part.word} detail={part.detail} subject={subject} /></span>
        : null}
    </BoardSlot>
  )
}

/**
 * Composer7, under the price: where this run lands. "This run makes N variants" is the quote's;
 * a new thesis has tried nothing and lands as run 1, which is known. For an existing thesis, the
 * variants it has tried, the number this run will take and the last run come from the thesis's
 * served `context` (ENG-367, `thesis-context-view.ts`); a part the backend does not send keeps its
 * place as Being built.
 */
export function RunContext({ variants, newThesis, context = null, thesisTitle = null, counted = true, named = false }: { variants: number | null; newThesis: boolean; context?: ThesisContext | null; thesisTitle?: string | null; /** False: nothing is said of this run's own count, as when none will come. */ counted?: boolean; /** "2 variants", not the number alone. */ named?: boolean }) {
  const makes = variants !== null ? <span>this run makes <span className="font-mono tabular-nums">{variants}</span>{named ? (variants === 1 ? ' variant' : ' variants') : null}.</span> : <span>this run is priced once stocks are chosen.</span>
  const view = !newThesis && context ? runContextView(context) : null
  // The board names the thesis ("Lands in Recent winners as run 5"): its served title, the statement.
  const title = thesisTitle?.trim() || null
  const served = newThesis || (view !== null && view.nextRun.kind !== 'being-built')
  return (
    <ul className="space-y-2 text-caption text-content-primary" aria-label="Run context" {...boardElement('composer-review.run-context')} data-run-context={served ? 'served' : 'being-built'}>
      <li className="flex min-h-[22px] flex-wrap items-center gap-x-1.5 gap-y-1">
        <Info />
        {newThesis ? (
          counted ? <span>This thesis is new; {makes}</span> : <span>This thesis is new.</span>
        ) : (
          <>
            <span>This thesis has tried</span>
            <span className="inline-flex items-center gap-1">
              <ContextValue part={view?.tried ?? NOT_SENT} field="context.tried" subject="Variants tried before" width={96}>{view?.tried.kind === 'value' ? view.tried.value : null}</ContextValue>
              {view?.tried.kind === 'value' ? `${view.tried.value === 1 ? 'variant' : 'variants'}${counted ? ';' : '.'}` : counted ? ';' : '.'}
            </span>
            {counted ? makes : null}
          </>
        )}
      </li>
      <li className="flex min-h-[22px] flex-wrap items-center gap-x-1.5 gap-y-1">
        <Info />
        {newThesis ? (
          <span data-context-value="Next run number">Lands in a new thesis as run 1.</span>
        ) : (
          <>
            <span className="whitespace-nowrap">Lands in</span>
            <BoardSlot link={{ field: 'context.next_run' }} placeholder={{ kind: 'cell', subject: 'Where the run lands, and the last run', width: 200, height: 22 }}>
              {() => (view ? <LandsIn view={view} title={title} /> : null)}
            </BoardSlot>
          </>
        )}
      </li>
    </ul>
  )
}

/** A part no context was sent for: its slot stands as Being built. */
const NOT_SENT: ContextPart<never> = { kind: 'being-built' }

/** "Recent winners as run 5. Last run, Dec 4: +35.7% vs benchmark +24.0%", after "Lands in". */
function LandsIn({ view, title }: { view: RunContextView; title: string | null }) {
  return (
    <>
      {title ? (
        <>
          <span className="min-w-0 max-w-full truncate font-medium" title={title} data-context-thesis="">{title.length > 48 ? `${title.slice(0, 47)}…` : title}</span>
          <span className="whitespace-nowrap">as run</span>
        </>
      ) : (
        <span>this thesis as run</span>
      )}
      <span className="inline-flex items-center"><ContextValue part={view.nextRun} field="context.next_run" subject="Next run number" width={32}>{view.nextRun.kind === 'value' ? view.nextRun.value : null}</ContextValue>.</span>
      {view.lastRun.kind === 'none' ? (
        <span data-context-value="No earlier run">No earlier run.</span>
      ) : (
        <>
          <span>Last run,</span>
          <span className="inline-flex items-center"><ContextValue part={view.lastRun} field="context.last_run" subject="Last run" width={56}>{view.lastRun.kind === 'value' ? view.lastRun.value : null}</ContextValue>:</span>
          <span className="inline-flex items-center"><ContextValue part={view.lastResult} field="context.last_result" subject="Last run result" width={140} tip>{view.lastResult.kind === 'value' ? view.lastResult.value : null}</ContextValue>{view.lastResult.kind === 'value' ? '.' : null}</span>
        </>
      )}
    </>
  )
}

function Info() {
  return (
    <svg aria-hidden="true" viewBox="0 0 14 14" className="h-3.5 w-3.5 shrink-0 text-[var(--text-small)]">
      <circle cx="7" cy="7" r="6" fill="none" stroke="currentColor" />
      <path d="M7 6v4M7 4v.5" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
    </svg>
  )
}
