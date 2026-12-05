import Link from 'next/link'
import { Activity, ChartNoAxesColumn, Circle, Globe, TrendingUp } from 'lucide-react'
import AvailTag from '@/components/model-lab/frame/AvailTag'
import FamilyMark from '@/components/model-lab/frame/FamilyMark'
import LabTabs from '@/components/model-lab/frame/LabTabs'
import Problem from '@/components/model-lab/Problem'
import BeingBuilt from '@/components/ui/BeingBuilt'
import { buttonClass } from '@/components/ui/Button'
import StatePrompt from '@/components/ui/StatePrompt'
import { boardElement } from '@/lib/model-lab/board-elements'
import { capabilityTag, type CapabilityAvailability } from '@/lib/model-lab/capabilities'
import type { ModelLabError, Plan } from '@/lib/model-lab/contract'
import type { FeatureGroup } from '@/lib/model-lab/feature-lab'
import { horizonWords, type FeatureLens } from '@/lib/model-lab/feature-stats'
import { formatFullDay } from '@/lib/format-date'
import { LAB_NAV, labHref } from '@/lib/model-lab/ia'
import { heldHue, screenHues, type FamilyHue } from '@/lib/model-lab/frame'
import { cn } from '@/lib/utils'
import { PhoneLine } from '@/components/model-lab/PhoneFold'
import LensControls from './LensControls'

/*
 * The Feature Lab's shared pieces (round-3 FeaturesCatalogue, FeaturesDossier, FeaturesSets),
 * server components over `lib/model-lab/feature-lab.ts`. Served values are drawn as served; a
 * board element with nothing served stays in place at its size as "Being built" (FV-36, FV-37).
 */

export type Viewer = Readonly<{ plan: Plan }>

/** Why "New set", "Edit" and "Duplicate" wait: no route saves a set of the reader's own. */
export const OWN_SETS_REASON = 'Sets are made by Vesconte; you cannot make or change one.'

/** A served availability as its tag; the reason rides along (a tag never appears alone). */
export function ServedTag({ availability, viewer, className }: { availability: CapabilityAvailability; viewer: Viewer; className?: string }) {
  const tag = capabilityTag(availability, viewer)
  return <AvailTag tag={tag.tag} reason={tag.reason} className={className} />
}

/**
 * A family's mark. Only an available family carries its hue (FV-35: at most three hues on a
 * screen, and today three families are available); the others, and the always-in returns, get a
 * quiet ink ring.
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

/** A family's colour on this screen: its hue when held, else ink. */
export const hueOf = (family: string | null, held: ReadonlySet<FamilyHue>): string => {
  const hue = heldHue(family, held)
  return hue ? `var(--fam-${hue})` : 'var(--text-small)'
}

const GLYPHS: Readonly<Record<string, typeof TrendingUp>> = { Momentum: TrendingUp, Volatility: Activity, Liquidity: ChartNoAxesColumn, Macro: Globe }

/** The board's family glyph (↗ Momentum, ∿ Volatility, ılı Liquidity, globe Macro, ○ the rest), in the family's hue when held. */
export function FamilyGlyph({ family, held, className }: { family: string | null; held: ReadonlySet<FamilyHue>; className?: string }) {
  const Icon = (family && GLYPHS[family]) || Circle
  return <Icon aria-hidden="true" className={cn('h-3.5 w-3.5 shrink-0', className)} style={{ color: hueOf(family, held) }} strokeWidth={2} />
}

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

/** "New set": visible and disabled, its reason in the tip and for assistive technology. */
export function NewSetButton() {
  return (
    <button type="button" disabled aria-describedby="new-set-reason" title={OWN_SETS_REASON} className={cn(buttonClass({ variant: 'secondary', size: 'md' }), 'opacity-60')} {...boardElement('catalogue.new-set')}>
      New set
      <span id="new-set-reason" className="sr-only">{OWN_SETS_REASON}</span>
    </button>
  )
}

/** One labelled field of the lens: its name above a quiet box. */
function LensField({ label, children, width }: { label: string; children: React.ReactNode; width: string }) {
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <span className="text-xs text-content-muted">{label}</span>
      <span className={cn('inline-flex h-9 min-w-0 items-center truncate rounded-md border border-[var(--line)] bg-[var(--surface-soft)] px-3 text-sm text-content-primary', width)}>{children}</span>
    </div>
  )
}

/**
 * The lens every statistic is measured on: job, stocks, return window, benchmark, the thesis it
 * comes from and the data's last day. Nothing serves it yet: "Being built" at its board height.
 */
export function LensBand({ lens, element }: { lens: FeatureLens | null; element: string }) {
  if (!lens) {
    return (
      <PhoneLine label="Lens" summary="Being built" data="lens">
        <BeingBuilt size="block" height={93} label="Lens" headingLevel="h2" element={element}>
          The job, stocks and return window every link below is measured on.
        </BeingBuilt>
      </PhoneLine>
    )
  }
  return (
    <PhoneLine label="Lens" summary={`${lens.job} · ${horizonWords(lens.horizon)}`} data="lens">
    <section aria-label="Lens" className="grid grid-cols-2 items-end gap-x-3 gap-y-3 rounded-md border border-[var(--line)] bg-[var(--surface)] px-4 py-3.5 sm:flex sm:flex-wrap sm:gap-x-5" {...boardElement(element)}>
      <LensField label="Job" width="w-full sm:w-48">{lens.job}</LensField>
      <LensField label="Stocks" width="w-full sm:w-52">{lens.stocks}</LensField>
      <LensControls horizons={lens.horizons.map((d) => ({ value: String(d), label: horizonWords(d) }))} horizon={String(lens.horizon)} against={lens.against} benchmark={lens.benchmark} />
      <span className="flex flex-col items-end gap-1 justify-self-end text-right text-xs text-content-muted sm:ml-auto">
        {lens.fromThesis ? <span>From thesis {lens.fromThesis}</span> : null}
        <span className="font-mono">Data to {formatFullDay(lens.dataTo)}</span>
      </span>
    </section>
    </PhoneLine>
  )
}

/**
 * A failed capabilities read, inside the Feature Lab's frame: a platform that does not serve
 * capabilities (404, an older backend) has no Feature Lab yet; any other failure is the Lab's
 * own inline error with its way on (retry, sign in, no access).
 */
export function CapabilitiesFailure({ error }: { error: ModelLabError }) {
  if (error.code === 'not-found') {
    return <StatePrompt id="lab.features.unpublished" headingLevel="h2" actions={(c) => <Link href={labHref.newThesis()} className={buttonClass({ size: 'sm' })}>{c.primary}</Link>} />
  }
  return <Problem error={error} surface="inline" />
}

