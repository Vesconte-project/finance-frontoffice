import Link from 'next/link'
import { Check } from 'lucide-react'
import LabErrorPrompt from '@/components/model-lab/Problem'
import AvailTag from '@/components/model-lab/frame/AvailTag'
import FamilyMark from '@/components/model-lab/frame/FamilyMark'
import type { FamilyHue } from '@/lib/model-lab/frame'
import BeingBuilt, { BeingBuiltCell } from '@/components/ui/BeingBuilt'
import MissingValue from '@/components/ui/MissingValue'
import { boardElement } from '@/lib/model-lab/board-elements'
import { formatDay } from '@/lib/format-date'
import { MISSING_REASON } from '@/lib/missing-value'
import { capabilityTag, type CapabilityJob } from '@/lib/model-lab/capabilities'
import type { ModelLabError, ThesisSummary, Viewer } from '@/lib/model-lab/contract'
import { labHref } from '@/lib/model-lab/ia'
import { MODELS_SHOWN, RECENT_RUNS, THESES_SHOWN, jobInfo, stocksLabel, thesisFamily, type JobGroup, type JobInfo, type ModelGroup, type ThesisLine } from '@/lib/model-lab/lab-home'
import type { RunIndexPage } from '@/lib/model-lab/run-index'
import { missingReason, percent, runsHref } from '@/lib/model-lab/runs-view'
import { cn } from '@/lib/utils'

/*
 * The Lab home's blocks (round-3 Home and HomePhone). Every list is split by job, and each
 * job group names its own measure: two jobs never share a column of numbers (R3-02).
 * Family hue only on the ring before a thesis or model (FV-35).
 */

/*
 * A thesis row, as on the boards. Wide (round-3 Home): the statement, whole, then the run
 * strip (13rem), the latest run and the kept count. Phone (HomePhone): the statement and its
 * stocks across the row, then the strip on its own line beside the latest run and the kept count.
 */
const ROW = 'grid grid-cols-[10.5rem_minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1.5 sm:gap-y-2 sm:grid-cols-[minmax(0,1fr)_13rem_8.5rem_4.5rem] sm:gap-x-5'

function JobTag({ info, viewer }: { info: JobInfo; viewer: Viewer }) {
  if (!info.entry || info.entry.availability.state === 'available') return null
  const tag = capabilityTag(info.entry.availability, viewer)
  return <AvailTag tag={tag.tag} reason={tag.reason} />
}

/** A served percent (the thesis line's unit, `theses.ts`) in gain or loss ink, printed as Recent runs prints it. */
function Signed({ value }: { value: number }) {
  return <span className={cn('font-mono tabular-nums', value > 0 ? 'text-[var(--up-ink,var(--up))]' : value < 0 ? 'text-[var(--down)]' : 'text-content-primary')}>{percent(value)}</span>
}

/** One thesis in its job group: its mark and sentence, its stocks, its latest run and how many of its models are kept. */
function ThesisRow({ line, held }: { line: ThesisLine; held: ReadonlySet<FamilyHue> }) {
  const t: ThesisSummary = line.thesis
  const stocks = stocksLabel(t.assets)
  const day = formatDay(t.testedAt)
  return (
    <li>
      <Link href={labHref.thesis(t.id)} className={cn(ROW, 'rounded-md px-2 py-2.5 sm:py-3 hover:bg-[var(--surface-soft)] focus-visible:outline-2 focus-visible:outline-[var(--accent)]')} data-thesis-row={t.id} data-thesis-run={t.testId ?? undefined}>
        <span className="col-span-3 min-w-0 space-y-1.5 sm:col-span-1">
          <FamilyMark family={thesisFamily(t)} held={held} className="items-start [&>span:first-child]:mt-1">
            <span className="line-clamp-2 whitespace-normal text-[15px] leading-snug" title={t.statement} data-thesis-statement="">{t.statement}</span>
          </FamilyMark>
          {stocks ? (
            <span className="ml-5 flex min-w-0 items-center gap-2">
              <span className="inline-block shrink-0 rounded-[3px] border border-[var(--line)] px-1.5 py-px font-mono text-xs text-content-secondary">{stocks}</span>
            </span>
          ) : null}
        </span>
        {/* Each run of the thesis as a mark on one scale: not served yet (FV-36), so Being built at its final size (Home 208 × 28, HomePhone about 150 × 24). */}
        <span className="block min-w-0 pl-5 sm:pl-0">
          <BeingBuiltCell subject="Runs" className="h-6 sm:h-7" element="home.run-strip" />
        </span>
        <span className="block min-w-0" data-latest-run="">
          {t.status === 'draft' ? (
            <MissingValue variant="label" reason={MISSING_REASON.notTested} subject="Latest run" />
          ) : (
            <>
              {t.returnAfterCosts !== null ? (
                <span className="block text-[15px] leading-tight" data-return="">
                  <span className="sr-only">After costs </span>
                  <Signed value={t.returnAfterCosts} />
                  {/* Phones: the value and its day only, as on HomePhone; the benchmark's return from 640 px. */}
                  {t.benchmarkReturn !== null ? <span className="ml-1.5 hidden font-mono text-[12px] text-content-muted sm:inline">vs {percent(t.benchmarkReturn)}</span> : null}
                </span>
              ) : (
                <MissingValue variant="label" reason={t.unavailable?.returnAfterCosts === 'test_is_a_set' ? 'Per variant' : MISSING_REASON.notCalculated} subject="Return after costs" />
              )}
              <span className="block font-mono text-[12px] text-content-muted">
                {day ? <time dateTime={t.testedAt ?? undefined}>{day}</time> : <MissingValue reason={MISSING_REASON.notKnown} subject="Run date" />}
              </span>
            </>
          )}
        </span>
        <span className="text-right text-caption text-content-secondary" data-kept={line.kept ?? 'not-loaded'}>
          {line.kept === null ? (
            <MissingValue variant="label" reason={MISSING_REASON.notLoaded} subject="Kept" />
          ) : line.kept > 0 ? (
            <span className="inline-flex items-center gap-1 text-content-primary">
              <Check aria-hidden="true" className="h-3.5 w-3.5" strokeWidth={2} />
              {line.kept === 1 ? 'Kept' : `${line.kept} kept`}
            </span>
          ) : (
            <span className="text-content-muted">None kept</span>
          )}
        </span>
      </Link>
    </li>
  )
}

/** One job's theses: its name and question, its counts, its own measure, then up to three theses. */
export function JobGroupBlock({ group, viewer, held }: { group: JobGroup; viewer: Viewer; held: ReadonlySet<FamilyHue> }) {
  const shown = group.theses.slice(0, THESES_SHOWN)
  const more = group.theses.slice(THESES_SHOWN)
  const id = `job-${group.job ?? 'none'}`
  return (
    <section aria-labelledby={id} className="border-t border-[var(--line)] pt-4" data-job-group={group.job ?? 'none'}>
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <h2 id={id} className="text-card-title text-content-primary">{group.name}</h2>
        {/* Phones: the name and the counts on one line, as on HomePhone; the question from 640 px. */}
        {group.question ? <span className="hidden text-caption text-content-muted sm:inline">{group.question}</span> : null}
        <JobTag info={group} viewer={viewer} />
        <span className="ml-auto flex items-baseline gap-3 font-mono text-[12px] text-content-muted">
          <span>
            {group.theses.length} {group.theses.length === 1 ? 'thesis' : 'theses'}{group.kept === null ? null : ` · ${group.kept} kept`}
          </span>
          {group.job ? <Link href={runsHref({ job: group.job })} className="font-sans text-label-sm text-content-secondary underline underline-offset-2" aria-label={`Runs of ${group.name}`}>Runs</Link> : null}
        </span>
      </div>
      <div aria-hidden="true" className={`${ROW} mt-2 hidden px-2 text-caption text-content-muted sm:grid`}>
        <span>Thesis</span>
        <span>Runs</span>
        <span>Latest run · after costs</span>
        <span className="text-right">Kept</span>
      </div>
      <ul className="divide-y divide-[var(--line-soft,var(--line))]">
        {shown.map((line) => <ThesisRow key={line.thesis.id} line={line} held={held} />)}
      </ul>
      {more.length > 0 ? (
        <details className="group">
          <summary className="inline-flex min-h-8 cursor-pointer list-none items-center px-2 text-label-sm text-content-secondary underline underline-offset-2 group-open:hidden">Show {more.length} more</summary>
          <ul className="divide-y divide-[var(--line-soft,var(--line))]">
            {more.map((line) => <ThesisRow key={line.thesis.id} line={line} held={held} />)}
          </ul>
        </details>
      ) : null}
    </section>
  )
}

/** The kept models: their count, then by job, each with its keep date. The Models page lists them all. */
export function KeptModels({ groups, total, families, held }: { groups: readonly ModelGroup[]; total: number; families: ReadonlyMap<string, string>; held: ReadonlySet<FamilyHue> }) {
  return (
    <section aria-labelledby="kept-models-heading" className="space-y-3" data-kept-models="">
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="kept-models-heading" className="text-section-title text-content-primary">Kept models</h2>
        <span className="font-mono text-2xl tabular-nums text-content-primary" data-kept-count={total}>{total}</span>
      </div>
      {groups.map((g) => (
        <div key={g.job ?? 'none'} className="space-y-1">
          <h3 className="border-b border-[var(--line)] pb-1 text-caption font-medium text-content-secondary">{g.name}</h3>
          <ul>
            {g.models.slice(0, MODELS_SHOWN).map((m) => (
              <li key={m.id}>
                <Link href={labHref.model(m.id)} className="flex min-h-11 items-center gap-3 rounded-md px-1 py-1.5 hover:bg-[var(--surface-soft)]">
                  <span className="min-w-0 flex-1">
                    <FamilyMark family={families.get(m.thesisId) ?? 'Other'} held={held} className="w-full">
                      <span className="block truncate text-body-sm" title={m.statement}>{m.statement}</span>
                    </FamilyMark>
                    <span className="ml-5 block font-mono text-[12px] text-content-muted">Kept {formatDay(m.kept.keptAt) ?? ''}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
          {g.models.length > MODELS_SHOWN ? <p className="px-1 text-caption text-content-muted">+{g.models.length - MODELS_SHOWN} more</p> : null}
        </div>
      ))}
      <Link href={labHref.models()} className="inline-flex min-h-6 items-center text-label-sm text-content-primary underline underline-offset-2">Models</Link>
    </section>
  )
}

export type RecentRunsRead = Readonly<{ ok: true; data: RunIndexPage } | { ok: false; error: ModelLabError }> | null

/**
 * One job's latest runs, from one read of the run index (never one read per job), with
 * links to the other jobs that have runs. Before the index is installed (404) the block
 * says so with its tag and lists nothing.
 */
export function RecentRuns({ read, catalogue }: { read: RecentRunsRead; catalogue: readonly CapabilityJob[] | null }) {
  const heading = <h2 id="recent-runs-heading" className="text-section-title text-content-primary">Recent runs</h2>
  if (read && !read.ok && read.error.code === 'not-found') {
    return (
      <section aria-labelledby="recent-runs-heading" className="space-y-2" data-recent-runs="not-open">
        <div className="flex items-center justify-between gap-3">
          {heading}
          <AvailTag tag="Not yet" reason="The runs list isn’t open yet." />
        </div>
        <p className="text-caption text-content-muted">Each thesis lists its own runs.</p>
      </section>
    )
  }
  if (read && !read.ok) {
    return (
      <section aria-labelledby="recent-runs-heading" className="space-y-2" data-recent-runs="failed">
        {heading}
        <LabErrorPrompt error={read.error} surface="inline" />
      </section>
    )
  }
  if (!read) {
    return (
      <section aria-labelledby="recent-runs-heading" className="space-y-2" data-recent-runs="none">
        {heading}
        <p className="text-caption text-content-muted">No runs yet.</p>
      </section>
    )
  }
  const { job, items, counts } = read.data
  const info = jobInfo(job, catalogue)
  const others = Object.entries(counts.byJob).filter(([j, n]) => j !== job && n > 0).sort(([, a], [, b]) => b - a)
  return (
    <section aria-labelledby="recent-runs-heading" className="space-y-2" data-recent-runs={job}>
      {heading}
      <div className="flex items-baseline justify-between gap-3 border-b border-[var(--line)] pb-1">
        <h3 className="text-caption font-medium text-content-secondary">{info.name}</h3>
        <span className="text-caption text-content-muted">After costs</span>
      </div>
      {items.length === 0 ? <p className="text-caption text-content-muted">No runs of this job yet.</p> : null}
      <ul>
        {items.slice(0, RECENT_RUNS).map((r) => {
          const value = r.numbers.returnAfterCosts
          const why = missingReason(r.numbers.unavailable.returnAfterCosts)
          return (
            <li key={r.testId}>
              <Link href={labHref.run(r.testId)} data-recent-run={r.testId} className="grid min-h-10 grid-cols-[3.5rem_minmax(0,1fr)_auto_1rem] items-center gap-x-3 rounded-md px-1 hover:bg-[var(--surface-soft)]">
                <span className="font-mono text-[12px] text-content-muted">{formatDay(r.at) ?? ''}</span>
                <span className="truncate text-body-sm text-content-primary" title={r.thesisTitle}>{r.thesisTitle}</span>
                <span className="text-right font-mono text-[13px] tabular-nums">
                  {value === null ? (
                    <MissingValue reason={why.word} detail={why.detail} subject="After costs" />
                  ) : (
                    <span className={value > 0 ? 'text-[var(--up-ink,var(--up))]' : value < 0 ? 'text-[var(--down)]' : 'text-content-primary'}>{percent(value)}</span>
                  )}
                </span>
                <span>{r.kept ? <Check role="img" aria-label="Kept" className="h-3.5 w-3.5 text-content-primary" strokeWidth={2} /> : null}</span>
              </Link>
            </li>
          )
        })}
      </ul>
      <p className="flex flex-wrap gap-x-4 gap-y-1 pt-1 text-label-sm">
        <Link href={runsHref({ job })} className="inline-flex min-h-6 items-center text-content-primary underline underline-offset-2" data-runs-link="">
          Runs · {counts.total}
        </Link>
        {others.map(([j, n]) => (
          <Link key={j} href={runsHref({ job: j })} className="inline-flex min-h-6 items-center text-content-secondary underline underline-offset-2">
            {jobInfo(j, catalogue).name} · {n}
          </Link>
        ))}
      </p>
    </section>
  )
}

/** The jobs a run can do, each with its tag (round-3 Home, "Start by job"): on first use at every width; under the theses from 640 px up (the phone board has none). */
export function StartByJob({ jobs, viewer, notOnPhone = false }: { jobs: readonly CapabilityJob[]; viewer: Viewer; notOnPhone?: boolean }) {
  const shown = jobs.filter((j) => !j.example)
  if (shown.length === 0) return null
  return (
    <section aria-labelledby="start-by-job-heading" className={cn('space-y-3', notOnPhone && 'hidden sm:block')} data-start-by-job="" {...boardElement('home.start-by-job')}>
      <div className="flex flex-wrap items-baseline gap-x-3">
        <h2 id="start-by-job-heading" className="text-section-title text-content-primary">Start by job</h2>
        <span className="text-caption text-content-muted">Each run does one job</span>
      </div>
      <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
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
 * The key to the run strip's marks (round-3 Home: "● Latest run ○ Earlier ✓ Kept ▨ Chance range",
 * one line of about 310 px above the theses; HomePhone: "● Latest ○ Earlier ✓ Kept"). Fixed
 * labels, no data: drawn as content, never "Being built". Ink only, so no mark reads as a verdict.
 */
export function HomeLegend() {
  const item = 'inline-flex items-center gap-1.5 whitespace-nowrap'
  return (
    <p className="inline-flex h-6 w-fit items-center gap-x-4 text-caption text-content-secondary" aria-label="Key to the run marks" {...boardElement('home.legend')}>
      <span className={item}>
        <span aria-hidden="true" className="h-2 w-2 rounded-full bg-content-secondary" />
        <span>Latest<span className="hidden sm:inline"> run</span></span>
      </span>
      <span className={item}>
        <span aria-hidden="true" className="h-2 w-2 rounded-full border border-content-secondary" />
        Earlier
      </span>
      <span className={item}>
        <Check aria-hidden="true" className="h-3 w-3" strokeWidth={2} />
        Kept
      </span>
      <span className={cn(item, 'hidden sm:inline-flex')}>
        <span aria-hidden="true" className="h-2.5 w-4 bg-[repeating-linear-gradient(135deg,var(--text-small)_0_1px,transparent_1px_4px)]" />
        Chance range
      </span>
    </p>
  )
}

/** Two runs of one job worth a look side by side (round-3 Home rail), at its final size until it is served. */
export function WorthComparing() {
  return (
    <BeingBuilt size="rail" height={330} label="Worth comparing" headingLevel="h2" element="home.worth-comparing">
      Two runs of one job, side by side, with the gap between them and its range.
    </BeingBuilt>
  )
}

/** The date the prices end, at the end of the counts line (round-3 Home; HomePhone: its own line), at its final size until it is served. */
export function PriceStamp() {
  return <BeingBuiltCell subject="Prices to" width={176} height={24} element="home.price-stamp" />
}
