import Link from 'next/link'
import PageFrame from '@/components/model-lab/frame/PageFrame'
import { CapabilitiesFailure, FeatureLabTabs, NewSetButton, groupHues } from '@/components/model-lab/features/FeatureLabParts'
import { CatalogueFooter, GroupTable, LinkKey, PHONE_OPEN_GROUPS, TrustLine, chartScale, type LinkColumns } from '@/components/model-lab/features/CatalogueParts'
import { PhoneMoreList } from '@/components/model-lab/PhoneFold'
import CatalogueFilters, { type FilterSelect, type Segment } from '@/components/model-lab/features/CatalogueFilters'
import BeingBuilt from '@/components/ui/BeingBuilt'
import { buttonClass } from '@/components/ui/Button'
import StatePrompt from '@/components/ui/StatePrompt'
import { boardElement } from '@/lib/model-lab/board-elements'
import { labContext, load } from '@/lib/model-lab/context'
import { evidenceTarget, groupRows, groupTable, linkText, parseGroupQuery, samePublication, shortfallWords } from '@/lib/model-lab/feature-catalogue'
import { catalogueView, sourceWord, timingWord } from '@/lib/model-lab/feature-lab'
import { readFeatureEvidence, readFeatureMap } from '@/lib/model-lab/feature-stats'
import { readFeatureUse } from '@/lib/model-lab/feature-use'
import { LAB_NAV, labHref } from '@/lib/model-lab/ia'
import { surfaceMetadata } from '@/lib/surface-access'

export async function generateMetadata() {
  return surfaceMetadata('/lab/features', { title: 'Feature Lab' })
}
export const dynamic = 'force-dynamic'

type Search = Record<string, string | string[] | undefined>

/**
 * The Feature Lab catalogue as a group table (design v2 §3.1, F0 board ENG-575, ENG-585). The label-free map
 * draws the groups, their inputs, "Same as", data health, checks and the trust line; the evidence for the chosen
 * target adds the link columns. A read that is not served draws "Being built" in place; nothing is made up.
 */
export default async function FeaturesPage({ searchParams }: { searchParams: Promise<Search> }) {
  const params = await searchParams
  const query = parseGroupQuery(params)
  const { source, viewer } = await labContext()
  const [caps, use, mapRead, evidenceRead] = await Promise.all([
    load(() => source.capabilities()),
    readFeatureUse(() => source.featureUse(null)),
    readFeatureMap(() => source.featureMap()),
    readFeatureEvidence(() => source.featureStatistics(evidenceTarget(query))),
  ])
  if (!caps.ok) {
    return (
      <PageFrame title={LAB_NAV.features} path={{ steps: [{ label: LAB_NAV.features }] }}>
        <CapabilitiesFailure error={caps.error} />
      </PageFrame>
    )
  }
  const view = catalogueView(caps.data)
  const held = groupHues(view.groups)
  const map = mapRead.kind === 'served' ? mapRead.map : null
  // Links are drawn only from evidence of the map's own publication; another publication's evidence is not served here.
  const evidence = evidenceRead.kind === 'served' && map && samePublication(map, evidenceRead.evidence) ? evidenceRead.evidence : null
  const rows = map ? groupRows(map, view, evidence) : []
  const blocks = map ? groupTable(map, rows, query) : []
  const inputs = new Set(map?.groups.flatMap((g) => g.members.map((m) => m.feature)) ?? []).size
  const targetWord = query.target === 'risk' ? 'risk' : 'returns'

  const served = caps.data.features.catalogue !== null
  const timings = [...new Set(view.groups.flatMap((g) => g.features).map((r) => r.entry?.asofTiming).filter((t): t is string => !!t))]
  const families = map ? [...new Set(map.groups.map((g) => g.family))].sort((a, b) => (map.familyOrder.indexOf(a) + 1 || 999) - (map.familyOrder.indexOf(b) + 1 || 999)) : []
  const selects: FilterSelect[] = [
    { key: 'source', label: 'Source', value: query.source, options: (caps.data.features.catalogueSources ?? []).map((s) => ({ value: s.id, label: sourceWord(s.id) ?? s.id })), disabled: served ? null : 'Sources are being built.' },
    { key: 'family', label: 'Family', value: query.family, options: families.map((f) => ({ value: f, label: f })), disabled: map ? null : 'Families come with the groups.' },
    { key: 'timing', label: 'Timing', value: query.timing, options: timings.map((t) => ({ value: t, label: timingWord(t) ?? t })), disabled: served ? null : 'Timing is being built.' },
  ]
  const segments: Segment[] = [
    { key: 'target', label: 'Target', value: query.target, options: [{ value: 'return', label: 'Return' }, { value: 'risk', label: 'Risk' }] },
    ...(query.target === 'return' ? [{ key: 'basis', label: 'Return basis', value: query.basis, options: [{ value: 'removed', label: 'Market removed' }, { value: 'total', label: 'Total' }] }] : []),
  ]
  const order: Segment = { key: 'order', label: 'Order', value: query.order, options: [{ value: 'family', label: 'Family' }, { value: 'name', label: 'Name' }, { value: 'runs', label: 'In runs' }] }

  // "Try again" reloads the same view; "Clear filters" keeps the target and its basis.
  const keep = new URLSearchParams(Object.entries({ target: query.target === 'risk' ? 'risk' : '', basis: query.target === 'return' && query.basis === 'total' ? 'total' : '' }).filter(([, v]) => v))
  const cleared = `${labHref.features()}${keep.toString() ? `?${keep}` : ''}`
  const here = `${labHref.features()}${new URLSearchParams(Object.entries(params).filter((e): e is [string, string] => typeof e[1] === 'string')).toString().replace(/^(.)/, '?$1')}`
  // A refused or failed evidence read keeps its PromptPanel: in the table's link columns, and above the table on a phone.
  const linksPrompt = evidenceRead.kind === 'failed'
    ? <StatePrompt id="lab.features.links.failed" actions={(c) => <Link href={here} className={buttonClass({ size: 'sm' })}>{c.primary}</Link>} />
    : evidenceRead.kind === 'locked'
    ? <StatePrompt id="lab.features.links.locked" actions={(c) => <Link href={labHref.newThesis()} className={buttonClass({ size: 'sm' })}>{c.primary}</Link>} />
    : null
  const links: LinkColumns = evidence
    ? { kind: 'served', scale: chartScale(rows.map((r) => r.link)), horizon: evidence.displayHorizon }
    : {
        kind: 'built',
        state: evidenceRead.kind === 'failed' || evidenceRead.kind === 'locked' ? evidenceRead.kind : 'built',
        block: linksPrompt
          ? <div className="absolute inset-x-2 inset-y-1.5">{linksPrompt}</div>
          : <BeingBuilt size="block" label={`Link to ${targetWord}`} className="absolute inset-x-2 inset-y-1.5">How strongly each group leads {targetWord}, with its range and noise checks.</BeingBuilt>,
      }
  const shifts = evidence ? rows.find((r) => (r.link?.shifts ?? 0) > 0)?.link?.shifts ?? null : null
  const pooled = evidence?.shrinkage.cannotBeToldApart ? evidence.shrinkage : null

  return (
    <PageFrame
      title={LAB_NAV.features}
      path={{ steps: [{ label: LAB_NAV.features }] }}
      actions={
        <>
          <span className="font-mono text-sm tabular-nums text-content-secondary" {...boardElement('catalogue.count')}>
            {map ? `${map.groups.length} groups · ${inputs} inputs` : `${view.groups.reduce((n, g) => n + g.features.length, 0)} inputs`}
          </span>
          <NewSetButton />
        </>
      }
      tabs={<FeatureLabTabs active="catalogue" />}
    >
      <div className="space-y-4">
        {mapRead.kind === 'locked' || mapRead.kind === 'failed' ? null : <TrustLine map={map} />}
        {map && map.trustLine.shortfalls.length > 0 ? (
          <StatePrompt id="lab.features.thin" params={{ name: map.trustLine.shortfalls.map((s, i) => (i === 0 ? shortfallWords(s) : shortfallWords(s).toLowerCase())).join(', ') }} compact actions={() => null} />
        ) : null}
        <section aria-label="Catalogue" className="space-y-3 rounded-md border border-[var(--line)] bg-[var(--surface)] px-3 py-3 sm:px-5" {...boardElement('catalogue.table')}>
          <div {...boardElement('catalogue.filters')}>
            <CatalogueFilters selects={selects} segments={segments} order={order} scope={query.scope} q={query.q} />
          </div>
          {evidence ? <LinkKey shifts={shifts} horizon={evidence.displayHorizon} /> : null}
          {pooled ? (
            <p className="text-xs text-content-secondary" data-told-apart="no">
              These groups cannot be told apart
              {pooled.totalSpreadUpperBound !== null ? <>: spread between them below <span className="font-mono">{linkText(pooled.totalSpreadUpperBound)}</span> (90% bound)</> : null}
              {pooled.pooled ? <>, together <span className="font-mono">{linkText(pooled.pooled.value)}</span></> : null}
            </p>
          ) : null}
          {mapRead.kind === 'locked' ? (
            <StatePrompt id="lab.features.map.locked" actions={(c) => <Link href={labHref.newThesis()} className={buttonClass({ size: 'sm' })}>{c.primary}</Link>} />
          ) : mapRead.kind === 'failed' ? (
            <StatePrompt id="lab.features.map.failed" actions={(c) => <Link href={here} className={buttonClass({ size: 'sm' })}>{c.primary}</Link>} />
          ) : !map ? (
            <BeingBuilt size="block" height={480} label="Groups" element="catalogue.groups">
              Inputs grouped by how alike they order stocks, with their data health.
            </BeingBuilt>
          ) : blocks.length === 0 ? (
            <StatePrompt id="lab.features.filtered" actions={(c) => <Link href={cleared} className={buttonClass({ size: 'sm' })}>{c.primary}</Link>} />
          ) : (
            <>
            {linksPrompt ? <div className="md:hidden" data-phone-links-state="">{linksPrompt}</div> : null}
            <PhoneMoreList folded={Math.max(0, blocks.reduce((n, b) => n + b.rows.length, 0) - PHONE_OPEN_GROUPS)}>
              <div tabIndex={0} role="region" aria-label="Catalogue table" data-catalogue-scroll="" className="overflow-x-auto rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]">
                <GroupTable blocks={blocks} links={links} use={use} held={held} target={targetWord} />
              </div>
            </PhoneMoreList>
            </>
          )}
          <CatalogueFooter map={map} view={view} viewer={viewer} />
        </section>
      </div>
    </PageFrame>
  )
}
