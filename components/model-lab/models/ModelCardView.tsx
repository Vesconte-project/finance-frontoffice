import Link from 'next/link'
import { CheckMark, pct } from '@/components/model-lab/ui'
import MissingValue from '@/components/ui/MissingValue'
import { StateMark } from '@/components/model-lab/run/Checks'
import { PeriodCount } from '@/components/model-lab/run/TestPeriods'
import { formatFullDay, formatFullMoment } from '@/lib/format-date'
import type { GuardCheck } from '@/lib/model-lab/contract'
import { holdOutDays } from '@/lib/model-lab/counted-days'
import { GUARD_STATE_WORD, GUARD_WORDS, guardNumbers, guardWhy, notApplicableLine } from '@/lib/model-lab/guards'
import { CHECK_WORDS } from '@/lib/model-lab/check-policy'
import { labHref } from '@/lib/model-lab/ia'
import { formatParam } from '@/lib/model-lab/params'
import { periodsView } from '@/lib/model-lab/results-view'
import {
  HOLDOUT_STATUS_WORD,
  type CardLine,
  type ModelCard,
  type ModelHoldOut,
  type OutOfSample,
  type SealedClaim,
} from '@/lib/model-lab/models'
import { reasonWord } from '@/lib/model-lab/results'

/*
 * The model card (B5.1), in the card's own order. Every line shows its value with its
 * source, or the dashed missing mark with its closed reason (FV-19). No score, and no
 * total across check families (plan Phase 5, exit criteria).
 */

const n = (x: number) => x.toLocaleString('en-US')

/** A null line: the dashed mark with its reason, the source in the tip. */
export function NullLine({ line, subject }: { line: Extract<CardLine<unknown>, { value: null }>; subject: string }) {
  return <MissingValue variant="label" reason={reasonWord(line.reason)} subject={subject} detail={line.source} />
}

function Block({ title, source, children, id }: { title: string; source?: string; children: React.ReactNode; id?: string }) {
  return (
    <section id={id} aria-labelledby={id ? `${id}-title` : undefined} className="min-w-0 scroll-mt-24 rounded-md border border-[var(--line)] bg-[var(--surface)]">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-b border-[var(--line)] px-4 py-3">
        <h2 id={id ? `${id}-title` : undefined} className="text-card-title text-content-primary">{title}</h2>
        {source ? <p className="max-w-full truncate font-mono text-xs text-content-muted" title={source}>{source}</p> : null}
      </div>
      <div className="px-4 py-3.5">{children}</div>
    </section>
  )
}

function Facts({ items }: { items: readonly (readonly [string, React.ReactNode])[] }) {
  return (
    <dl className="grid grid-cols-[repeat(auto-fill,minmax(9.5rem,1fr))] gap-x-6 gap-y-3 text-caption">
      {items.map(([label, value]) => (
        <div key={label} className="min-w-0 space-y-1">
          <dt className="text-content-muted">{label}</dt>
          <dd className="min-w-0 break-words font-mono text-[12px] tabular-nums text-content-primary">{value}</dd>
        </div>
      ))}
    </dl>
  )
}

/** A recorded value as plain text; objects and lists are flattened, never invented. */
function plain(value: unknown): string {
  if (value === null || value === undefined) return ''
  if (Array.isArray(value)) return value.map(plain).join(', ')
  if (typeof value === 'object') return Object.entries(value as Record<string, unknown>).map(([k, v]) => `${k} ${plain(v)}`).join(' · ')
  return String(value)
}

function recordFacts(value: Readonly<Record<string, unknown>>, missing: string): (readonly [string, React.ReactNode])[] {
  return Object.entries(value).map(([key, item]) => [key, item === null ? <MissingValue reason={missing} subject={key} /> : plain(item)] as const)
}

/** The variant's settings, each value as the setting says it ("504 calendar days, about 17 months"); one this site does not list stays as recorded. */
const inWords = (settings: Readonly<Record<string, unknown>>) =>
  Object.fromEntries(Object.entries(settings).map(([id, v]) => [id, typeof v === 'string' || typeof v === 'number' ? formatParam(id, v) : v]))

const day = (value: string | null, subject: string) => (value ? formatFullDay(value) ?? value : <MissingValue reason="Not recorded" subject={subject} />)
const fraction = (value: number | null, subject: string) => (value === null ? <MissingValue reason="Not reported" subject={subject} /> : pct(value))

/** Gross, costs and net after costs on one track: costs are the distance between the two. */
function CostTrack({ o }: { o: OutOfSample }) {
  if (o.grossTotal === null || o.netTotal === null) return null
  const values = [o.grossTotal, o.netTotal, o.benchmarkTotal ?? 0, 0]
  const lo = Math.min(...values)
  const hi = Math.max(...values)
  const span = hi - lo || 1
  const x = (v: number) => `${((v - lo) / span) * 100}%`
  const left = Math.min(o.grossTotal, o.netTotal)
  const width = Math.abs(o.grossTotal - o.netTotal)
  return (
    <figure className="space-y-2" aria-label={`Gross ${pct(o.grossTotal)}, after costs ${pct(o.netTotal)}`} data-cost-track="">
      <div className="relative h-6" aria-hidden="true">
        <div className="absolute inset-x-0 top-1/2 h-px bg-[var(--line)]" />
        <div className="absolute top-1/2 h-px w-px -translate-y-1/2" style={{ left: x(0) }}><span className="absolute -top-2 h-4 w-px bg-content-muted" /></div>
        <div className="absolute top-1/2 h-1.5 -translate-y-1/2 rounded-sm bg-content-muted/40" style={{ left: x(left), width: `${(width / span) * 100}%` }} />
        <span className="absolute top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-content-secondary bg-[var(--surface)]" style={{ left: x(o.grossTotal) }} />
        <span className="absolute top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-content-primary" style={{ left: x(o.netTotal) }} />
        {o.benchmarkTotal !== null ? <span className="absolute top-1/2 h-4 w-0.5 -translate-x-1/2 -translate-y-1/2 bg-[var(--accent)]" style={{ left: x(o.benchmarkTotal) }} /> : null}
      </div>
      <figcaption className="flex flex-wrap gap-x-4 gap-y-1 text-caption text-content-muted">
        <span className="inline-flex items-center gap-1.5"><span aria-hidden="true" className="h-2.5 w-2.5 rounded-full border-2 border-content-secondary" />Gross</span>
        <span className="inline-flex items-center gap-1.5"><span aria-hidden="true" className="h-2.5 w-2.5 rounded-full bg-content-primary" />After costs</span>
        <span className="inline-flex items-center gap-1.5"><span aria-hidden="true" className="h-1.5 w-3 rounded-sm bg-content-muted/40" />Costs</span>
        {o.benchmarkTotal !== null ? <span className="inline-flex items-center gap-1.5"><span aria-hidden="true" className="h-3 w-0.5 bg-[var(--accent)]" />Benchmark</span> : null}
      </figcaption>
    </figure>
  )
}

function GuardRow({ g }: { g: GuardCheck }) {
  const why = guardWhy(g)
  return (
    <li className="grid grid-cols-[auto_minmax(0,1fr)] items-start gap-x-3 gap-y-0.5 py-1.5 sm:grid-cols-[auto_minmax(0,1fr)_auto]">
      {g.state === 'not_evaluated' ? <MissingValue reason={GUARD_STATE_WORD.not_evaluated} subject={GUARD_WORDS[g.id].question} detail={g.reason} /> : g.state === 'not_applicable' ? <StateMark state="not_applicable" /> : <CheckMark state={g.state === 'holds' ? 'holds' : 'fails'} size="sm" />}
      <span className="text-[14px] text-content-primary">{GUARD_WORDS[g.id].question}</span>
      <span className="col-start-2 font-mono text-[12px] tabular-nums text-content-muted sm:col-start-auto" data-guard-state={g.state}>{g.state === 'not_applicable' ? notApplicableLine(g) : guardNumbers(g)}</span>
      {why ? <span className="col-start-2 text-caption text-content-secondary sm:col-end-[-1]" data-check-why={g.evidence}>{why}</span> : null}
    </li>
  )
}

const claimQuestion = (id: SealedClaim['id']) => (id in CHECK_WORDS ? CHECK_WORDS[id as keyof typeof CHECK_WORDS].question : id.replaceAll('_', ' '))

/** One claim on the sealed numbers: its state, its one point and the plain threshold. No range. */
export function ClaimRow({ c }: { c: SealedClaim }) {
  const q = claimQuestion(c.id)
  return (
    <li className="grid grid-cols-[auto_minmax(0,1fr)] items-start gap-x-3 gap-y-0.5 py-1.5 sm:grid-cols-[auto_minmax(0,1fr)_auto]" data-claim={c.id} data-claim-state={c.state}>
      {c.state === 'not_evaluated' ? <MissingValue reason={c.reason ? reasonWord(c.reason) : 'Not evaluated'} subject={q} /> : <CheckMark state={c.state === 'holds' ? 'holds' : 'fails'} size="sm" />}
      <span className="text-[14px] text-content-primary">{q}</span>
      <span className="col-start-2 font-mono text-[12px] tabular-nums text-content-muted sm:col-start-auto">
        {c.value !== null ? n(Math.round(c.value * 100) / 100) : '·'} {c.threshold !== null ? `vs > ${n(c.threshold)}` : null}
      </span>
    </li>
  )
}

/** Who opened the hold-out, when, and what they had looked at before (the access log). */
export function HoldOutLog({ h }: { h: ModelHoldOut }) {
  const o = h.opened
  const periods = periodsView(h.results)
  const days = h.results ? holdOutDays(h.results) : null
  return (
    <Facts
      items={[
        ['Status', HOLDOUT_STATUS_WORD[h.status]],
        ['Dates', `${formatFullDay(h.from) ?? h.from} – ${formatFullDay(h.to) ?? h.to}`],
        ['Opened', o?.openedAt ? formatFullMoment(o.openedAt) ?? o.openedAt : <MissingValue reason={h.status === 'sealed' ? HOLDOUT_STATUS_WORD.sealed : 'Not recorded'} subject="Opened" />],
        ['Settings seen first', o?.configurationsSeen != null ? n(o.configurationsSeen) : <MissingValue reason={h.status === 'sealed' ? HOLDOUT_STATUS_WORD.sealed : 'Not recorded'} subject="Settings seen first" />],
        ['Seen before', o?.seenBefore != null ? (o.seenBefore ? 'Yes' : 'No') : <MissingValue reason={h.status === 'sealed' ? HOLDOUT_STATUS_WORD.sealed : 'Not recorded'} subject="Seen before" />],
        ['Days counted', days ? (
          <span key="days" className="block space-y-1" data-holdout-days="">
            <span className="block">{days.counted ?? <MissingValue reason="Not recorded" subject="Days counted" />}</span>
            {days.why ? <span className="block font-sans text-caption text-content-secondary" data-holdout-days-why="">{days.why}</span> : null}
          </span>
        ) : <MissingValue reason={h.status === 'opened' ? 'Not reported' : HOLDOUT_STATUS_WORD.sealed} subject="Days counted" />],
        ...(periods ? [['Hold-out periods', <PeriodCount key="periods" view={periods} subject="Hold-out periods" />] as const] : []),
      ]}
    />
  )
}

export function GuardList({ guards }: { guards: readonly GuardCheck[] }) {
  return <ul className="divide-y divide-[var(--line)]" data-card-guards="">{guards.map((g) => <GuardRow key={g.id} g={g} />)}</ul>
}

/**
 * Every line of the card. `runHref` opens the run's variant, where the intervals, weak
 * periods and drivers are served (`served_by_run_route`).
 */
export default function ModelCardView({ card }: { card: ModelCard }) {
  const l = card.lines
  const runHref = labHref.variant(card.testId, card.variantId)
  const runRoute = (subject: string, line: Extract<CardLine<unknown>, { value: null }>) => (
    <span className="inline-flex flex-wrap items-center gap-2">
      <NullLine line={line} subject={subject} />
    </span>
  )
  return (
    <div className="grid gap-4 lg:grid-cols-2" data-model-card="">
      <Block title="What it predicts" source={l.predicts.source} id="predicts">
        {l.predicts.value ? (
          <div className="space-y-3">
            <p className="text-[15px] leading-snug text-content-primary">{l.predicts.value.statement}</p>
            <Facts items={[
              ['Stocks', l.predicts.value.assets.length ? l.predicts.value.assets.join(' · ') : <MissingValue reason="Not recorded" subject="Stocks" />],
              ['Label', l.predicts.value.label ?? <MissingValue reason="Not recorded" subject="Label" />],
            ]} />
          </div>
        ) : <NullLine line={l.predicts} subject="What it predicts" />}
      </Block>

      <Block title="Settings" source={l.settings.source} id="settings">
        {l.settings.value ? <Facts items={recordFacts(inWords(l.settings.value), 'Not recorded')} /> : <NullLine line={l.settings} subject="Settings" />}
        <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-caption text-content-muted">
          <span>Intended use</span>
          {l.intendedUse.value === null ? <NullLine line={l.intendedUse} subject="Intended use" /> : null}
        </div>
      </Block>

      <Block title="Out of sample" source={l.outOfSample.source} id="out-of-sample">
        {l.outOfSample.value ? (
          <div className="space-y-4">
            <CostTrack o={l.outOfSample.value} />
            <Facts items={[
              ['After costs', fraction(l.outOfSample.value.netTotal, 'After costs')],
              ['Gross', fraction(l.outOfSample.value.grossTotal, 'Gross')],
              ['Costs', fraction(l.outOfSample.value.costTotal, 'Costs')],
              ['Benchmark', fraction(l.outOfSample.value.benchmarkTotal, 'Benchmark')],
              ['Worst fall', fraction(l.outOfSample.value.maxDrawdown, 'Worst fall')],
              ['Mean exposure', fraction(l.outOfSample.value.meanExposure, 'Mean exposure')],
              ['Turnover', l.outOfSample.value.turnoverTotal === null ? <MissingValue reason="Not reported" subject="Turnover" /> : `${n(l.outOfSample.value.turnoverTotal)}×`],
            ]} />
          </div>
        ) : <NullLine line={l.outOfSample} subject="Out of sample" />}
      </Block>

      <Block title="Period and data" source={l.period.source} id="period">
        <Facts items={[
          ['From', l.period.value ? day(l.period.value.effectiveStart, 'From') : <NullLine line={l.period} subject="From" />],
          ['To', l.period.value ? day(l.period.value.effectiveEnd, 'To') : <NullLine line={l.period} subject="To" />],
          ['Trading days', l.period.value?.tradingDays != null ? n(l.period.value.tradingDays) : <MissingValue reason="Not recorded" subject="Trading days" />],
          ['Stocks', l.period.value?.entities != null ? n(l.period.value.entities) : <MissingValue reason="Not recorded" subject="Stocks" />],
          ['Data cutoff', l.snapshot.value ? day(l.snapshot.value.datasetCutoff, 'Data cutoff') : <NullLine line={l.snapshot} subject="Data cutoff" />],
          ['Data fingerprint', l.snapshot.value?.datasetSha256 ? <span title={l.snapshot.value.datasetSha256}>{l.snapshot.value.datasetSha256.slice(0, 12)}</span> : <MissingValue reason="Not recorded" subject="Data fingerprint" />],
        ]} />
      </Block>

      <Block title="How sure" id="how-sure">
        <div className="space-y-3">
          <Facts items={[
            ['Ranges', l.intervals.value === null ? runRoute('Ranges', l.intervals) : null],
            ['Weak periods', l.weakPeriods.value === null ? runRoute('Weak periods', l.weakPeriods) : null],
            ['Drivers', l.drivers.value === null ? runRoute('Drivers', l.drivers) : null],
          ]} />
          <Link href={runHref} className="inline-flex min-h-6 items-center text-caption text-[var(--color-accent)] underline underline-offset-2" data-card-run="">Open the run</Link>
        </div>
      </Block>

      <Block title="Trials" source={l.trials.source} id="trials">
        {l.trials.value ? (
          <Facts items={[
            ['Trial in thesis', l.trials.value.trialIndexInThesis !== null ? `#${n(l.trials.value.trialIndexInThesis)}` : <MissingValue reason="Not recorded" subject="Trial in thesis" />],
            ['Variants in its run', l.trials.value.setSize !== null ? n(l.trials.value.setSize) : <MissingValue reason="Not recorded" subject="Variants in its run" />],
            ['Thesis runs', l.trials.value.thesis ? `${n(l.trials.value.thesis.completed)} done · ${n(l.trials.value.thesis.failed)} failed` : <MissingValue reason="Not recorded" subject="Thesis runs" />],
            ['Family runs', l.trials.value.family ? `${n(l.trials.value.family.completed)} done · ${n(l.trials.value.family.failed)} failed` : <MissingValue reason="Not recorded" subject="Family runs" />],
          ]} />
        ) : <NullLine line={l.trials} subject="Trials" />}
      </Block>

      <Block title="Guards at the keep" source={l.guards.source} id="guards">
        {l.guards.value ? <GuardList guards={l.guards.value.guards} /> : <NullLine line={l.guards} subject="Guards" />}
      </Block>

      <Block title="Hold-out" source={l.holdOut.source} id="hold-out">
        {l.holdOut.value ? (
          <div className="space-y-3">
            <HoldOutLog h={l.holdOut.value} />
            {l.holdOut.value.claims ? <ul className="divide-y divide-[var(--line)] border-t border-[var(--line)] pt-1" data-card-claims="">{l.holdOut.value.claims.map((c) => <ClaimRow key={c.id} c={c} />)}</ul> : null}
          </div>
        ) : <NullLine line={l.holdOut} subject="Hold-out" />}
      </Block>

      <Block title="Report and provenance" source={l.report.source} id="report">
        <div className="space-y-3">
          <Facts items={[
            ['Report', l.report.value ? <span className="break-all" title={l.report.value.id}>{l.report.value.sha256.slice(0, 16)}</span> : <NullLine line={l.report} subject="Report" />],
            ['Thesis version', l.lineage.value ? `v${l.lineage.value.thesisVersion} of ${l.lineage.value.currentVersion}` : <NullLine line={l.lineage} subject="Thesis version" />],
            ['Registry', l.registry.value === null ? <NullLine line={l.registry} subject="Registry" /> : null],
          ]} />
          {l.provenance.value ? <Facts items={recordFacts(l.provenance.value, 'Not recorded')} /> : <NullLine line={l.provenance} subject="Provenance" />}
        </div>
      </Block>

      <Block title="Over time" id="over-time">
        <Facts items={[
          ['Triggers', l.triggers.value === null ? <NullLine line={l.triggers} subject="Triggers" /> : null],
          ['Panels', l.panels.value === null ? <NullLine line={l.panels} subject="Panels" /> : null],
        ]} />
      </Block>
    </div>
  )
}
