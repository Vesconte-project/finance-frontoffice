import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import AvailTag from '@/components/model-lab/frame/AvailTag'
import FamilyMark from '@/components/model-lab/frame/FamilyMark'
import LabTabs from '@/components/model-lab/frame/LabTabs'
import { buttonClass } from '@/components/ui/Button'
import MissingValue from '@/components/ui/MissingValue'
import StatePrompt from '@/components/ui/StatePrompt'
import { capabilityTag, type CapabilityAvailability } from '@/lib/model-lab/capabilities'
import type { ModelLabError, Plan } from '@/lib/model-lab/contract'
import Problem from '@/components/model-lab/Problem'
import { DEFINITIONS_REASON, LATER_PARTS, lagText, timingWord, type FeatureGroup, type FeatureRow } from '@/lib/model-lab/feature-lab'
import { LAB_NAV, labHref } from '@/lib/model-lab/ia'
import { screenHues, type FamilyHue } from '@/lib/model-lab/frame'
import { cn } from '@/lib/utils'

/*
 * The Feature Lab's pieces (FO-8, round-3 FeaturesCatalogue, FeaturesSets, FeaturesLater),
 * server components over `lib/model-lab/feature-lab.ts`. Only served values are drawn; every
 * statistic the boards show without a served source is a tag, never a number.
 */

export type Viewer = Readonly<{ plan: Plan }>

/** A served availability as its tag; the reason rides along (a tag never appears alone). */
export function ServedTag({ availability, viewer, className }: { availability: CapabilityAvailability; viewer: Viewer; className?: string }) {
  const tag = capabilityTag(availability, viewer)
  return <AvailTag tag={tag.tag} reason={tag.reason} className={className} />
}

/**
 * A family's mark. Only an available family carries its hue (FV-35: at most three hues on a
 * screen, and today three families are available); the others, and the always-in returns, get a
 * quiet dashed ink ring, as the boards draw what is not in the data yet.
 */
export function GroupMark({ group, children, held }: { group: Pick<FeatureGroup, 'id' | 'kind' | 'availability'>; children?: React.ReactNode; held?: ReadonlySet<FamilyHue> }) {
  if (group.kind === 'family' && group.availability.state === 'available') return <FamilyMark family={group.id} held={held}>{children}</FamilyMark>
  return (
    <span className="inline-flex min-w-0 items-center gap-2 text-content-primary" data-family="ink">
      <span aria-hidden="true" className={cn('inline-block h-3 w-3 shrink-0 rounded-full border-2 border-[var(--text-small)]', group.kind === 'family' ? 'border-dashed' : null)} />
      <span className="min-w-0 truncate">{children ?? group.id}</span>
    </span>
  )
}

/** The hues a Feature Lab screen holds: the first three available families in the order it draws them (FV-35). */
export function groupHues(groups: readonly Pick<FeatureGroup, 'id' | 'kind' | 'availability'>[]): ReadonlySet<FamilyHue> {
  return screenHues(groups.filter((g) => g.kind === 'family' && g.availability.state === 'available').map((g) => g.id))
}

export const groupAnchor = (id: string): string => `family-${id.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`

/** Catalogue · Sets: the Feature Lab's tab row; a feature's dossier opens from a row. */
export function FeatureLabTabs({ active }: { active: 'catalogue' | 'sets' }) {
  return (
    <LabTabs
      label={LAB_NAV.features}
      activeKey={active}
      items={[
        { key: 'catalogue', label: 'Catalogue', href: labHref.features() },
        { key: 'sets', label: 'Sets', href: labHref.featureSets() },
      ]}
    />
  )
}

/** One card per group: its mark, how many features it lists, and its tag with the reason. A card filters the list. */
export function FamilyStrip({ groups, selected, viewer, held }: { groups: readonly FeatureGroup[]; selected: string | null; viewer: Viewer; held?: ReadonlySet<FamilyHue> }) {
  return (
    <nav aria-label="Families">
      <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-[repeat(auto-fit,minmax(8.5rem,1fr))]">
        {groups.map((g) => {
          const current = selected === g.id
          const tag = capabilityTag(g.availability, viewer)
          return (
            <li key={g.id} className="min-w-0">
              <Link
                href={current ? labHref.features() : `${labHref.features()}?family=${encodeURIComponent(g.id)}`}
                aria-current={current ? 'true' : undefined}
                data-family-card={g.id}
                className={cn(
                  'flex h-full min-h-24 flex-col gap-2 rounded-md border bg-[var(--surface)] p-3 transition-colors hover:bg-[var(--surface-soft)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]',
                  current ? 'border-[var(--text-small)]' : 'border-[var(--line)]',
                  g.availability.state === 'available' ? null : 'border-dashed'
                )}
              >
                <span className="flex items-start justify-between gap-2 text-sm">
                  <GroupMark group={g} held={held} />
                  <span className="font-mono text-base tabular-nums text-content-primary">{g.features.length}</span>
                </span>
                <span className="mt-auto flex min-w-0 flex-col items-start gap-1">
                  <AvailTag tag={tag.tag} reason={tag.reason} />
                  {tag.reason ? <span className="line-clamp-2 text-xs text-content-muted">{tag.reason}</span> : null}
                </span>
              </Link>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}

/** A feature's definition, or the dashed mark while definitions are not served. */
export function Definition({ feature, variant = 'mark' }: { feature: FeatureRow; variant?: 'mark' | 'label' }) {
  if (feature.entry?.description) return <span className="text-sm text-content-secondary">{feature.entry.description}</span>
  return <MissingValue reason="Needs data" subject={`${feature.id} definition`} detail={DEFINITIONS_REASON} variant={variant} />
}

/** Timing and lag as served, or the dashed mark. */
export function Timing({ feature, variant = 'mark' }: { feature: FeatureRow; variant?: 'mark' | 'label' }) {
  const when = timingWord(feature.entry?.asofTiming ?? null)
  const lag = lagText(feature.entry)
  if (!when && !lag) return <MissingValue reason="Needs data" subject={`${feature.id} timing`} detail={DEFINITIONS_REASON} variant={variant} />
  return <span className="whitespace-nowrap font-mono text-xs text-content-secondary">{[when, lag].filter(Boolean).join(' · ')}</span>
}

const ROW = 'grid min-w-0 grid-cols-[minmax(0,1fr)_auto_1rem] items-center gap-x-4 gap-y-1 px-4 py-2.5'
const ROW_TIMED = 'grid min-w-0 grid-cols-[minmax(0,1fr)_auto_1rem] items-center gap-x-4 gap-y-1 px-4 py-2.5 md:grid-cols-[minmax(0,1fr)_auto_auto_1rem]'

/** One group's rows: name and definition, timing, status; each row opens the dossier. Long groups show `limit` rows and a link to the rest. */
export function FeatureGroupList({ group, viewer, limit, held }: { group: FeatureGroup; viewer: Viewer; limit?: number; held?: ReadonlySet<FamilyHue> }) {
  const shown = limit !== undefined ? group.features.slice(0, limit) : group.features
  const more = group.features.length - shown.length
  return (
    <section aria-labelledby={groupAnchor(group.id)} className="overflow-hidden rounded-md border border-[var(--line)] bg-[var(--surface)]" data-feature-group={group.id}>
      <h2 id={groupAnchor(group.id)} className="flex items-center justify-between gap-3 border-b border-[var(--line-soft)] px-4 py-2.5 text-sm font-medium">
        <GroupMark group={group} held={held} />
        <span className="flex items-center gap-3">
          <ServedTag availability={group.availability} viewer={viewer} />
          <span className="font-mono text-xs tabular-nums text-content-muted">{group.features.length}</span>
        </span>
      </h2>
      <ul className="divide-y divide-[var(--line-soft)]">
        {shown.map((f) => (
          <li key={f.id}>
            <Link href={labHref.feature(f.id)} className={cn(f.entry ? ROW_TIMED : ROW, 'hover:bg-[var(--surface-soft)] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--accent)]')} data-feature-row={f.id}>
              <span className="flex min-w-0 flex-col gap-0.5">
                <span className="break-all font-mono text-sm text-content-primary">{f.id}</span>
                {f.entry?.description ? <span className="line-clamp-1 text-xs text-content-muted">{f.entry.description}</span> : null}
              </span>
              {/* Timing only once the catalogue serves it; until then one "Needs data" tag above the list stands for every row. */}
              {f.entry ? <span className="hidden md:block"><Timing feature={f} /></span> : null}
              {/* A row repeats no tag its group already shows; it is tagged only where it differs. */}
              {f.availability.state !== group.availability.state ? <ServedTag availability={f.availability} viewer={viewer} /> : <span />}
              <ChevronRight aria-hidden="true" className="h-4 w-4 text-content-muted" />
            </Link>
          </li>
        ))}
      </ul>
      {more > 0 ? (
        <Link href={`${labHref.features()}?family=${encodeURIComponent(group.id)}`} className="block border-t border-[var(--line-soft)] px-4 py-2.5 text-sm text-content-secondary underline-offset-2 hover:underline">
          Show all {group.features.length}
        </Link>
      ) : null}
    </section>
  )
}

/** The round-3 FeaturesLater board as one tagged list behind "show more" (one screen plus a fold): nothing in it is working UI. */
export function NotInVersionOne() {
  return (
    <details className="group rounded-md border border-dashed border-[var(--line)] p-4 sm:p-5" data-not-in-v1="">
      <summary className="flex min-h-11 cursor-pointer list-none flex-wrap items-center justify-between gap-2 rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] [&::-webkit-details-marker]:hidden">
        <h2 className="flex items-center gap-2 text-card-title text-content-primary">
          <ChevronRight aria-hidden="true" className="h-4 w-4 text-content-muted transition-transform group-open:rotate-90 motion-reduce:transition-none" />
          Not in version one
        </h2>
        <span className="font-mono text-xs tabular-nums text-content-muted">{LATER_PARTS.length} parts</span>
      </summary>
      <ul className="mt-2 grid gap-x-10 md:grid-cols-2">
        {LATER_PARTS.map((p) => (
          <li key={p.name} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 border-b border-[var(--line-soft)] py-2" data-later-part={p.name}>
            <span className="min-w-0">
              <span className="block text-sm text-content-primary">{p.name}</span>
              <span className="block truncate text-xs text-content-muted">{p.what}</span>
            </span>
            <AvailTag tag={p.tag} reason={p.reason} />
          </li>
        ))}
      </ul>
    </details>
  )
}

/**
 * A failed capabilities read, inside the Feature Lab's frame: a platform that does not serve
 * capabilities (404, an older backend) has no Feature Lab yet ("Not yet"); any other failure is
 * the Lab's own inline error with its way on (retry, sign in, no access).
 */
export function CapabilitiesFailure({ error }: { error: ModelLabError }) {
  if (error.code === 'not-found') {
    return <StatePrompt id="lab.features.unpublished" headingLevel="h2" actions={(c) => <Link href={labHref.newThesis()} className={buttonClass({ size: 'sm' })}>{c.primary}</Link>} />
  }
  return <Problem error={error} surface="inline" />
}
