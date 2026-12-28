import Link from 'next/link'
import BlockFrame from '@/components/model-lab/frame/BlockFrame'
import EquityChart, { type ChartItem } from '@/components/model-lab/EquityChart'
import { PeriodCount } from '@/components/model-lab/run/TestPeriods'
import MissingValue from '@/components/ui/MissingValue'
import type { DifferenceYear, PairedDifference, Variant, VariantDetail } from '@/lib/model-lab/contract'
import type { SharedAxis } from '@/lib/model-lab/compare'
import type { RunIndexItem } from '@/lib/model-lab/run-index'
import { boardElement } from '@/lib/model-lab/board-elements'
import { MISSING_REASON } from '@/lib/missing-value'
import { reasonText, reasonWord } from '@/lib/model-lab/results'
import { bAhead, pointsText, rangeHoldsZero, signTone, symmetricScale, type PeriodsView } from '@/lib/model-lab/results-view'
import { cn } from '@/lib/utils'
import { GlyphMark, toneClass } from './marks'
import { PickRow, SIDE_COLOR, SideBadge } from './PickRow'
import RunSearchBox from '@/components/model-lab/runs/RunSearchBox'
import StatePrompt from '@/components/ui/StatePrompt'
import { buttonClass } from '@/components/ui/Button'

/*
 * The round-3 Compare parts: the two runs as A and B cards (A in ink, B in the accent), "B
 * ahead of A" with its 90% range, the gap each year, the two returns on one axis, and the rail
 * that picks two runs from one read of the run index. finance-backend serves the difference
 * as A minus B; "B ahead of A" is that served number with its sign turned (`bAhead`).
 */


/** One side: its run's name, model, how many of its test periods were scored (none from an older backend) and its served points ahead. `removed`: the retention took its results. */
export function SideCard({ tag, name, model, job = null, periods, variant, removed = false, benchmark, href }: { tag: 'A' | 'B'; name: string; model: string | null; job?: string | null; periods: PeriodsView | null; variant: Variant | null; removed?: boolean; benchmark: string; href: string }) {
  const p = variant?.excessPoints ?? null
  // The variant's served reason in its own words, or that its run was removed; "Not recorded" only when no variant was read at all.
  const why = variant ? variant.unavailable.excessPoints : removed ? 'results_expired' : null
  const missing = why === null ? { word: MISSING_REASON.notRecorded, detail: undefined } : { word: reasonWord(why), detail: reasonText(why, variant ?? undefined) }
  return (
    <section aria-label={`Run ${tag}`} className="flex min-w-0 flex-1 items-center gap-3 rounded-md border border-[var(--line)] bg-[var(--surface)] px-5 py-3 md:py-4" data-compare-card={tag} {...boardElement(`compare.side-${tag.toLowerCase()}`)}>
      <SideBadge tag={tag} />
      <span className="min-w-0 flex-1">
        <Link href={href} className="block truncate text-body-md text-content-primary underline-offset-2 hover:underline">{name}</Link>
        <span className="block truncate text-caption text-content-secondary">
          {model ?? (removed ? 'Model not shown' : 'Model not recorded')}
          {job ? <span data-side-job-text="">{` · Job ${job}`}</span> : null}
        </span>
        {periods ? <span className="block text-caption text-content-secondary" data-side-periods="">Test periods <PeriodCount view={periods} subject={`${tag}, test periods`} /></span> : null}
      </span>
      <span className="shrink-0 text-right">
        <span className={cn('block font-mono text-xl tabular-nums', toneClass(signTone(p)))}>{p === null ? <MissingValue variant="label" reason={missing.word} detail={missing.detail} subject={`${tag} points ahead`} /> : pointsText(p)}</span>
        <span className="block text-caption text-content-secondary">{`ahead of ${benchmark}`}</span>
      </span>
    </section>
  )
}

/** "B ahead of A": the served total with its sign turned, its 90% range on a line through zero. */
export function BAheadHero({ difference, state, reason }: { difference: PairedDifference | null; state: 'ok' | 'locked' | 'not_evaluated'; reason: string | null }) {
  const est = difference?.totalPoints ?? null
  const turned = est ? bAhead(est.point, est.interval90) : null
  const range = turned?.interval ?? null
  const point = turned?.point ?? null
  const scale = symmetricScale([point, ...(range ?? [])], 5)
  const at = (x: number) => `${50 + (x / scale) * 50}%`
  const crosses = range ? rangeHoldsZero(range) : null
  return (
    <div className="h-full" {...boardElement('compare.b-ahead')} data-b-ahead="">
      <BlockFrame title="B ahead of A" state={state} reason={reason} plan="pro" structure={{ chartHeight: 150 }} level={2} className="h-full">
        {est && point !== null ? (
          <div>
            <p className={cn('font-mono text-[2.75rem] leading-none tabular-nums', toneClass(signTone(point)))} data-b-ahead-points="">{pointsText(point)}</p>
            <p className="mt-2 text-caption text-content-secondary">{`After costs, same ${difference!.sharedDays.toLocaleString('en-US')} days`}</p>
            {range ? (
              <div className="mt-4" role="img" aria-label={`90% range ${pointsText(range[0])} to ${pointsText(range[1])}`}>
                <div className="relative h-6">
                  <span aria-hidden="true" className="absolute top-0 h-6 border-l border-[var(--line-strong)]" style={{ left: at(0) }} />
                  <span aria-hidden="true" className="absolute top-1/2 h-0.5 -translate-y-1/2 bg-[var(--accent)]" style={{ left: at(range[0]), width: `${((range[1] - range[0]) / scale) * 50}%` }} />
                  <span aria-hidden="true" className="absolute top-1/2 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[var(--accent)]" style={{ left: at(point) }} />
                </div>
                <div className="relative mt-1 h-4 font-mono text-[12px] text-content-secondary">
                  <span className="absolute -translate-x-1/2" style={{ left: at(range[0]) }}>{pointsText(range[0]).replace(' pts', '')}</span>
                  <span className="absolute -translate-x-1/2" style={{ left: at(range[1]) }}>{pointsText(range[1]).replace(' pts', '')}</span>
                  <span className="absolute -top-11 -translate-x-1/2" style={{ left: at(0) }}>0</span>
                </div>
              </div>
            ) : null}
            {crosses === null ? null : (
              <p className="mt-3 flex items-center gap-2 text-body-sm text-content-primary" data-could-be-luck={crosses ? 'yes' : 'no'}>
                <GlyphMark glyph={crosses ? 'unclear' : 'holds'} />
                {crosses ? 'Could be luck' : 'Clear of zero'}
                <span className="text-caption text-content-secondary">{crosses ? '90% range crosses zero' : '90% range stays one side'}</span>
              </p>
            )}
          </div>
        ) : null}
      </BlockFrame>
    </div>
  )
}

/** "Gap each year": B minus A per calendar year (the served A − B, turned), bars from a centre line; `counts` is what a year counts (`comparedYears`). */
export function GapEachYear({ years, counts = null }: { years: readonly DifferenceYear[]; counts?: string | null }) {
  const rows = years.map((y) => ({ year: y.year, gap: y.differencePoints === null ? null : -y.differencePoints || 0, why: y.unavailable?.differencePoints }))
  const judged = rows.filter((r) => r.gap !== null)
  const ahead = judged.filter((r) => (r.gap ?? 0) > 0).length
  const scale = symmetricScale(rows.map((r) => r.gap), 2)
  return (
    <section aria-label="Gap each year" className="h-full min-h-[259px] rounded-md border border-[var(--line)] bg-[var(--surface)] px-5 py-5" data-gap-years="" {...boardElement('compare.gap-years')}>
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-card-title text-content-primary">Gap each year</h2>
        <span className="text-caption text-content-secondary" data-gap-count="">{`B ahead in ${ahead} of ${judged.length}`}</span>
      </div>
      <div aria-hidden="true" className="mt-2 grid grid-cols-[3rem_minmax(0,1fr)_5.5rem] text-caption text-content-secondary">
        <span />
        <span className="flex justify-around"><span>A ahead</span><span>B ahead</span></span>
        <span />
      </div>
      <ul className="mt-1 divide-y divide-[var(--line)]">
        {rows.map((r) => (
          <li key={r.year} className="grid min-h-9 grid-cols-[3rem_minmax(0,1fr)_5.5rem] items-center gap-3 py-1 text-body-sm" data-gap-year={r.year}>
            <span className="font-mono text-content-primary">{r.year}</span>
            <span className="relative block h-2.5">
              <span aria-hidden="true" className="absolute inset-y-[-4px] left-1/2 border-l border-[var(--line-strong)]" />
              {r.gap === null ? null : <span aria-hidden="true" className="absolute top-0 h-2.5 rounded-[1px]" style={{ width: `${Math.min(1, Math.abs(r.gap) / scale) * 50}%`, left: r.gap >= 0 ? '50%' : `${50 - Math.min(1, Math.abs(r.gap) / scale) * 50}%`, background: r.gap >= 0 ? 'var(--up)' : 'var(--down)' }} />}
            </span>
            <span className={cn('text-right font-mono text-[13px] tabular-nums', toneClass(signTone(r.gap)))}>{r.gap === null ? <MissingValue variant="label" reason={r.why ? reasonWord(r.why) : 'Not in this run’s record'} detail={r.why ? reasonText(r.why) : undefined} subject={`${r.year} gap`} /> : pointsText(r.gap)}</span>
          </li>
        ))}
      </ul>
      {counts ? <p className="mt-3 text-caption text-content-secondary" data-compared-years="">{counts}</p> : null}
    </section>
  )
}

/** Both runs after costs on one axis (A ink, B accent) with A's benchmark dotted; the axis is `sharedAxis`'s, and says when it is the day of the signal. */
export function CompareReturn({ a, b, axis, benchmark }: { a: VariantDetail | null; b: VariantDetail | null; axis: SharedAxis; benchmark: string }) {
  if (!a?.series?.netEquity || !b?.series?.netEquity) return null
  const items: ChartItem[] = [
    { name: 'A', series: a.series.netEquity, color: SIDE_COLOR.A, tag: 'A' },
    { name: 'B', series: b.series.netEquity, color: SIDE_COLOR.B, tag: 'B' },
    // On the days of the signals the two runs' returns end on other days, and so does each one's benchmark.
    ...(a.series.benchmarkEquity ? [{ name: axis.note ? `${benchmark} (run A)` : benchmark, series: a.series.benchmarkEquity, color: 'var(--network-node)', dash: '2 3' }] : []),
  ]
  return (
    <section aria-label="Return over time" className="rounded-md border border-[var(--line)] bg-[var(--surface)] px-6 py-5" data-overlay="" {...boardElement('compare.return-chart')}>
      <h2 className="text-card-title text-content-primary">Return over time</h2>
      {axis.note ? <p className="mt-1 text-caption text-content-secondary" data-axis-note="">{axis.note}</p> : null}
      <div className="mt-2.5"><EquityChart dates={axis.dates} items={items} label={`A and B after costs, and ${benchmark}, same days`} height={250} /></div>
    </section>
  )
}

/**
 * The picker's search and pages (round-3 Compare "Search runs"): the same box and rules as Runs
 * (`run-search.ts`), sent with this thesis and job, paged by the index's cursor.
 */
export type PickerSearch = Readonly<{
  /** The compare address the form submits to, with its own keys (`runs`, `tab`) as hidden fields. */
  action: string
  hidden: Readonly<Record<string, string>>
  value: string | null
  /** True when a search narrows the list (a filtered zero is "No runs match", not "no runs"). */
  filtered: boolean
  clearHref: string
  previousHref: string | null
  nextHref: string | null
}>

/** "Pick two runs": this thesis's runs of the job, from one read of the run index; A and B links on each. */
export function PickTwo({ items, itemsMissing = 'Not shown', jobName, aId, bId, hrefA, hrefB, search = null, children }: {
  items: readonly RunIndexItem[] | null
  /** Why `items` is null, in the reader's word: "Not loaded" when the run index read failed; "Not shown" with no job to list by. */
  itemsMissing?: string
  jobName: string | null
  aId: string
  bId: string | null
  hrefA: (testId: string) => string
  hrefB: (testId: string) => string
  search?: PickerSearch | null
  children?: React.ReactNode
}) {
  return (
    <aside aria-label="Pick two runs" className="min-w-0 rounded-md border border-[var(--line)] bg-[var(--surface)] px-5 py-5" data-run-picker="" {...boardElement('compare.pick-two')}>
      <h2 className="text-card-title text-content-primary">Pick two runs</h2>
      <p className="mt-1 text-caption text-content-secondary">{`Same thesis, same job${jobName ? ` · ${jobName}` : ''}`}</p>
      {search ? (
        <div className="mt-3" data-picker-search="">
          <RunSearchBox action={search.action} value={search.value} label="Search runs" placeholder="Search runs">
            {Object.entries(search.hidden).map(([name, value]) => <input key={name} type="hidden" name={name} value={value} />)}
          </RunSearchBox>
        </div>
      ) : null}
      {items === null ? (
        <p className="mt-4 text-body-sm text-content-secondary"><MissingValue variant="label" reason={itemsMissing} subject="Runs" /></p>
      ) : items.length === 0 && search?.filtered ? (
        <div className="mt-4">
          <StatePrompt id="lab.runs.filtered" actions={(c) => <Link href={search.clearHref} className={buttonClass({ size: 'sm' })}>{c.primary}</Link>} />
        </div>
      ) : items.length === 0 ? (
        <p className="mt-4 text-body-sm text-content-secondary">No other finished runs of this job.</p>
      ) : (
        <ul className="mt-3 divide-y divide-[var(--line)]" aria-label="Runs">
          {items.map((item) => <PickRow key={item.testId} item={item} aId={aId} bId={bId} hrefA={hrefA(item.testId)} hrefB={hrefB(item.testId)} />)}
        </ul>
      )}
      {search && (search.previousHref || search.nextHref) ? (
        <nav aria-label="Run pages" className="mt-3 flex items-center justify-end gap-2" data-picker-pages="">
          {search.previousHref ? <Link href={search.previousHref} rel="prev" className={buttonClass({ variant: 'secondary', size: 'sm' })}>Previous</Link> : null}
          {search.nextHref ? <Link href={search.nextHref} rel="next" className={buttonClass({ variant: 'secondary', size: 'sm' })}>Next</Link> : null}
        </nav>
      ) : null}
      {children}
    </aside>
  )
}
