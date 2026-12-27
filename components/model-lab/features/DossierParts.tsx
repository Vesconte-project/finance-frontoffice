import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import AvailTag from '@/components/model-lab/frame/AvailTag'
import BlockFrame from '@/components/model-lab/frame/BlockFrame'
import LabTabs from '@/components/model-lab/frame/LabTabs'
import Problem from '@/components/model-lab/Problem'
import { ColumnName } from '@/components/model-lab/ui'
import BeingBuilt, { BeingBuiltCell } from '@/components/ui/BeingBuilt'
import { buttonClass } from '@/components/ui/Button'
import MissingValue from '@/components/ui/MissingValue'
import StatePrompt from '@/components/ui/StatePrompt'
import { boardElement } from '@/lib/model-lab/board-elements'
import { lagText, modelsText, timingWord, type FeatureRow } from '@/lib/model-lab/feature-lab'
import { modelCount, modelName, ordinal, reasonWord, usedBy, type FeatureUseRead, type UsingModel } from '@/lib/model-lab/feature-use'
import { VERDICT_WORDS, horizonWords, type FeatureStat, type FeatureBoard, type Verdict } from '@/lib/model-lab/feature-board'
import { formatDay } from '@/lib/format-date'
import type { FamilyHue } from '@/lib/model-lab/frame'
import { labHref } from '@/lib/model-lab/ia'
import { MISSING_REASON } from '@/lib/missing-value'
import { cn } from '@/lib/utils'
import { PhoneLine } from '@/components/model-lab/PhoneFold'
import { LinkOverTime, Staircase, signed } from './FeatureCharts'
import { hueOf } from './FeatureLabParts'

/*
 * The round-3 FeaturesDossier board's body: five headline facts, the Signal block with its
 * staircase and link over time, "Used by" (BE-40) and the sections that wait on a decision.
 */

/* The dossier's verdict mark: version 1, until the dossier moves onto the evidence (F3, ENG-587). */
const VERDICT_MARK: Readonly<Record<Verdict, string>> = { candidate: '●', watch: '◐', weak: '○', not_admissible: '✕' }
function VerdictMark({ verdict }: { verdict: Verdict }) {
  return (
    <span className="inline-flex items-center gap-2 text-sm text-content-primary">
      <span aria-hidden="true" className="w-3 text-center">{VERDICT_MARK[verdict]}</span>
      {VERDICT_WORDS[verdict]}
    </span>
  )
}

/* ---------- the five facts ---------- */

function Fact({ label, value, sub, element, wide = false }: { label: string; value: React.ReactNode; sub: React.ReactNode; element?: string; wide?: boolean }) {
  return (
    <div className={cn('flex min-w-0 flex-col gap-1 bg-[var(--surface)] px-4 py-3.5 sm:px-5', wide && 'col-span-2 lg:col-span-1')} {...(element ? boardElement(element) : {})}>
      <span className="text-xs text-content-muted">{label}</span>
      <span className="font-mono text-xl tabular-nums text-content-primary">{value}</span>
      <span className="font-mono text-xs text-content-secondary">{sub}</span>
    </div>
  )
}

export function FactStrip({ feature, stat, stats, rank, use }: { feature: FeatureRow; stat: FeatureStat | null; stats: FeatureBoard | null; rank: number | null; use: FeatureUseRead }) {
  const id = feature.id
  const when = timingWord(feature.entry?.asofTiming ?? null)
  const lag = feature.entry?.minimumLagDays
  const timing = when ? `${when}${lag !== null && lag !== undefined ? ` · lag ${lag} day${lag === 1 ? '' : 's'}` : ''}` : null
  const lines = use.kind === 'served' ? usedBy(use.use, id) : []
  const unread = use.kind === 'served' ? use.use.counts?.unread ?? 0 : 0
  return (
    <section aria-label="Headline facts" className="grid grid-cols-2 gap-px overflow-hidden rounded-md border border-[var(--line)] bg-[var(--line)] lg:grid-cols-5" {...boardElement('dossier.facts')}>
      <Fact
        label="Link to target (IC)"
        value={stat ? signed(stat.link) : <BeingBuiltCell subject="Link to target" height={26} />}
        sub={stat && stats && rank ? `${ordinal(rank)} of ${stats.scored} scored · t ${stat.t}` : null}
      />
      <Fact
        label="Verdict"
        value={stat ? VERDICT_WORDS[stat.verdict] : <BeingBuiltCell subject="Verdict" height={26} />}
        sub={stat ? (stat.verdict === 'candidate' ? 'Passes every return bar' : 'Misses a return bar') : null}
      />
      <Fact
        label="Admissible"
        value={stat ? `${stat.admissible.passed} of ${stat.admissible.of}` : <BeingBuiltCell subject="Admissible checks" height={26} />}
        sub={timing ?? <BeingBuiltCell subject="Timing" height={18} />}
      />
      <Fact
        label="Look-alikes"
        value={stat ? (stat.lookAlike.kind === 'leads' ? `Leads ${stat.lookAlike.size}` : <>With <ColumnName id={stat.lookAlike.leader} /></>) : <BeingBuiltCell subject="Look-alikes" height={26} />}
        sub={stat && stats ? `Group ${String(stat.lookAlike.group).padStart(2, '0')} of ${stats.lookAlike.groups} · cut ${stats.lookAlike.cut.toFixed(2)}` : null}
      />
      <Fact
        label="Kept models using it"
        wide
        value={
          // A lower bound stays one, zero included: "≥0" when some kept models were not read.
          use.kind === 'served' ? modelsText(modelCount(use.use, id))
            : use.kind === 'locked' ? <AvailTag tag="Locked · plan" reason={use.reason} />
              : use.kind === 'failed' ? <MissingValue reason={MISSING_REASON.notLoaded} subject="Kept models using it" variant="label" />
                : <BeingBuiltCell subject="Kept models using it" height={26} />
        }
        sub={[lines.length > 0 ? `Ranks ${lines.map((l) => ordinal(l.user.rank)).join(', ')}` : null, unread > 0 ? `${unread} not read` : null].filter(Boolean).join(' · ') || null}
      />
    </section>
  )
}

/* ---------- the Signal block ---------- */

export type DossierTab = 'signal' | 'admissibility' | 'decay' | 'substitutes'
export const DOSSIER_TABS: readonly { key: DossierTab; label: string }[] = [
  { key: 'signal', label: 'Signal' },
  { key: 'admissibility', label: 'Admissibility' },
  { key: 'decay', label: 'Decay' },
  { key: 'substitutes', label: 'Substitutes' },
]

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col gap-0.5">
      <dt className="text-xs text-content-muted">{label}</dt>
      <dd className="font-mono text-lg tabular-nums text-content-primary">{value}</dd>
    </div>
  )
}

export function SignalBlock({ feature, tab, stat, stats, held, href }: { feature: FeatureRow; tab: DossierTab; stat: FeatureStat | null; stats: FeatureBoard | null; held: ReadonlySet<FamilyHue>; href: (tab: DossierTab) => string }) {
  const color = hueOf(feature.family, held)
  const entry = feature.entry
  return (
    <section aria-label="Signal" className="min-h-[30.5rem] rounded-md border border-[var(--line)] bg-[var(--surface)] px-4 pb-5 pt-3 sm:px-6" {...boardElement('dossier.signal')}>
      <LabTabs label="Signal sections" activeKey={tab} items={DOSSIER_TABS.map((t) => ({ key: t.key, label: t.label, href: href(t.key) }))} />
      <div className="pt-5">
        {tab === 'signal' ? (
          stat && stats ? (
            <div className="space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <dl className="flex flex-wrap gap-x-10 gap-y-3">
                  <Stat label="Link to target" value={signed(stat.link)} />
                  <Stat label="t" value={String(stat.t)} />
                  <Stat label="Adjusted p" value={stat.adjustedP.toFixed(2)} />
                  <Stat label="Sign held" value={`${stat.signHeld.held} of ${stat.signHeld.of} windows`} />
                </dl>
                <VerdictMark verdict={stat.verdict} />
              </div>
              <div className="grid gap-8 lg:grid-cols-[minmax(0,590fr)_minmax(0,644fr)]">
                <figure className="min-w-0 space-y-2">
                  <figcaption className="flex flex-wrap items-baseline justify-between gap-2">
                    <span className="text-sm font-medium text-content-primary">Staircase</span>
                    <span className="text-xs text-content-muted">Beat {stats.lens.benchmark} over {horizonWords(stats.lens.horizon)}, by tenth</span>
                  </figcaption>
                  <Staircase steps={stat.staircase} base={stat.baseRate} color={color} feature={feature.id} benchmark={stats.lens.benchmark} horizon={horizonWords(stats.lens.horizon)} />
                  <p className="font-mono text-xs text-content-secondary">Steps up {stat.staircase.filter((v, i) => i > 0 && v > stat.staircase[i - 1]).length} of {stat.staircase.length - 1} · each tenth ≈ {stat.perTenth.toLocaleString('en-US')} stock-days</p>
                </figure>
                <PhoneLine label="Link over time" summary={`Positive in ${stat.signHeld.held} of ${stat.signHeld.of}`} data="link-over-time">
                <figure className="min-w-0 space-y-2">
                  <figcaption className="flex flex-wrap items-baseline justify-between gap-2">
                    <span className="text-sm font-medium text-content-primary">Link over time</span>
                    <span className="font-mono text-xs text-content-muted">{stats.windowDays}-day windows · positive in {stat.signHeld.held} of {stat.signHeld.of}</span>
                  </figcaption>
                  <LinkOverTime windows={stat.overTime} windowDays={stats.windowDays} halves={stat.halves} color={color} feature={feature.id} />
                </figure>
                </PhoneLine>
              </div>
            </div>
          ) : (
            <BeingBuilt size="chart" height={400} label="Staircase and link over time">
              How often each tenth of this feature beat the benchmark, and how its link held over time.
            </BeingBuilt>
          )
        ) : tab === 'admissibility' ? (
          <div className="grid gap-6 lg:grid-cols-2">
            <dl className="grid grid-cols-2 gap-x-6 gap-y-4 self-start">
              <div className="space-y-1"><dt className="text-xs text-content-muted">Known</dt><dd className="text-sm text-content-primary">{timingWord(entry?.asofTiming ?? null) ?? <BeingBuiltCell subject="Known" height={22} />}</dd></div>
              <div className="space-y-1"><dt className="text-xs text-content-muted">Waits</dt><dd className="font-mono text-sm text-content-primary">{lagText(entry) ?? <BeingBuiltCell subject="Waits" height={22} />}</dd></div>
              <div className="col-span-2 space-y-1"><dt className="text-xs text-content-muted">Stored in</dt><dd className="break-all font-mono text-sm text-content-secondary">{entry?.table ?? <BeingBuiltCell subject="Stored in" height={22} />}</dd></div>
            </dl>
            {stat ? (
              <p className="text-sm text-content-primary">{stat.admissible.passed} of {stat.admissible.of} checks passed: known before use, lag kept, no gaps filled forward, stable scale, no look-ahead.</p>
            ) : (
              <BeingBuilt size="block" height={160} label="Checks" headingLevel="h4">Five checks that this feature was known before each day it is used.</BeingBuilt>
            )}
          </div>
        ) : tab === 'decay' ? (
          <BeingBuilt size="chart" height={400} label="Decay">How the link fades as the return window grows, from one day to three months.</BeingBuilt>
        ) : (
          <BeingBuilt size="chart" height={400} label="Substitutes">The features that move with this one, and how much each could stand in for it.</BeingBuilt>
        )}
      </div>
    </section>
  )
}

/* ---------- Used by ---------- */

/** "kept 21 Nov 2026", or "kept, date not recorded" when the date is missing: never a dangling "kept". */
function keptOn(keptAt: string | null | undefined): string {
  const day = formatDay(keptAt ?? null)
  return day ? `kept ${day}` : 'kept, date not recorded'
}

/** Each reason the unread models give, with how many give it, in first-seen order. */
function unreadReasons(models: readonly UsingModel[]): readonly { reason: string | undefined; count: number }[] {
  const out = new Map<string | undefined, number>()
  for (const m of models) if (m.importance === null) out.set(m.unavailable.importance, (out.get(m.unavailable.importance) ?? 0) + 1)
  return [...out].map(([reason, count]) => ({ reason, count }))
}

export function UsedByBlock({ feature, use }: { feature: string; use: FeatureUseRead }) {
  if (use.kind === 'not-served') {
    return (
      <BeingBuilt size="block" height={304} label="Used by" headingLevel="h2" element="dossier.used-by">
        Which of your kept models lean on this feature, and how much.
      </BeingBuilt>
    )
  }
  if (use.kind === 'locked') {
    return (
      <div {...boardElement('dossier.used-by')}>
        <BlockFrame title="Used by" state="locked" reason={use.reason} plan="internal" structure={{ slotHeight: 230 }} className="min-h-[19rem]" />
      </div>
    )
  }
  if (use.kind === 'failed') {
    return (
      <section aria-label="Used by" className="min-h-[19rem] rounded-md border border-[var(--line)] bg-[var(--surface)] p-5" {...boardElement('dossier.used-by')}>
        <h2 className="mb-3 text-card-title text-content-primary">Used by</h2>
        <Problem error={use.error} surface="inline" />
      </section>
    )
  }
  const lines = usedBy(use.use, feature)
  const unread = use.use.counts?.unread ?? 0
  return (
    <section aria-label="Used by" className="min-h-[19rem] rounded-md border border-[var(--line)] bg-[var(--surface)] p-5" {...boardElement('dossier.used-by')}>
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-card-title text-content-primary">Used by</h2>
        <span className="text-xs text-content-muted">Share of what each kept model leaned on</span>
      </div>
      {lines.length === 0 && unread === 0 ? (
        <StatePrompt id="lab.features.used-by.empty" actions={(c) => <Link href={labHref.models()} className={buttonClass({ size: 'sm', variant: 'secondary' })}>{c.primary}</Link>} />
      ) : (
        <ul className="divide-y divide-[var(--line-soft)]">
          {lines.map(({ user, model }) => (
            <li key={model.id} className="relative grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 py-2.5 hover:bg-[var(--surface-soft)] sm:grid-cols-[minmax(0,1fr)_9rem_6.5rem_1rem]" data-used-by={model.id}>
              <span className="flex min-w-0 items-start gap-2.5">
                <span aria-hidden="true" className="mt-1.5 inline-block h-2.5 w-2.5 shrink-0 rounded-full border-2" style={{ borderColor: 'var(--text-small)' }} />
                <span className="min-w-0">
                  <Link href={labHref.model(model.id)} className="block truncate text-sm text-content-primary after:absolute after:inset-0 focus-visible:outline-2 focus-visible:outline-[var(--accent)]">{model.statement}</Link>
                  <span className="block truncate font-mono text-xs text-content-secondary">
                    {[modelName(model.model) ?? reasonWord(model.unavailable.model), keptOn(model.kept.keptAt), `rank ${user.rank} of ${user.of}`].join(' · ')}
                  </span>
                </span>
              </span>
              <span className="flex items-center gap-2">
                {user.sharePercent !== null ? (
                  <>
                    <span aria-hidden="true" className="relative h-1 w-16 overflow-hidden rounded-full bg-[var(--line-soft)]">
                      <span className="absolute inset-y-0 left-0 rounded-full" style={{ width: `${Math.min(100, user.sharePercent)}%`, background: 'var(--text)' }} />
                    </span>
                    <span className="w-10 text-right font-mono text-sm tabular-nums text-content-primary">{Math.round(user.sharePercent)}%</span>
                  </>
                ) : <MissingValue reason={reasonWord(model.unavailable.share)} subject={`${model.statement} share`} />}
              </span>
              <span className="hidden sm:block"><AvailTag tag="Available" /></span>
              <ChevronRight aria-hidden="true" className="hidden h-4 w-4 text-content-muted sm:block" />
            </li>
          ))}
          {unread > 0 ? (
            <li className="flex items-center justify-between gap-3 py-2.5 text-sm text-content-secondary">
              <span>{unread} kept {unread === 1 ? 'model' : 'models'} not read</span>
              <span className="flex flex-wrap items-center justify-end gap-x-3 gap-y-1" data-unread-reasons="">
                {unreadReasons(use.use.models ?? []).map(({ reason, count }) => (
                  <span key={reason ?? 'unknown'} className="inline-flex items-center gap-1.5">
                    <MissingValue reason={reasonWord(reason)} subject="Models not read" variant="label" />
                    {count > 1 ? <span className="font-mono text-xs tabular-nums text-content-muted">× {count}</span> : null}
                  </span>
                ))}
              </span>
            </li>
          ) : null}
          <li className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 py-2.5 sm:grid-cols-[minmax(0,1fr)_9rem_6.5rem_1rem]">
            <span className="min-w-0">
              <span className="block text-sm text-content-primary">Panels</span>
              <span className="block font-mono text-xs text-content-secondary">Votes, no share</span>
            </span>
            <span className="sm:col-span-3"><BeingBuiltCell subject="Panels using it" height={22} /></span>
          </li>
        </ul>
      )}
    </section>
  )
}

/* ---------- More sections ---------- */

const MORE_SECTIONS = ['Hit vs miss', 'Regime role', 'Economic impact', 'Crises', 'Context', 'Adds to it'] as const

export function MoreSections() {
  return (
    <PhoneLine label="More sections" summary={`${MORE_SECTIONS.length} sections`} data="more">
    <section aria-label="More sections" className="min-h-[19rem] rounded-md border border-[var(--line)] bg-[var(--surface)] p-5" {...boardElement('dossier.more')}>
      <div className="mb-3 flex items-baseline justify-between gap-2">
        <h2 className="text-card-title text-content-primary">More sections</h2>
        <span className="font-mono text-xs tabular-nums text-content-muted">{MORE_SECTIONS.length} sections</span>
      </div>
      <ul className="divide-y divide-[var(--line-soft)]">
        {MORE_SECTIONS.map((name) => (
          <li key={name} className={cn('flex items-center justify-between gap-3 py-2 text-sm text-content-primary')}>
            {name}
            <AvailTag tag="Needs a decision" reason="What it shows waits on a decision." />
          </li>
        ))}
      </ul>
    </section>
    </PhoneLine>
  )
}
