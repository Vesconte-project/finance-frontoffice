import Link from 'next/link'
import AvailTag from '@/components/model-lab/frame/AvailTag'
import BeingBuilt, { BeingBuiltCell } from '@/components/ui/BeingBuilt'
import { buttonClass } from '@/components/ui/Button'
import { boardElement } from '@/lib/model-lab/board-elements'
import { compareSets, type FeatureGroup } from '@/lib/model-lab/feature-lab'
import type { FeatureStatistics, SetStat } from '@/lib/model-lab/feature-stats'
import { formatFullDay } from '@/lib/format-date'
import type { FamilyHue } from '@/lib/model-lab/frame'
import { labHref } from '@/lib/model-lab/ia'
import { cn } from '@/lib/utils'
import { PhoneLine } from '@/components/model-lab/PhoneFold'
import { AlikeBar, Dumbbell } from './FeatureCharts'
import { FamilyGlyph, GroupMark, OWN_SETS_REASON, ServedTag, hueOf, type Viewer } from './FeatureLabParts'
import SetTick from './SetTick'
import SetsSearch from './SetsSearch'

/*
 * The round-3 FeaturesSets board's body: the sets table, set A with its versions, and A
 * compared with B. Today's sets are the families a run takes whole (N-decisions §6); their
 * members, sizes and families are served. Alikeness, versions, runs and links are not served:
 * "Being built" in place.
 */

/** Where the sets come from: the families the platform defines. */
const ORIGIN = 'Vesconte'

/** A set's version label ("v3"), from its versions when they are served; "Being built" in place otherwise. */
function VersionLabel({ set, stat }: { set: FeatureGroup; stat: SetStat | null }) {
  const last = stat?.versions.at(-1) ?? null
  return last
    ? <span className="font-mono text-xs font-normal text-content-muted">v{last.version}</span>
    : <BeingBuiltCell subject={`${set.id} version`} width={84} height={20} />
}

function Marker({ side }: { side: 'A' | 'B' }) {
  return (
    <span aria-label={`Set ${side}`} className={cn('inline-flex h-5 w-5 items-center justify-center rounded-sm border font-mono text-xs', side === 'A' ? 'border-[var(--text)] text-content-primary' : 'border-[var(--color-accent)] text-[var(--color-accent)]')}>
      {side}
    </span>
  )
}

function MemberDots({ set, held }: { set: FeatureGroup; held: ReadonlySet<FamilyHue> }) {
  return (
    <span aria-label={`${set.features.length} ${set.id} features`} className="flex flex-wrap gap-[3px]">
      {set.features.map((f) => <span key={f.id} aria-hidden="true" title={f.id} className="inline-block h-2 w-2 rounded-full" style={{ background: hueOf(set.id, held) }} />)}
    </span>
  )
}

const TH = 'px-2 pb-2 text-left text-xs font-normal text-content-muted'
const TD = 'whitespace-nowrap px-2 py-3 align-middle text-sm'

export function SetsTable({ sets, all, q, stats, a, b, held, viewer }: { sets: readonly FeatureGroup[]; all: number; q: string; stats: FeatureStatistics | null; a: string; b: string; held: ReadonlySet<FamilyHue>; viewer: Viewer }) {
  const families = sets.map((s) => s.id)
  return (
    <section aria-label="Sets" className="space-y-3 rounded-md border border-[var(--line)] bg-[var(--surface)] px-3 py-4 sm:px-5" {...boardElement('featuresets.table')}>
      <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-content-secondary">
        <span className="flex flex-wrap items-center gap-3">
          <SetsSearch q={q} />
          {/* Whose sets: every set is Vesconte's until sets carry an owner. */}
          <BeingBuiltCell subject="All, mine and shared sets" width={185} height={40} element="featuresets.whose" />
          <span className="font-mono tabular-nums text-content-muted">{sets.length === all ? `${all} sets` : `${sets.length} of ${all} sets`}</span>
        </span>
        <span className="flex flex-wrap items-center gap-x-4 gap-y-1">
          {families.map((f) => <span key={f} className="inline-flex items-center gap-1.5"><FamilyGlyph family={f} held={held} />{f}</span>)}
          <span className="text-content-muted">Tick two to compare</span>
        </span>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[46rem] border-collapse">
          <thead>
            <tr className="border-b border-[var(--line-soft)]">
              <th scope="col" className={cn(TH, 'w-8')}><span className="sr-only">Compare</span></th>
              <th scope="col" className={TH}>Set</th>
              <th scope="col" className={TH}>Families</th>
              <th scope="col" className={TH}>Size</th>
              <th scope="col" className={TH}>Alike</th>
              <th scope="col" className={TH}>Origin</th>
              <th scope="col" className={TH}>Updated</th>
              <th scope="col" className={TH}>Runs</th>
              <th scope="col" className={TH}>Status</th>
            </tr>
          </thead>
          <tbody>
            {sets.map((s) => {
              const st = stats?.sets[s.id] ?? null
              const side = s.id === a ? 'A' : s.id === b ? 'B' : null
              return (
                <tr key={s.id} className={cn('border-b border-[var(--line-soft)]', side ? 'bg-[var(--surface-soft)]' : null)} data-feature-set={s.id}>
                  <td className={TD}><SetTick id={s.id} name={s.id} a={a} b={b} /></td>
                  <td className={TD}>
                    <span className="inline-flex items-center gap-2 font-medium text-content-primary">{s.id}<VersionLabel set={s} stat={st} />{side ? <Marker side={side} /> : null}</span>
                  </td>
                  <td className={TD}><MemberDots set={s} held={held} /></td>
                  <td className={cn(TD, 'font-mono tabular-nums')}>{s.features.length}</td>
                  <td className={TD}>{st ? <AlikeBar value={st.alike} subject={s.id} /> : <BeingBuiltCell subject={`${s.id} alike`} width={150} height={24} />}</td>
                  <td className={cn(TD, 'text-content-secondary')}>{ORIGIN}</td>
                  <td className={cn(TD, 'font-mono tabular-nums text-content-secondary')}>{st ? formatFullDay(st.updated) : <BeingBuiltCell subject={`${s.id} updated`} width={110} height={24} />}</td>
                  <td className={cn(TD, 'font-mono tabular-nums')}>{st ? st.runs : <BeingBuiltCell subject={`${s.id} runs`} width={70} height={24} />}</td>
                  <td className={TD}><ServedTag availability={s.availability} viewer={viewer} /></td>
                </tr>
              )
            })}
            {sets.length === 0 ? <tr><td colSpan={9} className={cn(TD, 'text-content-secondary')}>No sets match “{q}”.</td></tr> : null}
          </tbody>
        </table>
      </div>
      <p className="font-mono text-xs text-content-muted">Alike: average |ρ| between members</p>
    </section>
  )
}

function Chip({ id, family, held }: { id: string; family: string | null; held: ReadonlySet<FamilyHue> }) {
  return (
    <Link href={labHref.feature(id)} className="inline-flex min-h-8 items-center gap-1.5 rounded-md border border-[var(--line)] px-2 font-mono text-xs text-content-primary hover:bg-[var(--surface-soft)] focus-visible:outline-2 focus-visible:outline-[var(--accent)]">
      <FamilyGlyph family={family} held={held} />
      {id}
    </Link>
  )
}

function Versions({ stat }: { stat: SetStat }) {
  return (
    <ol className="space-y-3 border-l border-[var(--line)] pl-4">
      {stat.versions.map((v, i) => (
        <li key={v.version} className="relative space-y-0.5">
          <span aria-hidden="true" className={cn('absolute -left-[1.4rem] top-1 h-2.5 w-2.5 rounded-full border-2 border-[var(--text)]', i === stat.versions.length - 1 ? 'bg-[var(--text)]' : 'bg-[var(--surface)]')} />
          <span className="block font-mono text-xs text-content-secondary"><span className="text-content-primary">v{v.version}</span> {formatFullDay(v.at)} · {v.size} · {v.runs} {v.runs === 1 ? 'run' : 'runs'}</span>
          {i === 0 ? <span className="block text-xs text-content-muted">First version</span> : null}
          {v.added.length || v.removed.length ? (
            <span className="block font-mono text-xs text-content-secondary">
              {v.added.map((x) => `+ ${x}`).join('  ')}{v.removed.length ? ` ${v.removed.map((x) => `− ${x}`).join('  ')}` : ''}
            </span>
          ) : null}
        </li>
      ))}
    </ol>
  )
}

/** Why Run both is off: a run takes one set. */
const RUN_BOTH_REASON = 'A run takes one set, so two sets cannot run together.'

/** Set A: its members, its catalogue and look-alike groups, its versions, and what can be done with it. */
export function SetPanel({ set, stat, cut, held }: { set: FeatureGroup; stat: SetStat | null; cut: number | null; held: ReadonlySet<FamilyHue> }) {
  return (
    <section aria-label={`Set ${set.id}`} className="flex min-w-0 flex-col gap-4 rounded-md border border-[var(--line)] bg-[var(--surface)] p-5" {...boardElement('featuresets.set')}>
      <span className="flex items-center gap-2 text-xs"><Marker side="A" /><GroupMark group={set} held={held} /></span>
      <h2 className="text-2xl font-medium text-content-primary">{set.id}</h2>
      <ul className="flex flex-wrap gap-1.5" aria-label={`${set.id} features`}>
        {set.features.map((f) => <li key={f.id}><Chip id={f.id} family={set.id} held={held} /></li>)}
      </ul>
      {stat && cut !== null ? (
        <p className="font-mono text-xs text-content-secondary">Catalogue {stat.catalogueVersion} · {stat.lookAlikeGroups} look-alike groups at {cut.toFixed(2)}</p>
      ) : <BeingBuiltCell subject="Catalogue version and look-alike groups" height={24} />}
      <PhoneLine label="Versions" summary={stat ? `${stat.versions.length} versions` : 'Being built'} data="versions">
        {stat ? <Versions stat={stat} /> : (
          <BeingBuilt size="block" height={154} label="Versions" headingLevel="h3">Each version of this set, with what it added, removed and ran.</BeingBuilt>
        )}
      </PhoneLine>
      <div className="mt-auto flex flex-wrap gap-2">
        <button type="button" disabled title={OWN_SETS_REASON} className={cn(buttonClass({ variant: 'secondary' }), 'opacity-60')}>Edit</button>
        <button type="button" disabled title={OWN_SETS_REASON} className={cn(buttonClass({ variant: 'secondary' }), 'opacity-60')}>Duplicate</button>
        <Link href={labHref.newThesis()} className={buttonClass()}>Use in thesis</Link>
      </div>
    </section>
  )
}

function ChipColumn({ title, ids, family, held, accent }: { title: string; ids: readonly string[]; family: string; held: ReadonlySet<FamilyHue>; accent?: boolean }) {
  return (
    <div className="min-w-0 space-y-2">
      <h3 className={cn('text-sm font-medium', accent ? 'text-[var(--color-accent)]' : 'text-content-primary')}>{title} <span className="font-mono text-xs text-content-muted">{ids.length}</span></h3>
      {ids.length ? <ul className="flex flex-wrap gap-1.5">{ids.map((id) => <li key={id}><Chip id={id} family={family} held={held} /></li>)}</ul> : <p className="text-xs text-content-muted">None</p>}
    </div>
  )
}

/** One sentence on how B differs from A, from their members. */
function difference(a: FeatureGroup, b: FeatureGroup, c: ReturnType<typeof compareSets>): string {
  if (c.both.length === 0) return `No feature in common: A has ${a.features.length}, B has ${b.features.length}.`
  if (c.onlyA.length === 0) return `B is A plus ${c.onlyB.length}.`
  if (c.onlyB.length === 0) return `A is B plus ${c.onlyA.length}.`
  return `They share ${c.both.length}; A has ${c.onlyA.length} more, B ${c.onlyB.length}.`
}

/** A and B side by side: their members, four measures on one scale each, and their families. */
export function ComparePanel({ a, b, stats, held, swapHref }: { a: FeatureGroup; b: FeatureGroup; stats: FeatureStatistics | null; held: ReadonlySet<FamilyHue>; swapHref: string }) {
  const c = compareSets(a, b)
  const sa = stats?.sets[a.id] ?? null
  const sb = stats?.sets[b.id] ?? null
  const rows: { label: string; a: number; b: number; max: number; format: (v: number) => string }[] = [
    { label: 'Features', a: a.features.length, b: b.features.length, max: Math.max(a.features.length, b.features.length, 1) * 1.15, format: (v) => String(v) },
  ]
  const measured = sa && sb ? [
    { label: 'Look-alike groups', a: sa.lookAlikeGroups, b: sb.lookAlikeGroups, max: Math.max(sa.lookAlikeGroups, sb.lookAlikeGroups, 1) * 1.15, format: (v: number) => String(v) },
    { label: 'Alike, average |ρ|', a: sa.alike, b: sb.alike, max: 1, format: (v: number) => v.toFixed(2) },
    { label: 'Median |link|', a: sa.medianLink, b: sb.medianLink, max: 0.05, format: (v: number) => v.toFixed(3) },
  ] : []
  return (
    <section aria-label="Compare sets" className="flex min-w-0 flex-col gap-4 rounded-md border border-[var(--line)] bg-[var(--surface)] p-5" {...boardElement('featuresets.compare')}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1.5">
          <h2 className="text-2xl font-medium text-content-primary">Compare sets</h2>
          <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
            <span className="inline-flex items-center gap-1.5 text-content-primary"><span aria-hidden="true" className="h-2.5 w-2.5 rounded-full bg-[var(--text)]" />A {a.id} <VersionLabel set={a} stat={sa} /></span>
            <span className="inline-flex items-center gap-1.5 text-[var(--color-accent)]"><span aria-hidden="true" className="h-2.5 w-2.5 rounded-full border-2 border-[var(--color-accent)]" />B {b.id} <VersionLabel set={b} stat={sb} /></span>
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link href={swapHref} className={buttonClass({ variant: 'secondary' })}>Swap</Link>
          <button type="button" disabled title={RUN_BOTH_REASON} className={cn(buttonClass(), 'opacity-60')}>Run both</button>
        </div>
      </div>
      <p className="text-sm text-content-primary" data-set-difference="">{difference(a, b, c)}</p>
      <div className="grid gap-4 sm:grid-cols-[minmax(0,0.7fr)_minmax(0,1.3fr)_minmax(0,1.3fr)]">
        <ChipColumn title="Only in A" ids={c.onlyA} family={a.id} held={held} />
        <ChipColumn title="In both" ids={c.both} family={a.id} held={held} />
        <ChipColumn title="Only in B" ids={c.onlyB} family={b.id} held={held} accent />
      </div>
      <PhoneLine label="Measures and families" summary={`${rows.length + measured.length} measures`} data="compare-measures">
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <div>
          <table className="w-full border-collapse text-sm">
            <thead className="sr-only"><tr><th scope="col">Measure</th><th scope="col">A and B</th><th scope="col">A</th><th scope="col">B</th></tr></thead>
            <tbody>
              {[...rows, ...measured].map((r) => (
                <tr key={r.label} className="border-b border-[var(--line-soft)]">
                  <th scope="row" className="py-2 pr-3 text-left font-normal text-content-secondary">{r.label}</th>
                  <td className="w-[45%] py-2"><Dumbbell a={r.a} b={r.b} max={r.max} label={r.label} format={r.format} /></td>
                  <td className="py-2 pl-3 text-right font-mono tabular-nums text-content-primary">{r.format(r.a)}</td>
                  <td className="py-2 pl-3 text-right font-mono tabular-nums text-[var(--color-accent)]">{r.format(r.b)}</td>
                </tr>
              ))}
              {measured.length === 0 ? (
                <tr><td colSpan={4} className="pt-2"><BeingBuilt size="inline" label="Look-alikes, alikeness and link">How alike each set’s members are, and how strongly they lead returns.</BeingBuilt></td></tr>
              ) : null}
            </tbody>
          </table>
        </div>
        <div className="space-y-3 text-sm">
          <h3 className="text-sm text-content-secondary">Families in each set</h3>
          {[{ side: 'A', set: a }, { side: 'B', set: b }].map(({ side, set }) => (
            <p key={side} className="flex items-center gap-2">
              <span className={cn('w-4 font-mono text-xs', side === 'B' ? 'text-[var(--color-accent)]' : 'text-content-primary')}>{side}</span>
              <span aria-label={`${set.features.length} ${set.id}`} className="flex flex-wrap gap-1">{set.features.map((f) => <FamilyGlyph key={f.id} family={set.id} held={held} />)}</span>
            </p>
          ))}
          <p className="text-xs text-content-muted">Run both: same job, stocks and dates.</p>
          <p className="flex items-center gap-2 text-xs text-content-secondary">Results side by side <AvailTag tag="Not yet" reason={RUN_BOTH_REASON} /></p>
        </div>
      </div>
      </PhoneLine>
    </section>
  )
}
