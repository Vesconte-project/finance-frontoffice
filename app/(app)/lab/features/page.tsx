import Link from 'next/link'
import PageFrame from '@/components/model-lab/frame/PageFrame'
import { CapabilitiesFailure, FeatureLabTabs, LensBand, NewSetButton, groupHues } from '@/components/model-lab/features/FeatureLabParts'
import { CatalogueFooter, CatalogueTable, DotKey, Pager, SourceTiles, pageHref } from '@/components/model-lab/features/CatalogueParts'
import CatalogueFilters, { type FilterSelect } from '@/components/model-lab/features/CatalogueFilters'
import { PhoneMoreList } from '@/components/model-lab/PhoneFold'
import { buttonClass } from '@/components/ui/Button'
import StatePrompt from '@/components/ui/StatePrompt'
import { boardElement } from '@/lib/model-lab/board-elements'
import { labContext, load } from '@/lib/model-lab/context'
import {
  ALWAYS_IN,
  OUTSIDE_FAMILIES,
  PHONE_OPEN_FEATURES,
  UNSTORED_SOURCES,
  catalogueRows,
  catalogueTable,
  catalogueView,
  parseCatalogueQuery,
  sourceTiles,
  sourceWord,
  timingWord,
  type CatalogueSort,
} from '@/lib/model-lab/feature-lab'
import { modelCount, readFeatureUse } from '@/lib/model-lab/feature-use'
import { VERDICTS, VERDICT_WORDS } from '@/lib/model-lab/feature-stats'
import { LAB_NAV, labHref } from '@/lib/model-lab/ia'
import { MISSING_REASON } from '@/lib/missing-value'

export const metadata = { title: 'Feature Lab' }
export const dynamic = 'force-dynamic'

type Search = Record<string, string | string[] | undefined>
const num = (v: string | string[] | undefined): number | null => (typeof v === 'string' && /^\d{1,3}$/.test(v) ? Number(v) : null)

/**
 * The Feature Lab catalogue (round-3 FeaturesCatalogue): the lens, the sources with one dot per
 * feature, the filter row and the catalogue table, paged by twelve. Every feature the platform
 * serves is listed: the families' columns, or with BE-40's catalogue every active definition
 * (151 today) with its source and timing. "Used by" fills the Models column. Statistics have no
 * served source: they stay in place as "Being built" (FV-36, FV-37).
 */
export default async function FeaturesPage({ searchParams }: { searchParams: Promise<Search> }) {
  const params = await searchParams
  const { source, viewer } = await labContext()
  const ask = { over: num(params.over), against: typeof params.against === 'string' ? params.against : null }
  const [caps, use, statsRead] = await Promise.all([
    load(() => source.capabilities()),
    readFeatureUse(() => source.featureUse(null)),
    load(() => source.featureStatistics(ask)),
  ])
  if (!caps.ok) {
    return (
      <PageFrame title={LAB_NAV.features} path={{ steps: [{ label: LAB_NAV.features }] }}>
        <CapabilitiesFailure error={caps.error} />
      </PageFrame>
    )
  }
  const stats = statsRead.ok ? statsRead.data : null
  const view = catalogueView(caps.data)
  const held = groupHues(view.groups)
  const rows = catalogueRows(view)
  const tiles = sourceTiles(caps.data, view)
  const served = view.definitionsServed

  // The board's three sorts, always in place; one with nothing served to sort on says why.
  const sorts: { value: CatalogueSort; label: string; disabled: string | null }[] = [
    { value: 'link', label: 'Link', disabled: stats ? null : 'Link to target is being built.' },
    { value: 'name', label: 'Name', disabled: null },
    { value: 'used', label: 'Used by', disabled: use.kind === 'served' ? null : use.kind === 'locked' ? use.reason : use.kind === 'failed' ? MISSING_REASON.notLoaded : 'Used by is being built.' },
  ]
  const query = parseCatalogueQuery(params, sorts.filter((s) => s.disabled === null).map((s) => s.value))
  const count = use.kind === 'served' ? (id: string) => modelCount(use.use, id).count : null
  const table = catalogueTable(rows, query, stats, count)

  const families = view.groups.filter((g) => g.features.length > 0).map((g) => g.id)
  const timings = [...new Set(rows.map((r) => r.entry?.asofTiming).filter((t): t is string => !!t))]
  const selects: FilterSelect[] = [
    { key: 'source', label: 'Source', value: query.source, options: (caps.data.features.catalogueSources ?? []).map((s) => ({ value: s.id, label: sourceWord(s.id) ?? s.id })), disabled: served ? null : 'Sources are being built.' },
    { key: 'family', label: 'Family', value: query.family, options: families.map((f) => ({ value: f, label: f === OUTSIDE_FAMILIES ? 'Outside the families' : f === ALWAYS_IN ? 'Always in' : f })), disabled: null },
    { key: 'timing', label: 'Timing', value: query.timing, options: timings.map((t) => ({ value: t, label: timingWord(t) ?? t })), disabled: served ? null : 'Timing is being built.' },
    { key: 'verdict', label: 'Verdict', value: query.verdict, options: VERDICTS.map((v) => ({ value: v, label: VERDICT_WORDS[v] })), disabled: stats ? null : 'Verdicts are being built.' },
  ]
  const timingWords = [...new Set(timings.map((t) => timingWord(t) ?? t))]
  const keyFamilies = view.groups.filter((g) => g.kind === 'family' && g.availability.state === 'available' && g.features.length > 0).map((g) => g.id)

  return (
    <PageFrame
      title={LAB_NAV.features}
      path={{ steps: [{ label: LAB_NAV.features }] }}
      actions={
        <>
          <span className="font-mono text-sm tabular-nums text-content-secondary" data-in-runs={view.inRuns} {...boardElement('catalogue.count')}>
            {rows.length} features · {view.inRuns} in runs today
          </span>
          <NewSetButton />
        </>
      }
      tabs={<FeatureLabTabs active="catalogue" />}
    >
      <div className="space-y-4">
        <LensBand lens={stats?.lens ?? null} element="catalogue.lens" />
        <SourceTiles tiles={tiles} held={held} viewer={viewer} unstored={UNSTORED_SOURCES} />
        <DotKey families={keyFamilies} held={held} stats={stats !== null} />
        <div {...boardElement('catalogue.filters')}>
          <CatalogueFilters selects={selects} sorts={sorts} sort={query.sort} scope={query.scope} q={query.q} />
        </div>
        <section aria-label="Catalogue" className="space-y-4 rounded-md border border-[var(--line)] bg-[var(--surface)] px-3 py-3 sm:px-5" {...boardElement('catalogue.table')}>
          {table.rows.length === 0 ? (
            <StatePrompt id="lab.features.filtered" actions={(c) => <Link href={labHref.features()} className={buttonClass({ size: 'sm' })}>{c.primary}</Link>} />
          ) : (
            <PhoneMoreList folded={Math.max(0, table.rows.length - PHONE_OPEN_FEATURES)}>
              {/*
                Between the phone and the board's width the table's fixed columns are wider than
                the frame, so it scrolls sideways. The scroller is a named region in the tab
                order, so the keyboard reaches Models, Status and the lock (arrow keys scroll it).
              */}
              <div tabIndex={0} role="region" aria-label="Catalogue table" data-catalogue-scroll="" className="overflow-x-auto rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]">
                <CatalogueTable rows={table.rows} cols={{ stats, timing: served, use }} held={held} viewer={viewer} />
              </div>
            </PhoneMoreList>
          )}
          <div className="flex flex-wrap items-center justify-between gap-4">
            <Pager page={table.page} pages={table.pages} first={table.first} last={table.last} total={table.total} href={(p) => pageHref(query, params, p)} />
          </div>
          <CatalogueFooter stats={stats} timings={timingWords} />
        </section>
      </div>
    </PageFrame>
  )
}
