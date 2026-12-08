import Link from 'next/link'
import { ArrowRight, Check, Layers } from 'lucide-react'
import LabErrorPrompt from '@/components/model-lab/Problem'
import AvailTag from '@/components/model-lab/frame/AvailTag'
import FamilyMark from '@/components/model-lab/frame/FamilyMark'
import BeingBuilt, { BeingBuiltBadge, BeingBuiltCell } from '@/components/ui/BeingBuilt'
import MissingValue from '@/components/ui/MissingValue'
import PricesStamp from '@/components/model-lab/frame/PricesStamp'
import PromptPanel from '@/components/ui/PromptPanel'
import { buttonClass } from '@/components/ui/Button'
import JobFold, { GroupRows, type GroupItem } from '@/components/model-lab/home/JobFold'
import { MeasureValue, RANGE_HATCH, RunStrip, StripAxis } from '@/components/model-lab/home/RunStrip'
import { boardElement } from '@/lib/model-lab/board-elements'
import { formatDay } from '@/lib/format-date'
import { MISSING_REASON } from '@/lib/missing-value'
import { capabilityTag, type CapabilityJob } from '@/lib/model-lab/capabilities'
import type { ModelLabError, RunComparison, ThesisSummary, Viewer } from '@/lib/model-lab/contract'
import type { Job } from '@/lib/model-lab/jobs'
import { familyColor, heldHue, type FamilyHue } from '@/lib/model-lab/frame'
import { labHref } from '@/lib/model-lab/ia'
import { MODELS_SHOWN, THESES_SHOWN, jobInfo, stocksLabel, thesisFamily, type JobGroup, type JobInfo, type ModelGroup, type ThesisLine } from '@/lib/model-lab/lab-home'
import { NOT_SERVED, type RunIndexItem, type RunIndexPage } from '@/lib/model-lab/run-index'
import type { DatasetStamp } from '@/lib/model-lab/dataset'
import { reasonText, reasonWord } from '@/lib/model-lab/results'
import { horizonShort } from '@/lib/model-lab/thesis-sentence'
import { benchmarkGroups, benchmarkSymbol, formatMeasure, groupMeasure as measureOfGroup, lineBand, modelShort, lineValue, measureFor, position, runValue, thesisRuns, tickLabel, type Measure, type RangeKey } from '@/lib/model-lab/run-strip'
import { missingReason, runsHref } from '@/lib/model-lab/runs-view'
import { stateCopy } from '@/lib/state-copy'
import { cn } from '@/lib/utils'

/*
 * The Lab home's blocks (round-3 Home and HomePhone). Every list is split by job, and each
 * job group names its own measure: two jobs never share a column of numbers (R3-02).
 * Family hue only on the marks of a thesis or model (FV-35).
 */

/** A home block's panel: the solid surface with a hairline border a company page's cards stand on (`ChapterCard`; design-system "Components"). */
export const PANEL = 'rounded-md border border-[var(--line)] bg-[var(--surface)] px-2.5 py-3 sm:px-4 sm:py-4'
/** A rail block's panel: the smaller panel beside the main one carries the accent edge, as the Financials tab's side card does (FV, 2026-12-08). */
export const RAIL_PANEL = cn(PANEL, 'border-l-[3px] border-l-[var(--accent)]')
/** A job group: on a phone the whole fold is one panel; from 640 px its head is a ruled line over the panel that holds its axis and rows. */
const JOB_PANEL = 'max-sm:rounded-md max-sm:border max-sm:border-[var(--line)] max-sm:bg-[var(--surface)] max-sm:px-2.5'
const JOB_BODY = 'sm:rounded-md sm:border sm:border-[var(--line)] sm:bg-[var(--surface)] sm:px-4 sm:pb-1.5'

/** One job's read of the run index: its page, or why there is none. Null: the job was not read. */
export type JobRunsRead = Readonly<{ ok: true; data: RunIndexPage } | { ok: false; error: ModelLabError }> | null

/** The colour of a thesis's marks: its family's hue when the screen holds it, quiet ink otherwise. */
const markColor = (family: string, held: ReadonlySet<FamilyHue>) => (heldHue(family, held) ? familyColor(family) : 'var(--text-small)')

/** The measure a job group's strips read, from its job's read of the run index (`groupMeasure` in run-strip). */
export function groupMeasure(group: JobGroup, read: JobRunsRead): Measure {
  return measureOfGroup(group, read?.ok ? read.data : null)
}

/*
 * A thesis row, as on the boards. Wide (round-3 Home): the statement, whole, with its stocks,
 * benchmark and runs; then the run strip (13rem), the latest value and the kept count. Phone
 * (HomePhone): the statement across the row, then a second line with the strip, the latest value
 * (5rem) and the kept count (4.5rem). The group's axis header uses this same grid, so on every
 * width the axis and every strip of the group share one column track: a dot sits under its tick.
 * The strip takes what is left: 166 px at 390, its minimum 96 px at 320, with three ticks.
 */
/** HomePhone: a job's first two theses, the rest one tap away, so the page ends within 1700 px at 320 (review round 2, N1). */
const PHONE_ROWS = 2

const ROW = 'grid grid-cols-[minmax(0,1fr)_5rem_4.5rem] items-center gap-x-2 gap-y-1.5 sm:gap-y-2 sm:grid-cols-[minmax(0,1fr)_16rem_7rem_3rem] sm:gap-x-5'

function JobTag({ info, viewer }: { info: JobInfo; viewer: Viewer }) {
  if (!info.entry || info.entry.availability.state === 'available') return null
  const tag = capabilityTag(info.entry.availability, viewer)
  return <AvailTag tag={tag.tag} reason={tag.reason} />
}

/** The strip's place in a row: the strip, "Not run" for a draft, or "Being built" until the runs' numbers are served. */
function StripCell({ thesis, read, measure, color }: { thesis: ThesisSummary; read: JobRunsRead; measure: Measure; color: string }) {
  const frame = 'relative flex h-6 w-full min-w-0 items-center sm:h-7'
  if (thesis.status === 'draft') {
    return (
      <span className={frame} {...boardElement('home.run-strip')}>
        {/* A draft's state is said once, in the Latest column ("Draft"); here it is for screen readers and the phone. */}
        <span className="text-[13px] text-content-muted sm:sr-only">Not run</span>
      </span>
    )
  }
  // The run index lists runs by job: a thesis whose job is not recorded has no read to draw from.
  if (!thesis.job) {
    return (
      <span className={frame} {...boardElement('home.run-strip')}>
        <MissingValue variant="label" reason={MISSING_REASON.notRecorded} detail="This thesis has no recorded job, so its runs aren’t listed by job." subject="Runs" />
      </span>
    )
  }
  if (read && !read.ok && read.error.code !== 'not-found') {
    return (
      <span className={frame} {...boardElement('home.run-strip')}>
        <MissingValue variant="label" reason={MISSING_REASON.notLoaded} subject="Runs" />
      </span>
    )
  }
  const runs = read?.ok ? thesisRuns(read.data, thesis.id, measure) : null
  // The index not open (404), or an older one without points: in place, at its size, as Being built.
  const unserved = !runs || (measure.kind === 'points' && runs.runs.length > 0 && runs.runs.every((r) => r.numbers.unavailable.excessPoints === NOT_SERVED))
  if (unserved) return <BeingBuiltCell subject="Runs" className="h-6 w-full sm:h-7" element="home.run-strip" />
  return (
    <span className="relative block w-full min-w-0">
      <RunStrip marks={runs.marks} measure={measure} color={color} name={thesis.statement} band={lineBand(thesis, runs.marks, measure)} track={false} stem className="h-6 sm:h-7" />
      {runs.marks.length === 0 && runs.runs.length > 0 ? (
        <span className="absolute inset-y-0 left-0 flex items-center bg-[var(--surface)] pr-1">
          <MissingValue variant="label" reason={missingReason(runValue(runs.runs[0], measure).reason).word} subject="Runs" />
        </span>
      ) : null}
    </span>
  )
}

/** One thesis in its job group: its mark and sentence, its stocks, benchmark and runs, its strip, its latest value and its kept count. */
/**
 * A run with no single number, in that number's place, with no box around it (FV, 2026-12-08):
 * a set of variants is the stack mark; any other reason is said in quiet words, the size of a
 * caption, so the row explains itself without a hover. The longer reason is the tip and the
 * accessible text; the row or run it sits in opens it.
 */
function NoNumber({ why, subject, words = false }: { why: { word: string; detail: string | null }; subject: string; /** Says "no single number" beside the stack mark, where the row has the room. */ words?: boolean }) {
  const said = why.detail ? `${why.word}. ${why.detail}` : why.word
  return why.word === 'Per variant' ? (
    <span title={said} className="inline-flex items-center gap-1.5 align-middle text-content-secondary" data-missing-value="" data-reason={why.word}>
      <Layers aria-hidden="true" className="h-[18px] w-[18px]" strokeWidth={1.75} />
      {words ? <span aria-hidden="true" className="font-sans text-[12px] leading-none">no single number</span> : null}
      <span className="sr-only">{subject}: {said}</span>
    </span>
  ) : (
    <span title={said} className="font-sans text-[13px] leading-tight text-content-muted" data-missing-value="" data-reason={why.word}>
      <span className="sr-only">{subject}: </span>
      {why.word === 'Not calculated' ? 'No result' : why.word}
      {why.detail ? <span className="sr-only">. {why.detail}</span> : null}
    </span>
  )
}

/**
 * The plot behind a row's strip (FV, 2026-12-08): a rounded tile a shade darker than the panel,
 * drawn only for a thesis that has a run to place, so a row without one stays empty and the two
 * kinds never read as one chart. Inside it the axis's ticks are thin hairlines with 0 in stronger
 * ink, over a faint wash of loss ink left of 0 and gain ink right of it. Wide screens only.
 */
function StripGrid({ measure }: { measure: Measure }) {
  const zero = position(0, measure) * 100
  return (
    <span aria-hidden="true" className="pointer-events-none absolute -inset-x-2.5 inset-y-0 hidden overflow-hidden rounded-md border border-[var(--line-soft,var(--line))] bg-[color-mix(in_srgb,var(--bg)_55%,transparent)] sm:block" data-strip-grid="">
      <span className="absolute inset-x-2.5 inset-y-0">
        <span className="absolute inset-y-0 -left-2.5 bg-[linear-gradient(90deg,transparent,color-mix(in_srgb,var(--down)_6%,transparent))]" style={{ right: `${100 - zero}%` }} />
        <span className="absolute inset-y-0 -right-2.5 bg-[linear-gradient(90deg,color-mix(in_srgb,var(--up)_8%,transparent),transparent)]" style={{ left: `${zero}%` }} />
        {measure.ticks.map((t) => (
          <span key={t} className={cn('absolute w-px -translate-x-1/2', t === 0 ? 'inset-y-0 bg-[var(--line-strong)]' : 'inset-y-2 bg-[var(--line)]')} style={{ left: `${position(t, measure) * 100}%` }} />
        ))}
      </span>
    </span>
  )
}

function ThesisRow({ line, held, read, measure, viewer, info, banded = false }: { line: ThesisLine; held: ReadonlySet<FamilyHue>; read: JobRunsRead; measure: Measure; viewer: Viewer; info: JobInfo; /** The row sits under its benchmark's band, which names the benchmark for it. */ banded?: boolean }) {
  const t: ThesisSummary = line.thesis
  const stocks = stocksLabel(t.assets)
  const day = formatDay(t.testedAt)
  const family = thesisFamily(t)
  const symbol = measure.kind === 'points' ? benchmarkSymbol(t.sentence) : null
  const runs = read?.ok && t.status !== 'draft' ? thesisRuns(read.data, t.id, measure) : null
  const latest = lineValue(t, measure)
  // A thesis with no run to draw is faded, the whole line, so it reads as nothing there yet: no colour, and it comes back to full ink under the pointer or focus (FV, 2026-12-08).
  const plotted = runs !== null && runs.marks.length > 0
  const horizons = (t.sentence?.horizons ?? t.horizons ?? []).map(horizonShort).join(', ')
  const first = plotted ? formatDay(runs.marks[0].at) : null
  const last = plotted ? formatDay(runs.marks[runs.marks.length - 1].at) : null
  const idle = t.status === 'draft' || (runs !== null && runs.marks.length === 0)
  return (
    <Link href={labHref.thesis(t.id)} data-thesis-idle={idle ? '' : undefined} className={cn(ROW, idle && 'opacity-55 grayscale transition-opacity hover:opacity-100 focus-visible:opacity-100', 'group/row rounded-md py-1.5 sm:-mx-2 sm:px-2 hover:bg-[var(--surface-soft)] focus-visible:outline-2 focus-visible:outline-[var(--accent)] sm:py-3')} data-thesis-row={t.id} data-thesis-run={t.testId ?? undefined} style={{ ['--mark' as string]: markColor(family, held) }}>
        <span className="col-span-3 min-w-0 space-y-0.5 sm:col-span-1 sm:space-y-1.5">
          <FamilyMark family={thesisFamily(t)} held={held} className="items-start [&>span:first-child]:mt-1">
            <span className="whitespace-normal text-[15px] font-medium leading-snug" title={t.statement} data-thesis-statement="">{t.statement}</span>
          </FamilyMark>
          {/* The thesis's facts as one block tinted with its mark's colour, its parts split by hairlines (FV, 2026-12-08: no boxed chips). */}
          <span
            className="ml-5 inline-flex min-w-0 max-w-full flex-wrap items-stretch overflow-hidden rounded-md font-mono text-[12px] leading-5 text-content-secondary [&>*+*]:border-l [&>*+*]:border-[var(--bg)] [&>*]:px-2 [&>*]:py-0.5"
            style={{ backgroundColor: `color-mix(in srgb, ${markColor(family, held)} 16%, transparent)` }}
            data-thesis-facts=""
          >
            {stocks ? <span className="shrink-0 text-content-primary">{stocks}</span> : null}
            {symbol && !banded ? <span data-thesis-benchmark="">vs {symbol}</span> : null}
            {runs ? (
              runs.count === null ? (
                <MissingValue variant="label" reason={MISSING_REASON.notKnown} subject="Runs" />
              ) : (
                // HomePhone keeps the count for the strip's line only; the wide board writes it here.
                <span className="max-sm:hidden" data-thesis-runs={runs.count}>{runs.count} {runs.count === 1 ? 'run' : 'runs'}</span>
              )
            ) : null}
          </span>
        </span>
        <span className="relative flex min-w-0 items-center sm:flex-col sm:items-stretch sm:self-stretch">
          {plotted ? <StripGrid measure={measure} /> : null}
          <span className="flex w-full min-w-0 flex-1 items-center">
            <StripCell thesis={t} read={read} measure={measure} color={markColor(family, held)} />
          </span>
          {/* The plot's foot: how far ahead the thesis looks, and the days its runs were made, so two rows are not read as one period. */}
          {plotted ? (
            <span className="relative -mx-[9px] mb-px hidden items-baseline justify-between gap-2 rounded-b-[5px] border-t border-[var(--line-soft,var(--line))] bg-[color-mix(in_srgb,var(--bg)_55%,var(--surface))] px-2.5 py-0.5 font-mono text-[12px] leading-5 text-content-muted sm:flex" data-strip-foot="">
              <span className="truncate text-content-secondary">{horizons}</span>
              <span className="shrink-0 whitespace-nowrap">{first && last && first !== last ? `${first} → ${last}` : last}</span>
            </span>
          ) : null}
        </span>
        <span className="block min-w-0 whitespace-nowrap max-sm:[&_*]:whitespace-normal sm:pl-4" data-latest-run="">
          {t.status === 'draft' ? (
            <span className="block font-mono text-[12px] leading-tight text-content-muted">Draft</span>
          ) : (
            <>
              {latest.value !== null ? (
                <span className="block text-[17px] leading-tight sm:text-[22px]" data-return="">
                  <span className="sr-only">Latest, {measure.title}: </span>
                  <MeasureValue value={latest.value} kind={measure.kind} />
                  {measure.kind === 'points' ? <span className="ml-1.5 font-mono text-[12px] text-content-muted">pts</span> : null}
                </span>
              ) : (
                <NoNumber why={missingReason(latest.reason)} subject={measure.title} />
              )}
              {/* What the benchmark itself returned over the run, with its name: the number the points are counted from. */}
              {measure.kind === 'points' && latest.value !== null && symbol && t.benchmarkReturn !== null ? (
                <span className="block font-mono text-[12px] leading-5 text-content-muted max-sm:hidden" data-latest-versus="">
                  vs {symbol}<span className="sr-only">, which returned</span>{' '}<span className="text-content-secondary">{formatMeasure(t.benchmarkReturn, 'return')}</span>
                </span>
              ) : null}
              <span className="block font-mono text-[12px] text-content-muted">
                {day ? <time dateTime={t.testedAt ?? undefined}>{day}</time> : <MissingValue variant="label" reason={MISSING_REASON.notKnown} subject="Run date" />}
              </span>
            </>
          )}
        </span>
        <span className="min-w-0 text-right text-caption text-content-secondary sm:whitespace-nowrap sm:text-left" data-kept={line.kept ?? 'not-loaded'}>
          {line.kept === null ? (
            <MissingValue variant="label" reason={MISSING_REASON.notLoaded} subject="Kept" />
          ) : line.kept > 0 ? (
            <span className="inline-flex items-center gap-1 text-[13px] text-content-primary">
              <Check aria-hidden="true" className="h-3.5 w-3.5" strokeWidth={2} />
              <span className="font-mono">{line.kept}<span className="sr-only"> kept</span></span>
            </span>
          ) : t.status === 'draft' && info.entry && info.entry.availability.state !== 'available' ? (
            <JobTag info={info} viewer={viewer} />
          ) : (
            <span className="sr-only">None kept</span>
          )}
        </span>
      </Link>
  )
}

/**
 * One job's theses (round-3 Home: its name, question, tag and counts, its measure's axis, up to
 * `rows` theses, two on a phone (FV-35 length), the rest behind "Show N more"). On a phone each job is a disclosure (HomePhone), only the first one open, so the
 * page keeps one screen plus a fold whatever the count; from 640 px every group shows its rows.
 */
export function JobGroupBlock({ group, viewer, held, read, open, rows = THESES_SHOWN }: { group: JobGroup; viewer: Viewer; held: ReadonlySet<FamilyHue>; read: JobRunsRead; open: boolean; rows?: number }) {
  const id = `job-${group.job ?? 'none'}`
  const measure = groupMeasure(group, read)
  const kept = group.kept === null ? null : `${group.kept} kept`
  // A points group judged against more than one benchmark is split by benchmark, each with its own axis and scale (FV, 2026-12-08).
  const benchmarks = measure.kind === 'points' ? benchmarkGroups(group.theses) : []
  const split = benchmarks.length > 1
  const items: readonly GroupItem[] = split
    ? benchmarks.flatMap((b) => {
        const ids = new Set(b.lines.map((l) => l.line.thesis.id))
        const page = read?.ok ? { ...read.data, items: read.data.items.filter((i) => ids.has(i.thesisId)) } : null
        const own = measureOfGroup({ job: group.job, theses: b.lines.map((l) => l.line) }, page)
        return [
          {
            band: true,
            rank: Math.min(...b.lines.map((l) => l.rank)),
            node: (
              <div className={cn(ROW, 'items-end py-1.5 text-caption text-content-secondary sm:-mx-4 sm:bg-[color-mix(in_srgb,var(--bg)_60%,var(--surface))] sm:px-4 sm:py-1')} data-benchmark={b.key}>
                <span className="col-span-3 flex items-baseline gap-x-2 sm:col-span-1">
                  <span className="font-mono text-[15px] text-content-secondary">vs <span className="font-medium text-content-primary">{b.label}</span></span>
                  <span className="text-content-muted">{b.lines.length} {b.lines.length === 1 ? 'thesis' : 'theses'}</span>
                </span>
                <StripAxis measure={own} zeroLabel={b.symbol} bare element={null} />
                <span />
                <span />
              </div>
            ),
          },
          ...b.lines.map((l) => ({ rank: l.rank, node: <ThesisRow key={l.line.thesis.id} line={l.line} held={held} read={read} measure={own} viewer={viewer} info={group} banded /> })),
        ]
      })
    : group.theses.map((line, rank) => ({ rank, node: <ThesisRow key={line.thesis.id} line={line} held={held} read={read} measure={measure} viewer={viewer} info={group} /> }))
  return (
    <section aria-labelledby={id} className={JOB_PANEL} data-job-group={group.job ?? 'none'}>
      {/* From 640 px the contents always show (the disclosure is a phone fold only). */}
      {/* Phone: a fold, only the first open (HomePhone). From 640 px: plain markup, every group shown. */}
      <JobFold
        kind="job"
        defaultOpen={open}
        toggleClassName="min-h-11 pb-1.5 pt-3"
        after={<JobTag info={group} viewer={viewer} />}
        head={
          <>
            <span className="text-card-title text-content-primary">{group.name}</span>
            <span className="ml-auto font-mono text-[12px] text-content-secondary">{group.theses.length}{kept ? ` · ${kept}` : ''}</span>
          </>
        }
      >
        <div className={JOB_BODY}>
        {/* The panel's head is a band of its own: the job's name and question, the measure over its scale, then Latest and Kept with the group's kept count. */}
        <div className={cn(ROW, 'items-end pb-1.5 text-caption text-content-secondary sm:-mx-4 sm:rounded-t-md sm:border-b sm:border-[var(--line)] sm:bg-[var(--surface-soft)] sm:px-4 sm:pb-3 sm:pt-4')} data-axis-row="">
          <div className="hidden min-w-0 space-y-1 sm:block" data-job-head="">
            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <h2 id={id} className="text-[20px] font-medium leading-tight text-content-primary">{group.name}</h2>
              <JobTag info={group} viewer={viewer} />
            </div>
            {group.question ? <p className="text-caption text-content-muted">{group.question}</p> : null}
          </div>
          {split ? <span className="text-caption leading-tight text-content-secondary sm:text-[13px] sm:font-medium sm:text-content-primary" data-split-measure="">Points ahead, after costs</span> : <StripAxis measure={measure} />}
          <span className="max-sm:invisible sm:pl-4">Latest</span>
          <span className="whitespace-nowrap max-sm:invisible" data-job-counts="">
            Kept{group.kept ? <span className="ml-1.5 font-mono text-content-primary">{group.kept}</span> : null}
          </span>
        </div>
        <GroupRows rows={items} shown={rows} phoneShown={Math.min(rows, PHONE_ROWS)} />
        </div>
      </JobFold>
    </section>
  )
}

/** On a phone, the job groups past the first `shown` fold behind one line, so the page length is capped whatever the count. */
export function MoreJobs({ count, children }: { count: number; children: React.ReactNode }) {
  return (
    <div data-more-jobs={count}>
      <JobFold
        kind="more"
        defaultOpen={false}
        toggleClassName="min-h-11 items-center px-3 text-label-sm text-content-secondary underline underline-offset-2"
        head={<span>{count} more {count === 1 ? 'job' : 'jobs'}</span>}
      >
        {children}
      </JobFold>
    </div>
  )
}

/** A model's number in its job's measure, from its job's read of the run index; a set or a run outside the read says why. */
function KeptValue({ model, read, measure }: { model: ModelGroup['models'][number]; read: JobRunsRead; measure: Measure }) {
  if (!read || (!read.ok && read.error.code === 'not-found')) return <BeingBuiltCell subject={measure.title} width={64} height={20} />
  // Words, never a tip button: the value sits inside the model's link (no control nested in a link).
  if (!read.ok) return <MissingValue variant="label" reason={MISSING_REASON.notLoaded} subject={measure.title} />
  const run = read.data.items.find((i) => i.testId === model.testId)
  if (!run) return <MissingValue variant="label" reason={MISSING_REASON.notKnown} subject={measure.title} />
  const { value, reason } = runValue(run, measure)
  if (value === null) {
    const why = missingReason(reason)
    return <NoNumber why={why} subject={measure.title} words />
  }
  return (
    <span className="whitespace-nowrap">
      <MeasureValue value={value} kind={measure.kind} className="text-[22px] leading-none" />
      {measure.kind === 'points' ? <span className="ml-1 font-mono text-[12px] text-content-muted">pts</span> : null}
    </span>
  )
}

/** The measure's name short enough for a rail: the benchmark is written in the thesis's own row, so the points measure drops it. */
const railMeasure = (measure: Measure) => (measure.kind === 'points' ? 'Points ahead, after costs' : measure.title)

/** What tells one run of a thesis from another: its model, or that it is a set of variants. */
function runWord(run: RunIndexItem | undefined): string {
  if (!run) return 'Model'
  if (run.variants > 1) return 'Variants'
  return run.models?.length === 1 ? modelShort(run.models[0]) : 'Model'
}

/** A rail panel's way to its whole list, one form for every panel: "All N" and an arrow, at the right of the panel's head. */
export function RailAll({ href, count, what, ...rest }: { href: string; count: number | null; /** What the list holds, for assistive technology: "kept models", "runs". */ what: string } & Record<`data-${string}`, string>) {
  return (
    <Link href={href} className="group/all inline-flex min-h-6 shrink-0 items-baseline gap-1.5 text-[13px] font-medium text-content-primary hover:underline hover:underline-offset-2" {...rest}>
      <span>All{count !== null ? <> <span className="font-mono tabular-nums" data-all-count={count}>{count}</span></> : null}<span className="sr-only"> {what}</span></span>
      <ArrowRight aria-hidden="true" className="h-3.5 w-3.5 self-center text-content-muted transition-transform group-hover/all:translate-x-0.5 motion-reduce:transition-none" strokeWidth={1.75} />
    </Link>
  )
}

/**
 * The kept models (FV, 2026-12-08): by job with the job's measure, the models kept from one thesis
 * in one block tinted with that thesis's mark: the model, when it was kept, and its number. No
 * thesis is written here: each is written once, in its row, and pointing at a model lights that
 * row. The head's link opens the Models page, which lists them all.
 */
export function KeptModels({ groups, total, families, held, reads, measures }: { groups: readonly ModelGroup[]; total: number; families: ReadonlyMap<string, string>; held: ReadonlySet<FamilyHue>; reads: ReadonlyMap<string | null, JobRunsRead>; measures: ReadonlyMap<string | null, Measure> }) {
  return (
    <section aria-labelledby="kept-models-heading" className={cn(RAIL_PANEL, 'space-y-3')} data-kept-models="" {...boardElement('home.kept-models')}>
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="kept-models-heading" className="text-section-title text-content-primary">Kept models</h2>
        <RailAll href={labHref.models()} count={total} what="kept models" data-models-link="" />
      </div>
      {groups.map((g) => {
        const measure = measures.get(g.job) ?? measureFor(g.job, [], [])
        const read = reads.get(g.job) ?? null
        const shown = g.models.slice(0, MODELS_SHOWN)
        const theses = [...new Set(shown.map((m) => m.thesisId))]
        return (
          <div key={g.job ?? 'none'} className="space-y-2">
            <div className="flex flex-wrap items-baseline justify-between gap-x-3 border-b border-[var(--line)] pb-1 text-caption">
              <h3 className="shrink-0 whitespace-nowrap text-[13px] font-medium text-content-primary">{g.name}</h3>
              <span className="text-content-muted">{railMeasure(measure)}</span>
            </div>
            {theses.map((thesisId) => {
              const models = shown.filter((m) => m.thesisId === thesisId)
              const color = markColor(families.get(thesisId) ?? 'Other', held)
              return (
                // The thesis is written once, in its row: here its mark's colour stands for it, and pointing at a model lights that row (ThesisLight).
                <ul key={thesisId} className="overflow-hidden rounded-md [&>li+li]:border-t [&>li+li]:border-[var(--surface)]" style={{ backgroundColor: `color-mix(in srgb, ${color} 16%, transparent)` }} data-kept-thesis={thesisId}>
                  {models.map((m) => (
                    <li key={m.id}>
                      <Link href={labHref.model(m.id)} className="flex min-h-12 items-center justify-between gap-3 px-3 py-1.5 hover:bg-[color-mix(in_srgb,var(--text)_6%,transparent)] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--accent)]" data-kept-model={m.id} data-thesis-ref={m.thesisId}>
                        <span className="min-w-0">
                          <FamilyMark family={families.get(m.thesisId) ?? 'Other'} held={held} className="text-[15px] font-medium">
                            <span className="sr-only">{m.statement}: </span>
                            {runWord(read?.ok ? read.data.items.find((i) => i.testId === m.testId) : undefined)}
                          </FamilyMark>
                          <span className="block pl-5 font-mono text-[12px] text-content-muted">kept {formatDay(m.kept.keptAt) ?? ''}</span>
                        </span>
                        <span className="shrink-0 text-right">
                          <KeptValue model={m} read={read} measure={measure} />
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )
            })}
            {g.models.length > MODELS_SHOWN ? <p className="px-1 text-caption text-content-muted">+{g.models.length - MODELS_SHOWN} more</p> : null}
          </div>
        )
      })}
    </section>
  )
}

/** How many runs each job group of Recent runs lists: the first job four (the board's), the next two each. */
const recentFor = (index: number) => (index === 0 ? 4 : 2)

/**
 * The latest runs, by job (round-3 Home: "Beat a benchmark" with points, "Gain before loss" with
 * its return), each job with its own measure, from the reads the theses already made (one per job,
 * never one per thesis). Before the index is installed (404) the block says so with its tag.
 */
export function RecentRuns({ reads, catalogue, measures, families, held, total }: {
  reads: readonly Readonly<{ job: string; read: JobRunsRead }>[]
  catalogue: readonly CapabilityJob[] | null
  measures: ReadonlyMap<string | null, Measure>
  families: ReadonlyMap<string, string>
  held: ReadonlySet<FamilyHue>
  total: number | null
}) {
  const heading = <h2 id="recent-runs-heading" className="text-section-title text-content-primary">Recent runs</h2>
  const read = reads.map((r) => r.read)
  if (read.length > 0 && read.every((r) => r && !r.ok && r.error.code === 'not-found')) {
    return (
      <section aria-labelledby="recent-runs-heading" className={cn(RAIL_PANEL, 'space-y-2')} data-recent-runs="not-open" {...boardElement('home.recent-runs')}>
        <div className="flex items-center justify-between gap-3">
          {heading}
          <AvailTag tag="Not yet" reason="The runs list isn’t open yet." />
        </div>
        <p className="text-caption text-content-muted">Each thesis lists its own runs.</p>
      </section>
    )
  }
  const failed = read.find((r) => r && !r.ok && r.error.code !== 'not-found')
  if (failed && !failed.ok && read.every((r) => !r || !r.ok)) {
    return (
      <section aria-labelledby="recent-runs-heading" className={cn(RAIL_PANEL, 'space-y-2')} data-recent-runs="failed" {...boardElement('home.recent-runs')}>
        {heading}
        <LabErrorPrompt error={failed.error} surface="inline" />
      </section>
    )
  }
  const pages = reads.flatMap((r) => (r.read?.ok && r.read.data.items.length > 0 ? [{ job: r.job, page: r.read.data }] : []))
  if (pages.length === 0) {
    return (
      <section aria-labelledby="recent-runs-heading" className={cn(RAIL_PANEL, 'space-y-2')} data-recent-runs="none" {...boardElement('home.recent-runs')}>
        {heading}
        <p className="text-caption text-content-muted">No runs yet.</p>
      </section>
    )
  }
  // The newest run of all the panel lists: its node is the filled one.
  const newest = pages.flatMap(({ page }, index) => page.items.slice(0, recentFor(index))).reduce<RunIndexItem | null>((best, r) => (best === null || r.at > best.at ? r : best), null)?.testId ?? null
  return (
    <section aria-labelledby="recent-runs-heading" className={cn(RAIL_PANEL, 'space-y-3')} data-recent-runs={pages.map((p) => p.job).join(' ')} {...boardElement('home.recent-runs')}>
      <div className="flex items-baseline justify-between gap-3">
        {heading}
        <RailAll href={runsHref({ job: pages[0].job })} count={total} what="runs" data-runs-link="" />
      </div>
      {pages.map(({ job, page }, index) => {
        const info = jobInfo(job, catalogue)
        const measure = measures.get(job) ?? measureFor(job, [], [])
        return (
          // HomePhone draws one job's latest three runs: the others are a tap away on Runs.
          <div key={job} className={cn('space-y-1.5', index > 0 && 'max-sm:hidden')} data-recent-job={job}>
            <div className="flex flex-wrap items-baseline justify-between gap-x-3 border-b border-[var(--line)] pb-1 text-caption">
              <h3 className="shrink-0 whitespace-nowrap text-[13px] font-medium text-content-primary">{info.name}</h3>
              <span className="text-content-muted">{railMeasure(measure)}</span>
            </div>
            {/* A line of time, newest first: each run a node on it, the newest filled; the node's colour is its thesis's, written once in its row. */}
            <ol className="relative ml-[5px] space-y-1 border-l border-[var(--line-strong)] pb-0.5 pl-4 pt-1">
              {page.items.slice(0, recentFor(index)).map((r, i, list) => (
                <RecentRun
                  key={r.testId}
                  run={r}
                  measure={measure}
                  color={markColor(families.get(r.thesisId) ?? 'Other', held)}
                  named={i === 0 || list[i - 1].thesisId !== r.thesisId}
                  newest={r.testId === newest}
                  className={i >= PHONE_RECENT ? 'max-sm:hidden' : undefined}
                />
              ))}
            </ol>
          </div>
        )
      })}
    </section>
  )
}

/** HomePhone's recent runs: the first job's latest three. */
const PHONE_RECENT = 3

function RecentRun({ run, measure, color, named, newest, className }: { run: RunIndexItem; measure: Measure; color: string; /** The first of a thesis's runs in a row: a little air above it. */ named: boolean; newest: boolean; className?: string }) {
  const { value, reason } = runValue(run, measure)
  const why = missingReason(reason)
  const facts = [
    run.horizons && run.horizons.length > 0 ? run.horizons.map(horizonShort).join(', ') : null,
    // Two decimals, as the Runs table writes a run's coins.
    run.cost !== null ? `${run.cost.toFixed(2)} coins` : null,
  ].filter((f): f is string => f !== null)
  return (
    <li className={cn(named && 'pt-1 first:pt-0', className)}>
      <Link
        href={labHref.run(run.testId)}
        data-recent-run={run.testId}
        data-thesis-ref={run.thesisId}
        data-newest={newest ? '' : undefined}
        className="relative flex min-h-11 items-center justify-between gap-3 rounded-md px-2.5 py-1 hover:brightness-125 focus-visible:outline-2 focus-visible:outline-[var(--accent)]"
        style={{ backgroundColor: `color-mix(in srgb, ${color} ${newest ? 24 : 13}%, transparent)` }}
      >
        {/* The run's node on the line: a ring, or filled with a halo for the newest run of all, as the latest dot of a strip. */}
        <span
          aria-hidden="true"
          className={cn('absolute top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full', newest ? 'h-3 w-3' : 'h-2.5 w-2.5 border-2 bg-[var(--surface)]')}
          style={{ left: '-17px', ...(newest ? { background: color, boxShadow: `0 0 0 4px color-mix(in srgb, ${color} 24%, transparent)` } : { borderColor: color }) }}
        />
        <span className="min-w-0">
          <span className="sr-only">{run.thesisTitle}: </span>
          <span className="flex items-baseline gap-2 whitespace-nowrap">
            <span className="text-[14px] font-medium text-content-primary">{run.variants > 1 ? `${run.variants} variants` : runWord(run)}</span>
            <span className="font-mono text-[12px] text-content-secondary">{formatDay(run.at) ?? ''}</span>
          </span>
          {/* What was run, to tell one run from another: its horizon and what it cost, each only where it is served. */}
          {facts.length > 0 ? <span className="block font-mono text-[12px] leading-snug text-content-muted" data-recent-facts="">{facts.join(' · ')}</span> : null}
        </span>
        <span className="flex shrink-0 items-center gap-2 text-right">
          {value === null ? (
            <NoNumber why={why} subject={measure.title} />
          ) : (
            <span className="whitespace-nowrap">
              <MeasureValue value={value} kind={measure.kind} className="text-[14px] leading-none" />
              {measure.kind === 'points' ? <span className="ml-1 font-mono text-[12px] text-content-muted">pts</span> : null}
            </span>
          )}
          {run.kept ? <Check role="img" aria-label="Kept" className="h-3.5 w-3.5 text-content-primary" strokeWidth={2} /> : null}
        </span>
      </Link>
    </li>
  )
}

/** The jobs a run can do, each with its tag (round-3 Home, "Start by job"): on first use at every width; under the theses from 640 px up (the phone board has none). */
export function StartByJob({ jobs, viewer, notOnPhone = false, beside = false }: { jobs: readonly CapabilityJob[]; viewer: Viewer; notOnPhone?: boolean; beside?: boolean }) {
  const shown = jobs.filter((j) => !j.example)
  if (shown.length === 0) return null
  return (
    <section aria-labelledby="start-by-job-heading" className={cn('space-y-3', notOnPhone && 'hidden sm:block')} data-start-by-job="" {...boardElement('home.start-by-job')}>
      <div className="flex flex-wrap items-baseline gap-x-3">
        <h2 id="start-by-job-heading" className="text-section-title text-content-primary">Start by job</h2>
        <span className="text-caption text-content-muted">Each run does one job</span>
      </div>
      <ul className={cn('grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5', beside ? 'xl:grid-cols-4' : 'xl:grid-cols-6')}>
        {shown.map((j) => {
          const tag = capabilityTag(j.availability, viewer)
          return (
            <li key={j.id} className="space-y-2 rounded-md border border-[var(--line)] bg-[var(--surface)] p-3" data-job={j.id}>
              <p className="text-body-sm font-medium text-content-primary">{j.name}</p>
              <AvailTag tag={tag.tag} reason={tag.reason} />
            </li>
          )
        })}
      </ul>
    </section>
  )
}

/**
 * The key to the run marks (round-3 Home: "● Latest run ○ Earlier ✓ Kept ▨ Chance range";
 * HomePhone: "● Latest ○ Earlier ✓ Kept"). Fixed labels, drawn as content. The "Chance range"
 * item keys the hatched band a strip draws (`rangeKey`): drawn only when a band is, when the plan
 * withholds it ("Locked · plan"), or as "Being built" when nothing serves it; otherwise there is
 * no band to key and no item. On a phone the item wraps to a second line rather than leave.
 */
export function HomeLegend({ range }: { range: RangeKey }) {
  const item = 'inline-flex items-center gap-1.5 whitespace-nowrap'
  return (
    <p className="flex min-h-6 w-fit flex-wrap items-center gap-x-4 gap-y-1 text-caption text-content-secondary" aria-label="Key to the run marks" {...boardElement('home.legend')}>
      <span className={item}>
        <span aria-hidden="true" className="h-2.5 w-2.5 rounded-full bg-content-secondary" />
        <span>Latest<span className="hidden sm:inline"> run</span></span>
      </span>
      <span className={item}>
        <span aria-hidden="true" className="h-2.5 w-2.5 rounded-full border-2 border-content-secondary" />
        Earlier
      </span>
      <span className={item}>
        <Check aria-hidden="true" className="h-3 w-3" strokeWidth={2} />
        Kept
      </span>
      {range.state === 'none' ? null : (
        <span className={item} data-legend-range={range.state}>
          <span aria-hidden="true" className={cn(RANGE_HATCH, 'relative')}>
            <span className="absolute inset-y-0 left-0 w-px bg-[var(--line-strong)]" />
            <span className="absolute inset-y-0 right-0 w-px bg-[var(--line-strong)]" />
          </span>
          Chance range
          {range.state === 'locked' ? (
            // The plan withholds the range: its reason in the result pages' words ("Locked · plan").
            <MissingValue variant="label" reason={reasonWord(range.reason)} detail={reasonText(range.reason)} subject="Chance range" className="ml-0.5" />
          ) : range.state === 'not-served' ? (
            <BeingBuiltBadge className="ml-0.5" />
          ) : null}
        </span>
      )}
    </p>
  )
}

/** A two-run axis in the pair's job measure: each run as a mark, A in ink, B in the accent (FV-35: a named pair, not a family). */
function PairStrip({ a, b, measure }: { a: number; b: number; measure: Measure }) {
  const scale = measureFor(measure.kind === 'points' ? 'beat' : null, [], [a, b])
  const x = (v: number) => position(v, scale) * 100
  return (
    <div className="space-y-1">
      <div role="img" aria-label={`A ${formatMeasure(a, measure.kind)}, B ${formatMeasure(b, measure.kind)}, ${measure.title.toLowerCase()}`} className="relative h-6" data-pair-strip={measure.kind}>
        <span aria-hidden="true" className="absolute inset-x-0 top-1/2 h-px bg-[var(--line)]" />
        <span aria-hidden="true" className="absolute top-1 h-4 w-px bg-[var(--line-strong)]" style={{ left: `${x(0)}%` }} />
        <span aria-hidden="true" className="absolute top-1/2 h-0.5 -translate-y-1/2 bg-content-secondary" style={{ left: `${Math.min(x(a), x(b))}%`, width: `${Math.abs(x(b) - x(a))}%` }} />
        <span aria-hidden="true" className="absolute top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[var(--text)]" style={{ left: `${x(a)}%` }} />
        <span aria-hidden="true" className="absolute top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[var(--color-accent)]" style={{ left: `${x(b)}%` }} />
      </div>
      <div aria-hidden="true" className="flex justify-between font-mono text-[12px] text-content-muted">
        <span>{tickLabel(scale.min, measure.kind)}</span>
        <span>{measure.kind === 'points' ? '0' : tickLabel(0, measure.kind)}</span>
        <span>{tickLabel(scale.max, measure.kind)}</span>
      </div>
    </div>
  )
}

/** The gap A − B (the compare's total points: the two runs' returns after costs, in percentage points) with its served 90% range, on a symmetric axis. */
function GapBar({ point, range }: { point: number; range: readonly [number, number] }) {
  const reach = Math.max(20, ...[point, ...range].map((v) => Math.ceil(Math.abs(v) / 10) * 10))
  const x = (v: number) => ((v + reach) / (2 * reach)) * 100
  return (
    <div className="space-y-1">
      <div role="img" aria-label={`Gap A − B ${formatMeasure(point, 'points')} points, 90% range ${formatMeasure(range[0], 'points')} to ${formatMeasure(range[1], 'points')}`} className="relative h-5">
        <span aria-hidden="true" className="absolute top-0.5 h-4 w-px bg-[var(--line-strong)]" style={{ left: `${x(0)}%` }} />
        <span aria-hidden="true" className="absolute top-1/2 h-px bg-[var(--text)]" style={{ left: `${x(range[0])}%`, width: `${x(range[1]) - x(range[0])}%` }} />
        <span aria-hidden="true" className="absolute top-1 h-3 w-px bg-[var(--text)]" style={{ left: `${x(range[0])}%` }} />
        <span aria-hidden="true" className="absolute top-1 h-3 w-px bg-[var(--text)]" style={{ left: `${x(range[1])}%` }} />
        <span aria-hidden="true" className="absolute top-1/2 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rotate-45 bg-[var(--color-accent)]" style={{ left: `${x(point)}%` }} />
      </div>
      <div aria-hidden="true" className="flex justify-between font-mono text-[12px] text-content-muted">
        <span>{tickLabel(-reach, 'points')}</span>
        <span>0</span>
        <span>{tickLabel(reach, 'points')}</span>
      </div>
    </div>
  )
}

export type WorthComparingRead = Readonly<{
  pair: Readonly<{ a: RunIndexItem; b: RunIndexItem; job: Job }>
  /** The pair's job measure (points for beat, return for the others), as its job group draws it. */
  measure: Measure
  /** The compare read of A against B, the order Compare opens: its served difference is A − B. */
  comparison: Readonly<{ ok: true; data: RunComparison } | { ok: false; error: ModelLabError }>
}> | null

/** "· same job" when both runs serve the same job; until both serve one, in place as Being built. */
function SameJob({ a, b }: { a: RunIndexItem; b: RunIndexItem }) {
  if (a.job === null || b.job === null) return <BeingBuiltCell subject="Job" width={80} height={20} />
  return <span className="shrink-0 font-mono text-[12px] text-content-muted" data-pair-job={a.job === b.job ? 'same' : 'different'}>· {a.job === b.job ? 'same job' : 'different jobs'}</span>
}

/**
 * Two runs of one thesis side by side (round-3 Home rail): A and B with their values in the job's
 * measure, both on one axis, the gap A − B with its served 90% range, the settings that differ,
 * and Compare, which opens the same order (A, B), so its sign is the card's. The pair is the
 * thesis's newest two finished single runs in the reads the home already made; the gap is one
 * compare read. No pair: the block's empty state, never a made-up pair.
 */
export function WorthComparing({ read, families, held, unread }: { read: WorthComparingRead; families: ReadonlyMap<string, string>; held: ReadonlySet<FamilyHue>; unread: boolean }) {
  const heading = <h2 id="worth-comparing-heading" className="text-section-title text-content-primary">Worth comparing</h2>
  const frame = cn(RAIL_PANEL, 'min-h-[330px] space-y-3')
  // The index not open: the block in place, at its size, as Being built.
  if (unread) {
    return (
      <BeingBuilt size="rail" height={330} label="Worth comparing" headingLevel="h2" element="home.worth-comparing">
        Two runs of one thesis, side by side, with the gap between them and its range.
      </BeingBuilt>
    )
  }
  if (!read) {
    const copy = stateCopy('lab.home.compare.none')
    return (
      <section aria-labelledby="worth-comparing-heading" className={frame} data-worth-comparing="none" {...boardElement('home.worth-comparing')}>
        {heading}
        <PromptPanel
          surface={copy.surface}
          status={copy.status}
          statusLabel={copy.statusLabel}
          title={copy.title}
          description={copy.description}
          actions={<Link href={runsHref({})} className={buttonClass({ variant: 'secondary', size: 'sm' })}>{copy.primary}</Link>}
        />
      </section>
    )
  }
  const { a, b } = read.pair
  const measure = read.measure
  // The pair was picked for having a value in this measure on both sides.
  const av = runValue(a, measure).value as number
  const bv = runValue(b, measure).value as number
  const family = families.get(a.thesisId) ?? 'Other'
  const diff = read.comparison.ok ? read.comparison.data.difference : null
  const gap = diff?.totalPoints
  const range = gap?.interval90 ?? null
  const settings = read.comparison.ok ? (read.comparison.data.configDiff ?? []).slice(0, 2) : []
  const side = (letter: 'A' | 'B', run: RunIndexItem, value: number) => (
    <li className="grid grid-cols-[1.25rem_auto_minmax(0,1fr)_auto] items-center gap-x-2.5" data-pair-side={letter}>
      <span aria-hidden="true" className={cn('inline-flex h-5 w-5 items-center justify-center rounded-[3px] font-mono text-[12px] font-medium', letter === 'A' ? 'bg-[var(--text)] text-[var(--bg)]' : 'bg-[var(--color-accent)] text-[var(--bg)]')}>{letter}</span>
      <span className="font-mono text-[14px] text-content-primary"><span className="sr-only">{letter}: </span>{formatDay(run.at) ?? ''}</span>
      <span className="truncate font-mono text-[12px] text-content-muted">{run.models?.length === 1 ? modelShort(run.models[0]) : ''}</span>
      <MeasureValue value={value} kind={measure.kind} className="text-[14px]" />
    </li>
  )
  return (
    <section aria-labelledby="worth-comparing-heading" className={frame} data-worth-comparing={`${a.testId} ${b.testId}`} {...boardElement('home.worth-comparing')}>
      {heading}
      <div className="flex min-w-0 items-center gap-2 overflow-hidden" data-thesis-ref={a.thesisId} tabIndex={-1}>
        <FamilyMark family={family} held={held} className="min-w-0 max-w-full text-body-sm">
          <span className="sr-only">{a.thesisTitle}: </span>
          <span className="block whitespace-nowrap font-medium">Two of its runs</span>
        </FamilyMark>
        <SameJob a={a} b={b} />
      </div>
      <ul className="space-y-1.5">
        {side('A', a, av)}
        {side('B', b, bv)}
      </ul>
      <PairStrip a={av} b={bv} measure={measure} />
      <div className="space-y-1" data-pair-gap="">
        <p className="font-mono text-[12px] text-content-secondary">Gap A − B, 90% range</p>
        {gap && gap.point !== null && range ? (
          <GapBar point={gap.point} range={range} />
        ) : read.comparison.ok ? (
          <MissingValue variant="label" reason={missingReason(read.comparison.data.unavailable.difference ?? gap?.intervalUnavailable ?? undefined).word} subject="Gap A − B" />
        ) : (
          <MissingValue variant="label" reason={MISSING_REASON.notLoaded} subject="Gap A − B" />
        )}
      </div>
      {settings.length > 0 ? (
        <ul className="space-y-0.5 text-caption text-content-secondary" data-pair-settings="">
          {settings.map((d) => (
            <li key={d.key}>
              <span className="text-content-muted">{d.label}</span>{' '}
              {d.a ?? <MissingValue reason={MISSING_REASON.notRecorded} subject={`${d.label}, A`} />} → {d.b ?? <MissingValue reason={MISSING_REASON.notRecorded} subject={`${d.label}, B`} />}
            </li>
          ))}
        </ul>
      ) : null}
      <div className="flex items-center justify-between gap-3 pt-1">
        <span className="font-mono text-[12px] text-content-muted">
          {range ? `${range[0] <= 0 && range[1] >= 0 ? 'Could be luck' : 'Range clear of 0'} · ${formatMeasure(range[0], 'points')} to ${formatMeasure(range[1], 'points')}` : null}
        </span>
        <Link href={labHref.compare({ testId: a.testId, variantId: null }, { testId: b.testId, variantId: null })} className={buttonClass({ variant: 'secondary', size: 'sm' })} data-pair-compare="">Compare</Link>
      </div>
    </section>
  )
}

/** The date the prices end, at the end of the counts line (round-3 Home; HomePhone: its own line); Being built at its final size until it is served. */
export function PriceStamp({ stamp, className }: { stamp: DatasetStamp; className?: string }) {
  return <PricesStamp stamp={stamp} element="home.price-stamp" width={176} height={24} className={className} />
}
