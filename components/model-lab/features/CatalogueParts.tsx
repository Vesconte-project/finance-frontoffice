import Link from 'next/link'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import AvailTag from '@/components/model-lab/frame/AvailTag'
import BeingBuilt, { BeingBuiltBadge, BeingBuiltCell } from '@/components/ui/BeingBuilt'
import MissingValue from '@/components/ui/MissingValue'
import { boardElement } from '@/lib/model-lab/board-elements'
import { modelsText, pagerPages, rowFamily, timingCell, type CatalogueQuery, type FeatureRow, type SourceTile, PHONE_OPEN_FEATURES } from '@/lib/model-lab/feature-lab'
import { modelCount, type FeatureUseRead } from '@/lib/model-lab/feature-use'
import { VERDICT_WORDS, type FeatureStat, type FeatureStatistics, type Verdict } from '@/lib/model-lab/feature-stats'
import type { FamilyHue } from '@/lib/model-lab/frame'
import { labHref } from '@/lib/model-lab/ia'
import { MISSING_REASON } from '@/lib/missing-value'
import { cn } from '@/lib/utils'
import { phoneFoldAttr } from '@/lib/model-lab/phone-fold'
import { FamilyGlyph, ServedTag, hueOf, type Viewer } from './FeatureLabParts'
import { LinkBar } from './FeatureCharts'

/*
 * The round-3 FeaturesCatalogue board's body: the source tiles with one dot per feature, their
 * key, the catalogue table and its footer. Served (BE-40 catalogue, "Used by") as served;
 * statistics and anything else not served stay in place as "Being built".
 */

/* ---------- source tiles ---------- */

function Dots({ features, held }: { features: readonly FeatureRow[]; held: ReadonlySet<FamilyHue> }) {
  return (
    <span aria-hidden="true" className="flex flex-wrap gap-[3px]" data-dots={features.length}>
      {features.map((f) => (
        <span
          key={f.id}
          title={f.id}
          className={cn('inline-block h-[7px] w-[7px] rounded-full', f.inRuns ? null : 'border border-[var(--text-small)]')}
          style={f.inRuns ? { background: f.base ? 'var(--text)' : hueOf(f.family, held) } : undefined}
        />
      ))}
    </span>
  )
}

const TILE = 'flex w-40 shrink-0 snap-start flex-col gap-2 rounded-md border bg-[var(--surface)] p-3.5 xl:w-auto'

/** The served sources, each a tile of dots; the board's sources the store has no definitions for stay "Being built". */
export function SourceTiles({ tiles, held, viewer, unstored }: { tiles: readonly SourceTile[] | null; held: ReadonlySet<FamilyHue>; viewer: Viewer; unstored: readonly Readonly<{ name: string; what: string }>[] }) {
  if (!tiles) {
    return (
      <BeingBuilt size="block" height={169} label="Sources" headingLevel="h2" element="catalogue.sources">
        Every data source, with one dot for each feature it holds.
      </BeingBuilt>
    )
  }
  // Where runs draw from first, then by size as served; the small sources share one tile.
  const ordered = [...tiles].sort((a, b) => Number(b.inRuns > 0) - Number(a.inRuns > 0))
  const big = ordered.filter((t) => t.definitions >= 10)
  const small = ordered.filter((t) => t.definitions < 10)
  return (
    <section aria-label="Sources" className="flex snap-x gap-2 overflow-x-auto pb-1 xl:grid xl:grid-cols-8 xl:overflow-visible xl:pb-0" {...boardElement('catalogue.sources')}>
      {big.map((t) => {
        const notYet = t.features.filter((f) => !f.inRuns)
        const states = [...new Map(t.features.map((f) => [f.availability.state, f.availability])).values()]
        return (
          <div key={t.id} className={cn(TILE, 'border-[var(--line)]')} data-source-tile={t.id}>
            <span className="flex items-baseline justify-between gap-2">
              <span className="text-sm text-content-primary">{t.name}</span>
              <span className="font-mono text-xl tabular-nums text-content-primary">{t.definitions}</span>
            </span>
            <Dots features={t.features} held={held} />
            <span className="text-xs text-content-muted">{t.inRuns} in runs · {notYet.length} not yet</span>
            <span className="mt-auto flex flex-wrap gap-1">{states.map((s) => <ServedTag key={s.state} availability={s} viewer={viewer} />)}</span>
          </div>
        )
      })}
      {small.length > 0 ? (
        <div className={cn(TILE, 'border-[var(--line)]')} data-source-tile="more">
          <span className="text-sm text-content-primary">More</span>
          <ul className="space-y-1">
            {small.map((t) => (
              <li key={t.id} className="flex items-center justify-between gap-2 text-xs text-content-secondary">
                <span className="truncate">{t.name}</span>
                <span className="font-mono tabular-nums text-content-primary">{t.definitions}</span>
              </li>
            ))}
          </ul>
          <span className="mt-auto"><Dots features={small.flatMap((t) => t.features)} held={held} /></span>
        </div>
      ) : null}
      {unstored.map((u) => (
        <div key={u.name} className={cn(TILE, 'border-dashed border-[var(--line-strong)]')} data-source-tile={u.name} data-being-built="">
          <span className="text-sm text-content-primary">{u.name}</span>
          <span className="text-xs text-content-muted">{u.what}</span>
          <span className="mt-auto"><BeingBuiltBadge /></span>
        </div>
      ))}
    </section>
  )
}

/** The key to the dots and glyphs, in one line, and what the catalogue leaves out. */
export function DotKey({ families, held, stats }: { families: readonly string[]; held: ReadonlySet<FamilyHue>; stats: boolean }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 text-xs text-content-secondary" aria-label="Key to the dots" {...boardElement('catalogue.key')}>
      <span className="flex flex-wrap items-center gap-x-4 gap-y-1">
        <span>One dot per feature</span>
        {[...families, 'Macro'].map((f) => (
          <span key={f} className="inline-flex items-center gap-1.5"><FamilyGlyph family={f} held={held} />{f}</span>
        ))}
        <span className="inline-flex items-center gap-1.5"><span aria-hidden="true" className="h-[7px] w-[7px] rounded-full bg-[var(--text)]" />In runs now</span>
        <span className="inline-flex items-center gap-1.5"><span aria-hidden="true" className="h-[7px] w-[7px] rounded-full border border-[var(--text-small)]" />Not in runs</span>
        {stats ? <span className="inline-flex items-center gap-1.5"><span aria-hidden="true">○</span>Weak link</span> : null}
      </span>
      <span className="inline-flex items-center gap-2">
        Left out: estimates, ownership
        <span className="rounded-md border border-dashed border-[var(--line-strong)] px-2 py-0.5 text-content-muted">Not point-in-time</span>
      </span>
    </div>
  )
}

/* ---------- the table ---------- */

const VERDICT_MARK: Readonly<Record<Verdict, string>> = { candidate: '●', watch: '◐', weak: '○', not_admissible: '✕' }
export function VerdictMark({ verdict }: { verdict: Verdict }) {
  return (
    <span className="inline-flex items-center gap-2 text-sm text-content-primary">
      <span aria-hidden="true" className="w-3 text-center">{VERDICT_MARK[verdict]}</span>
      {VERDICT_WORDS[verdict]}
    </span>
  )
}

function HoldsUp({ ok }: { ok: boolean }) {
  return (
    <span className="inline-flex items-center gap-2 text-sm text-content-primary">
      <span aria-hidden="true" className="inline-flex h-4 w-4 items-center justify-center rounded-full border border-[var(--text-small)] text-xs leading-none">{ok ? '✓' : '✕'}</span>
      {ok ? 'OK' : 'No'}
    </span>
  )
}

function LookAlike({ stat }: { stat: FeatureStat }) {
  if (stat.lookAlike.kind === 'leads') {
    return <span className="inline-flex items-center gap-2 text-sm text-content-primary"><span aria-hidden="true" className="h-2.5 w-2.5 rounded-full border-2 border-[var(--text)]" />Leads {stat.lookAlike.size}</span>
  }
  return (
    <span className="flex min-w-0 flex-col text-sm leading-tight text-content-secondary">
      With
      <Link href={labHref.feature(stat.lookAlike.leader)} className="relative z-10 block truncate font-mono text-content-primary underline underline-offset-2" title={stat.lookAlike.leader}>{stat.lookAlike.leader}</Link>
    </span>
  )
}

function ModelsCell({ read, id }: { read: FeatureUseRead; id: string }) {
  if (read.kind === 'served') {
    const { count, atLeast } = modelCount(read.use, id)
    const unread = read.use.counts?.unread ?? 0
    // A lower bound stays one, zero included: "≥0" when models were not read, never a plain 0.
    const tip = atLeast ? `At least ${count}: ${unread} kept ${unread === 1 ? 'model was' : 'models were'} not read` : undefined
    return <span className="font-mono text-sm tabular-nums text-content-primary" title={tip} aria-label={tip ? `${id}: ${tip}` : undefined} data-models-count={count} data-at-least={atLeast || undefined}>{modelsText({ count, atLeast })}</span>
  }
  if (read.kind === 'failed') return <MissingValue reason={MISSING_REASON.notLoaded} subject={`${id} models`} />
  if (read.kind === 'locked') return <span aria-label={`${id} models: locked`} className="inline-block h-4 w-8 rounded-sm bg-[var(--surface-soft)]" />
  return <BeingBuiltCell subject={`${id} models`} width={84} height={22} />
}

const TH = 'px-2 pb-2 pt-1 text-left text-xs font-normal text-content-muted'
/** A served statistics cell: the parts the unserved `catalogue.statistics` block stands for. */
const STAT_CELL = boardElement('catalogue.stat-cell')
const TD = 'px-2 py-2 align-middle'

export type TableColumns = Readonly<{ stats: FeatureStatistics | null; timing: boolean; use: FeatureUseRead }>

/**
 * The catalogue table: Feature, Link to target (IC), Holds up, Look-alikes, Verdict, Timing,
 * Models, Status. Each row opens the dossier. Columns with nothing served share one "Being built"
 * block down the page's rows, at their final width.
 */
export function CatalogueTable({ rows, cols, held, viewer }: { rows: readonly FeatureRow[]; cols: TableColumns; held: ReadonlySet<FamilyHue>; viewer: Viewer }) {
  const { stats, timing, use } = cols
  // The unserved run of columns, Link to target through Timing: one block, spanning them.
  const span = (stats ? 0 : 4) + (timing ? 0 : 1)
  const spanStart = stats ? 4 : 0
  // The block fills its cell, which the rows size: absolute inside a relative cell, so it is
  // as tall as the rows it stands beside (round-3 board: 12 rows, 720 px).
  const builtClass = 'absolute inset-x-2 inset-y-1.5'
  const built = !stats && !timing
    ? <BeingBuilt size="block" label="Statistics" element="catalogue.statistics" className={builtClass}>How strongly each feature leads returns, if it holds up, its look-alikes, verdict and timing.</BeingBuilt>
    : !stats
      ? <BeingBuilt size="block" label="Statistics" element="catalogue.statistics" className={builtClass}>How strongly each feature leads returns, if it holds up, its look-alikes and verdict.</BeingBuilt>
      : <BeingBuilt size="block" label="Timing" className={builtClass}>When each feature is known, and how many days it waits.</BeingBuilt>
  const heads = ['Link to target (IC)', 'Holds up', 'Look-alikes', 'Verdict', 'Timing']
  return (
    <table className="w-full table-fixed border-collapse" data-catalogue-table="">
      {use.kind === 'locked' ? (
        // The Models column is locked below the internal plan: said once, above the table, where
        // the tag has room, not squeezed into the narrow column's heading (it collided with Status).
        <caption className="hidden caption-top pb-2 text-right md:table-caption">
          <span className="inline-flex items-center gap-2 whitespace-nowrap text-xs text-content-muted">Models <AvailTag tag="Locked · plan" reason={use.reason} className="whitespace-nowrap" /></span>
        </caption>
      ) : null}
      <colgroup>
        <col className="md:w-[15rem]" />
        <col className="hidden w-[9.5rem] md:table-column" />
        <col className="hidden w-[7.5rem] md:table-column" />
        <col className="hidden w-[9.5rem] md:table-column" />
        <col className="hidden w-[8rem] md:table-column" />
        <col className="hidden w-[10rem] md:table-column" />
        <col className="hidden w-[4.5rem] md:table-column" />
        <col className="w-[6.5rem] sm:w-[8.5rem]" />
        <col className="w-6" />
      </colgroup>
      <thead>
        <tr className="border-b border-[var(--line-soft)]">
          <th scope="col" className={TH}>Feature</th>
          {heads.map((h) => (
            <th key={h} scope="col" className={cn(TH, 'hidden md:table-cell')}>{h}</th>
          ))}
          <th scope="col" className={cn(TH, 'hidden text-right md:table-cell')}>
            Models
          </th>
          <th scope="col" className={TH}>Status</th>
          <th scope="col" className={TH}><span className="sr-only">Open</span></th>
        </tr>
      </thead>
      <tbody>
        {rows.map((r, index) => {
          const stat = stats?.features[r.id] ?? null
          const t = timingCell(r.entry)
          const family = rowFamily(r)
          const cells: React.ReactNode[] = [
            <td key="link" className={cn(TD, 'hidden md:table-cell')} {...STAT_CELL}>{stat ? <LinkBar value={stat.link} color={hueOf(r.family, held)} subject={r.id} /> : <MissingValue reason={MISSING_REASON.notScored} subject={`${r.id} link`} />}</td>,
            <td key="holds" className={cn(TD, 'hidden md:table-cell')} {...STAT_CELL}>{stat ? <HoldsUp ok={stat.holdsUp} /> : null}</td>,
            <td key="alike" className={cn(TD, 'hidden md:table-cell')} {...STAT_CELL}>{stat ? <LookAlike stat={stat} /> : null}</td>,
            <td key="verdict" className={cn(TD, 'hidden md:table-cell')} {...STAT_CELL}>{stat ? <VerdictMark verdict={stat.verdict} /> : null}</td>,
            <td key="timing" className={cn(TD, 'hidden md:table-cell')} {...STAT_CELL}>
              {t ? <span className="inline-flex items-center gap-2 whitespace-nowrap text-sm text-content-primary"><span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-[var(--text-small)]" />{t.when}{t.lag ? <span className="font-mono text-content-secondary">{t.lag}</span> : null}</span> : null}
            </td>,
          ]
          const shown = span > 0
            ? [...cells.slice(0, spanStart), index === 0 ? (
                <td key="built" rowSpan={rows.length} colSpan={span} className={cn(TD, 'relative hidden align-top md:table-cell')}>
                  {built}
                </td>
              ) : null, ...cells.slice(spanStart + span)]
            : cells
          return (
            <tr key={r.id} className="relative h-[3.75rem] border-b border-[var(--line-soft)] hover:bg-[var(--surface-soft)]" data-feature-row={r.id} {...phoneFoldAttr(index >= PHONE_OPEN_FEATURES)}>
              <td className={TD}>
                <span className="flex min-w-0 items-start gap-2.5">
                  <span className="mt-1"><FamilyGlyph family={family === 'Always in' ? null : r.family ?? (r.entry?.source === 'macro' ? 'Macro' : null)} held={held} /></span>
                  <span className="flex min-w-0 flex-col gap-0.5">
                    <Link href={labHref.feature(r.id)} className="truncate font-mono text-sm text-content-primary after:absolute after:inset-0 focus-visible:outline-2 focus-visible:outline-[var(--accent)]">{r.id}</Link>
                    {r.entry?.description
                      ? <span className="line-clamp-1 text-xs text-content-muted" title={r.entry.description}>{r.entry.description}</span>
                      : <BeingBuiltCell subject={`${r.id} description`} height={18} className="max-w-[13rem]" />}
                  </span>
                </span>
              </td>
              {shown}
              <td className={cn(TD, 'hidden text-right md:table-cell')}><ModelsCell read={use} id={r.id} /></td>
              <td className={TD}><ServedTag availability={r.availability} viewer={viewer} /></td>
              <td className={cn(TD, 'pl-0 text-content-muted')}><ChevronRight aria-hidden="true" className="h-4 w-4" /></td>
            </tr>
          )
        })}
      </tbody>
    </table>
  )
}

/* ---------- pager and footer ---------- */

/** The address of a page of the table, keeping the reader's filters. */
export function pageHref(query: CatalogueQuery, raw: Readonly<Record<string, string | string[] | undefined>>, page: number): string {
  const next = new URLSearchParams()
  for (const [k, v] of Object.entries(raw)) if (typeof v === 'string' && k !== 'page') next.set(k, v)
  if (page > 1) next.set('page', String(page))
  const q = next.toString()
  return `${labHref.features()}${q ? `?${q}` : ''}`
}

export function Pager({ page, pages, first, last, total, href }: { page: number; pages: number; first: number; last: number; total: number; href: (page: number) => string }) {
  const link = 'inline-flex h-8 min-w-8 items-center justify-center rounded-md px-2 font-mono text-sm tabular-nums text-content-secondary hover:bg-[var(--surface-soft)] focus-visible:outline-2 focus-visible:outline-[var(--accent)]'
  return (
    <nav aria-label="Catalogue pages" className="flex flex-wrap items-center gap-4">
      <span className="font-mono text-sm tabular-nums text-content-secondary" data-catalogue-range="">{`${first}–${last} of ${total}`}</span>
      {pages > 1 ? (
        <span className="flex items-center gap-1">
          {page > 1 ? <Link href={href(page - 1)} className={link} aria-label="Previous page"><ChevronLeft aria-hidden="true" className="h-4 w-4" /></Link> : null}
          {pagerPages(page, pages).map((p, i) => p === 'gap'
            ? <span key={`gap-${i}`} aria-hidden="true" className="px-1 text-content-muted">…</span>
            : <Link key={p} href={href(p)} aria-current={p === page ? 'page' : undefined} className={cn(link, p === page ? 'border border-[var(--text)] text-content-primary' : null)}>{p}</Link>)}
          {page < pages ? <Link href={href(page + 1)} className={link} aria-label="Next page"><ChevronRight aria-hidden="true" className="h-4 w-4" /></Link> : null}
        </span>
      ) : null}
    </nav>
  )
}

const TIMING_MARK: Readonly<Record<string, string>> = { 'At close': '●', 'Market close': '□', Fixed: '△' }

/** The verdict key (with statistics), the timing key (as served), the verdict rule, regime judging and the data's health. */
export function CatalogueFooter({ stats, timings }: { stats: FeatureStatistics | null; timings: readonly string[] }) {
  return (
    <div className="space-y-3 text-xs text-content-secondary" {...boardElement('catalogue.footer')}>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
        {stats ? (
          <span className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <span className="text-content-muted">Verdict</span>
            {(Object.keys(VERDICT_WORDS) as Verdict[]).map((v) => <span key={v} className="inline-flex items-center gap-1.5"><span aria-hidden="true">{VERDICT_MARK[v]}</span>{VERDICT_WORDS[v]}</span>)}
          </span>
        ) : null}
        {timings.length > 0 ? (
          <span className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <span className="text-content-muted">Timing</span>
            {timings.map((t) => <span key={t} className="inline-flex items-center gap-1.5"><span aria-hidden="true">{TIMING_MARK[t] ?? '·'}</span>{t}</span>)}
          </span>
        ) : null}
      </div>
      <div className="flex min-h-[3.75rem] flex-wrap items-center gap-x-6 gap-y-2 border-t border-[var(--line-soft)] pt-3">
        {stats ? (
          <span className="flex items-center gap-3">
            Verdicts judge return prediction
            <span className="font-mono">|link| ≥ {stats.rule.link} · p ≤ {stats.rule.p} · sign ≥ {stats.rule.sign}%</span>
          </span>
        ) : <BeingBuiltCell subject="Verdict rule" width={360} height={24} />}
        <span className="flex items-center gap-2">Regime judging <AvailTag tag="Needs a decision" reason="When a feature works, by market regime." /></span>
        {stats ? (
          <span className="ml-auto font-mono text-content-muted">{stats.health.labelledDays.toLocaleString('en-US')} labelled days · {stats.health.notStationary} not stationary · {stats.health.lookAheadFlags} look-ahead flags</span>
        ) : <span className="ml-auto"><BeingBuiltCell subject="Data health" width={300} height={24} /></span>}
      </div>
    </div>
  )
}
