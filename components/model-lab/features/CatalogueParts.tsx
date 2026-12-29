import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import BeingBuilt, { BeingBuiltCell } from '@/components/ui/BeingBuilt'
import MissingValue from '@/components/ui/MissingValue'
import { boardElement } from '@/lib/model-lab/board-elements'
import { formatMonth } from '@/lib/format-date'
import { groupModels, linkText, reasonWords, type FamilyBlock, type GroupLink, type GroupRow } from '@/lib/model-lab/feature-catalogue'
import { familiesLeftOut, modelsText, type CatalogueView } from '@/lib/model-lab/feature-lab'
import type { FeatureUseRead } from '@/lib/model-lab/feature-use'
import type { FeatureMap, Interval, TableShrinkage } from '@/lib/model-lab/feature-stats'
import type { FamilyHue } from '@/lib/model-lab/frame'
import { labHref } from '@/lib/model-lab/ia'
import { priceName } from '@/lib/model-lab/input-words'
import { MISSING_REASON } from '@/lib/missing-value'
import { cn } from '@/lib/utils'
import { phoneFoldAttr } from '@/lib/model-lab/phone-fold'
import { FamilyGlyph, ServedTag, hueOf, type Viewer } from './FeatureLabParts'

/** Groups a phone opens; the rest sit behind "Show N more" (FV-35). */
export const PHONE_OPEN_GROUPS = 3

/*
 * The catalogue as a group table (design v2 §3.1, F0 board, ENG-585): the trust line, one row per
 * look-alike group in a fixed family order, and, when the evidence for a target is served, the
 * measured link beside the corrected one with its range, the smallest detectable effect and the two
 * noise references. A number the platform does not serve is "Being built" or the engine's reason.
 */

/* ---------- trust line ---------- */

/** `words`: the value is a list of names, not a figure. It wraps, so no name is cut. */
function Tile({ label, value, sub, words = false }: { label: string; value: React.ReactNode; sub: React.ReactNode; words?: boolean }) {
  return (
    <div className="flex min-w-0 flex-col gap-1 px-4 py-3">
      <span className="text-xs text-content-muted">{label}</span>
      <span className={words ? 'text-sm text-content-primary' : 'truncate font-mono text-lg tabular-nums text-content-primary'}>{value}</span>
      <span className="truncate text-xs text-content-secondary">{sub}</span>
    </div>
  )
}

/** The trust line: stocks per date, the months read, the groups, the unseen months and the prices read. */
export function TrustLine({ map }: { map: FeatureMap | null }) {
  if (!map) {
    return (
      <BeingBuilt size="block" height={86} label="Trust line" headingLevel="h2" element="catalogue.trust">
        Stocks per date, months read and what stays unseen.
      </BeingBuilt>
    )
  }
  const t = map.trustLine
  const inputs = new Set(map.groups.flatMap((g) => g.members.map((m) => m.feature))).size
  const from = formatMonth(t.firstSessionUsed)
  const to = formatMonth(t.lastSessionUsed)
  return (
    <section aria-label="Trust line" className="grid grid-cols-2 divide-[var(--line-soft)] rounded-md border border-[var(--line)] bg-[var(--surface)] sm:grid-cols-3 lg:grid-cols-5 lg:divide-x" {...boardElement('catalogue.trust')}>
      <Tile label="Stocks per date" value={t.medianStocksPerDate ?? <MissingValue reason={MISSING_REASON.notKnown} subject="Stocks per date" />} sub="median" />
      <Tile label="Evidence" value={`${t.nMonthsUsed} months`} sub={from && to ? `${from} – ${to}` : `${t.nSessionsUsed} dates`} />
      <Tile label="Groups" value={map.groups.length} sub={`from ${inputs} inputs`} />
      <Tile label="Unseen" value={`${map.darkWindowMonths} months`} sub="kept for testing models" />
      <Tile words label="Prices read" value={map.priceReads.map((p) => priceName(p.column)).join(' · ') || 'None'} sub={map.priceReads.length > 0 ? 'basis not verified' : 'label-free'} />
    </section>
  )
}

/* ---------- the link chart ---------- */

export const CHART_WIDTH = 200

/** The symmetric scale the rows share: their ranges and bands, rounded up to 0.02, never under 0.04. */
export function chartScale(links: readonly (GroupLink | null)[]): number {
  const ends = links.flatMap((l) => (l ? [l.interval, l.zeroBand, l.shiftBand].flatMap((iv) => (iv ? [iv.low, iv.high] : [])).concat([l.measured, l.corrected].filter((v): v is number => v !== null)) : []))
  const max = ends.reduce((m, v) => Math.max(m, Math.abs(v)), 0)
  return Math.max(0.04, Math.ceil(max / 0.02) * 0.02)
}

/** One row's link on the shared scale: the shift band shaded, the zero band as dotted ticks, the range, the corrected dot and the measured ring. */
export function LinkChart({ link, scale, color, subject, width = CHART_WIDTH }: { link: GroupLink; scale: number; color: string; subject: string; width?: number }) {
  const h = 24
  const x = (v: number) => Math.max(2, Math.min(width - 2, ((v + scale) / (2 * scale)) * width))
  const band = (iv: Interval | null) => (iv ? { x: x(iv.low), w: Math.max(1, x(iv.high) - x(iv.low)) } : null)
  const shift = band(link.shiftBand)
  const range = link.interval
  const label = [
    `${subject}:`,
    link.corrected !== null ? `corrected ${linkText(link.corrected)}` : 'corrected not served',
    range ? `range ${linkText(range.low)} to ${linkText(range.high)}` : null,
    link.measured !== null ? `measured ${linkText(link.measured)}` : null,
  ].filter(Boolean).join(' ')
  return (
    <svg role="img" aria-label={label} width={width} height={h} viewBox={`0 0 ${width} ${h}`} className="block max-w-full overflow-visible" data-link-chart="">
      {shift ? <rect x={shift.x} y={3} width={shift.w} height={h - 6} rx={2} fill="var(--line-strong)" opacity={0.45} data-shift-band="" /> : null}
      <line x1={x(0)} x2={x(0)} y1={1} y2={h - 1} stroke="var(--text-small)" strokeWidth={1} />
      {link.zeroBand ? [link.zeroBand.low, link.zeroBand.high].map((v, i) => <line key={i} x1={x(v)} x2={x(v)} y1={4} y2={h - 4} stroke="var(--text-muted)" strokeWidth={1.5} strokeDasharray="1.5 2.5" data-zero-band="" />) : null}
      {range ? <line x1={x(range.low)} x2={x(range.high)} y1={h / 2} y2={h / 2} stroke={color} strokeWidth={2.5} strokeLinecap="round" /> : null}
      {link.corrected !== null ? <circle cx={x(link.corrected)} cy={h / 2} r={3.5} fill={color} /> : null}
      {link.measured !== null ? <circle cx={x(link.measured)} cy={h / 2} r={3.5} fill="var(--surface)" stroke="var(--text)" strokeWidth={1.5} data-measured="" /> : null}
    </svg>
  )
}

/** The chart's scale, as its column header draws it: both ends and zero, inside the column. */
function ScaleHead({ scale }: { scale: number }) {
  const end = linkText(scale).replace(/0+$/, '').replace(/\.$/, '')
  return (
    <span aria-hidden="true" className="mt-1 flex justify-between font-mono text-xs text-content-muted" style={{ width: CHART_WIDTH }}>
      <span>{end.replace('+', '−')}</span><span>0</span><span>{end}</span>
    </span>
  )
}

/** The key to the chart's marks, said once above the table. `marked`: a row carries "Stands apart". */
export function LinkKey({ shifts, horizon, marked }: { shifts: number | null; horizon: number; marked: boolean }) {
  const item = 'inline-flex items-center gap-1.5'
  return (
    <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-content-secondary" aria-label="Key to the link chart" data-link-key="">
      <span className={item}><span aria-hidden="true" className="inline-flex items-center"><span className="h-0.5 w-3 bg-[var(--text)]" /><span className="h-2 w-2 rounded-full bg-[var(--text)]" /><span className="h-0.5 w-3 bg-[var(--text)]" /></span>Corrected, range about 80–90%, less for the strongest and the marked groups</span>
      <span className={item}><span aria-hidden="true" className="h-2.5 w-2.5 rounded-full border-[1.5px] border-[var(--text)]" />Measured</span>
      {shifts ? <span className={item}><span aria-hidden="true" className="h-3 w-4 rounded-sm bg-[var(--line-strong)] opacity-60" />Timing scrambled, about {shifts} shifts</span> : null}
      <span className={item}><span aria-hidden="true" className="font-mono leading-none text-content-muted">⋮ ⋮</span>Noise around zero</span>
      {marked ? <span className={item} data-stands-apart-key=""><span className="shrink-0 rounded-sm border border-[var(--line)] px-1.5">Stands apart</span>Chance alone marks a group in at most about 1 table of 10</span> : null}
      <span className="font-mono text-content-muted">{horizon} days ahead</span>
    </div>
  )
}

/** The one statement the engine makes of every family together: whether its groups differ from each other. */
export function ToldApart({ table }: { table: TableShrinkage }) {
  if (!table.cannotBeToldApart) return null
  const bound = table.withinFamilySpreadUpperBound
  return (
    <p className="text-xs text-content-secondary" data-told-apart="no">
      Groups of the same family cannot be told apart
      {bound !== null ? <>: the spread between them is below <span className="font-mono">{size(bound)}</span> (90% bound, all families taken together)</> : null}.
      {table.pooled ? <> All groups together <span className="font-mono">{linkText(table.pooled.value)}</span>.</> : null}
    </p>
  )
}

/* ---------- the group table ---------- */

const TH = 'px-2 pb-2 pt-1 text-left align-bottom text-xs font-normal text-content-muted'
const TD = 'px-2 py-2 align-middle'
const NUM = 'font-mono text-sm tabular-nums text-content-primary'

const pct = (v: number) => `${Math.round(v * 100)}%`
const two = (v: number) => v.toFixed(2)
/** The smallest detectable effect and a spread are sizes: no sign. */
const size = (v: number) => Math.abs(v).toFixed(3)

function ModelsCell({ read, row }: { read: FeatureUseRead; row: GroupRow }) {
  const subject = `${row.leader} models`
  if (read.kind === 'served') {
    const used = groupModels(read.use, row.inputs.map((i) => i.feature))
    return <span className={NUM} data-models-count={used.count} data-at-least={used.atLeast || undefined}>{modelsText(used)}</span>
  }
  if (read.kind === 'failed') return <MissingValue reason={MISSING_REASON.notLoaded} subject={subject} />
  if (read.kind === 'locked') return <span aria-label={`${subject}: locked`} className="inline-block h-4 w-8 rounded-sm bg-[var(--surface-soft)]" />
  return <BeingBuiltCell subject={subject} width={40} height={18} />
}

/** A group's name, its other inputs ("with …") and its marks; the leader opens the dossier. */
function GroupCell({ row, held }: { row: GroupRow; held: ReadonlySet<FamilyHue> }) {
  const others = row.inputs.filter((i) => !i.leader)
  const same = row.inputs.flatMap((i) => i.sameAs.map((s) => [i.feature, s] as const))
  return (
    <span className="flex min-w-0 items-start gap-2.5">
      <span className="mt-1"><FamilyGlyph family={row.family} held={held} /></span>
      <span className="flex min-w-0 flex-col gap-0.5">
        <span className="flex min-w-0 items-center gap-2">
          <Link href={labHref.feature(row.leader)} className="truncate font-mono text-sm text-content-primary after:absolute after:inset-0 focus-visible:outline-2 focus-visible:outline-[var(--accent)]">{row.leader}</Link>
          {row.link?.standsApart ? <span className="shrink-0 rounded-sm border border-[var(--line)] px-1.5 text-xs text-content-secondary">Stands apart</span> : null}
        </span>
        {others.length > 0 ? <span className="truncate font-mono text-xs text-content-muted" title={others.map((i) => i.feature).join(', ')}>with {others.map((i) => i.feature).join(', ')}</span> : null}
        {same.length > 0 ? <span className="truncate text-xs text-content-muted" title={same.map(([a, b]) => `${a} = ${b}`).join(', ')}>Same as: <span className="font-mono">{same.map(([a, b]) => `${a} = ${b}`).join(', ')}</span></span> : null}
      </span>
    </span>
  )
}

function ChecksCell({ row }: { row: GroupRow }) {
  if (row.checks.evaluated === 0) return <MissingValue reason={MISSING_REASON.notTested} subject={`${row.leader} checks`} />
  const failed = row.checks.failed.length > 0
  return (
    <span className="inline-flex items-center gap-1.5 text-sm text-content-primary" title={failed ? `Failed: ${row.checks.failed.join(', ')}` : 'Return-free checks'}>
      <span aria-hidden="true" className="inline-flex h-4 w-4 items-center justify-center rounded-full border border-[var(--text-small)] text-xs leading-none">{failed ? '✕' : '✓'}</span>
      <span className="font-mono tabular-nums">{row.checks.passed} of {row.checks.evaluated}</span>
    </span>
  )
}

/** A link value, or the engine's reason it is missing. */
function Value({ v, subject, reason }: { v: number | null; subject: string; reason: string | null }) {
  return v !== null ? <span className={NUM}>{linkText(v)}</span> : <MissingValue reason={MISSING_REASON.notCalculated} subject={subject} detail={reasonWords(reason)} />
}

/** The four link cells of a row with its evidence served; "Not admissible" or the engine's reason otherwise. */
function linkCells(row: GroupRow, scale: number, color: string): React.ReactNode[] {
  const link = row.link
  if (!link) {
    return [<td key="links" colSpan={4} className={cn(TD, 'hidden md:table-cell')}><MissingValue reason={MISSING_REASON.notCalculated} subject={`${row.leader} link`} detail="Not in this target's evidence" /></td>]
  }
  if (link.notAdmissible.length > 0) {
    return [<td key="links" colSpan={4} className={cn(TD, 'hidden text-sm text-content-primary md:table-cell')}>Not admissible <span className="text-content-muted">· {link.notAdmissible.join(', ')}</span></td>]
  }
  return [
    <td key="measured" className={cn(TD, 'hidden text-right md:table-cell')}><Value v={link.measured} subject={`${row.leader} measured`} reason={link.reasons.measured} /></td>,
    <td key="corrected" className={cn(TD, 'hidden text-right md:table-cell')}><Value v={link.corrected} subject={`${row.leader} corrected`} reason={link.reasons.corrected} /></td>,
    <td key="chart" className={cn(TD, 'hidden md:table-cell')}><LinkChart link={link} scale={scale} color={color} subject={row.leader} /></td>,
    <td key="blind" className={cn(TD, 'hidden text-right md:table-cell')}>{link.detectable !== null ? <span className={NUM}>{size(link.detectable)}</span> : <Value v={null} subject={`${row.leader} blind below`} reason={link.reasons.detectable} />}</td>,
  ]
}

/** A phone's re-laid row: the same facts under the name, never dropped. */
function PhoneFacts({ row, scale, color, links }: { row: GroupRow; scale: number; color: string; links: LinkState }) {
  const link = row.link
  return (
    <span className="mt-1.5 flex flex-col gap-1.5 pl-6 md:hidden" data-phone-facts="">
      <span className="flex flex-wrap gap-x-3 gap-y-0.5 font-mono text-xs tabular-nums text-content-secondary">
        <span>Alike {row.leastAlike !== null ? two(row.leastAlike) : 'alone'}</span>
        <span>Health {row.health !== null ? pct(row.health) : '…'}</span>
        <span>Checks {row.checks.passed}/{row.checks.evaluated}</span>
      </span>
      {links === 'served' && link && link.notAdmissible.length === 0 ? (
        <span className="flex flex-wrap items-center gap-x-3 gap-y-0.5 font-mono text-xs tabular-nums text-content-secondary">
          <span>{link.measured !== null ? linkText(link.measured) : reasonWords(link.reasons.measured)} → <span className="text-content-primary">{link.corrected !== null ? linkText(link.corrected) : reasonWords(link.reasons.corrected)}</span></span>
          <LinkChart link={link} scale={scale} color={color} subject={row.leader} width={120} />
          <span>Blind {link.detectable !== null ? size(link.detectable) : reasonWords(link.reasons.detectable)}</span>
        </span>
      ) : links === 'served' && link ? <span className="text-xs text-content-primary">Not admissible · {link.notAdmissible.join(', ')}</span> : links === 'built' ? <BeingBuiltCell subject={`${row.leader} link`} width={160} height={18} /> : null}
    </span>
  )
}

/** Where the link columns stand: served, being built, or a refused or failed read (whose PromptPanel the page draws). */
export type LinkState = 'served' | 'built' | 'locked' | 'failed'
export type LinkColumns =
  | Readonly<{ kind: 'served'; scale: number; horizon: number }>
  | Readonly<{ kind: 'built'; state: Exclude<LinkState, 'served'>; block: React.ReactNode }>

/**
 * The group table. Group and its inputs, least alike, data health and checks come from the map;
 * Measured, Corrected, the link chart and Blind below from the target's evidence, or one "Being built"
 * block down the rows while it is not served.
 */
export function GroupTable({ blocks, links, use, held, target }: { blocks: readonly FamilyBlock[]; links: LinkColumns; use: FeatureUseRead; held: ReadonlySet<FamilyHue>; target: string }) {
  const total = blocks.reduce((n, b) => n + b.rows.length + (b.family ? 1 : 0), 0)
  // The block sits in the first row drawn and spans every row below it; the phone folds rows past the first few.
  const firstKey = blocks[0] ? (blocks[0].family ? `family-${blocks[0].family}` : blocks[0].rows[0]?.id) : null
  const offsets = blocks.map((_, i) => blocks.slice(0, i).reduce((n, b) => n + b.rows.length, 0))
  const builtCell = (key: string) => (links.kind === 'built' && key === firstKey
    ? <td key="built" rowSpan={total} colSpan={4} className={cn(TD, 'relative hidden min-h-24 align-top md:table-cell')}>{links.block}</td>
    : null)
  const served = links.kind === 'served'
  return (
    <table className="w-full border-collapse md:table-fixed" data-catalogue-table="" data-links={links.kind}>
      <colgroup>
        <col className="md:w-[17rem]" />
        <col className="hidden w-[4.5rem] md:table-column" />
        <col className="hidden w-[4.5rem] md:table-column" />
        <col className="hidden w-[5.5rem] md:table-column" />
        <col className="hidden w-[5.5rem] md:table-column" />
        <col className="hidden w-[5.5rem] md:table-column" />
        <col className="hidden md:table-column" style={{ width: CHART_WIDTH + 16 }} />
        <col className="hidden w-[5.5rem] md:table-column" />
        <col className="w-[4rem]" />
        <col className="w-6" />
      </colgroup>
      <thead>
        <tr className="border-b border-[var(--line-soft)]">
          <th scope="col" className={TH}>Group and its inputs</th>
          <th scope="col" className={cn(TH, 'hidden text-right md:table-cell')}>Least alike</th>
          <th scope="col" className={cn(TH, 'hidden text-right md:table-cell')}>Health</th>
          <th scope="col" className={cn(TH, 'hidden md:table-cell')}>Checks</th>
          {served ? (
            <>
              <th scope="col" className={cn(TH, 'hidden text-right md:table-cell')}>Measured</th>
              <th scope="col" className={cn(TH, 'hidden text-right md:table-cell')}>Corrected</th>
              <th scope="col" className={cn(TH, 'hidden md:table-cell')}>Link to {target}<ScaleHead scale={links.scale} /></th>
              <th scope="col" className={cn(TH, 'hidden text-right md:table-cell')}>Blind below</th>
            </>
          ) : <th scope="col" colSpan={4} className={cn(TH, 'hidden md:table-cell')}>Link to {target}</th>}
          <th scope="col" className={cn(TH, 'text-right')}>Models</th>
          <th scope="col" className={TH}><span className="sr-only">Open</span></th>
        </tr>
      </thead>
      <tbody>
        {blocks.map((b, bi) => [
          b.family ? (
            <tr key={`family-${b.family}`} className="border-b border-[var(--line-soft)]" data-family-row={b.family} {...phoneFoldAttr(offsets[bi] >= PHONE_OPEN_GROUPS)}>
              <td colSpan={4} className={cn(TD, 'pt-3')}>
                <span className="inline-flex items-center gap-2 text-sm text-content-primary">
                  <FamilyGlyph family={b.family} held={held} />{b.family}
                  <span className="font-mono text-xs text-content-muted">{b.rows.length} {b.rows.length === 1 ? 'group' : 'groups'} · A to Z</span>
                </span>
              </td>
              {links.kind === 'built' ? builtCell(`family-${b.family}`) : <td colSpan={4} className="hidden md:table-cell" />}
              <td colSpan={2} />
            </tr>
          ) : null,
          ...b.rows.map((r, ri) => {
            const color = hueOf(r.family, held)
            return (
              <tr key={r.id} className="relative border-b border-[var(--line-soft)] hover:bg-[var(--surface-soft)]" data-feature-row={r.id} {...phoneFoldAttr(offsets[bi] + ri >= PHONE_OPEN_GROUPS)} {...boardElement('catalogue.group-row')}>
                <td className={TD}>
                  <GroupCell row={r} held={held} />
                  <PhoneFacts row={r} scale={served ? links.scale : 0.04} color={color} links={links.kind === 'served' ? 'served' : links.state} />
                </td>
                <td className={cn(TD, 'hidden text-right md:table-cell')}><span className={NUM}>{r.leastAlike !== null ? two(r.leastAlike) : <span className="text-content-muted">alone</span>}</span></td>
                <td className={cn(TD, 'hidden text-right md:table-cell')}>{r.health !== null ? <span className={NUM}>{pct(r.health)}</span> : <MissingValue reason={MISSING_REASON.notKnown} subject={`${r.leader} health`} />}</td>
                <td className={cn(TD, 'hidden md:table-cell')}><ChecksCell row={r} /></td>
                {served ? linkCells(r, links.scale, color) : builtCell(r.id)}
                <td className={cn(TD, 'text-right')}><ModelsCell read={use} row={r} /></td>
                <td className={cn(TD, 'pl-0 text-content-muted')}><ChevronRight aria-hidden="true" className="h-4 w-4" /></td>
              </tr>
            )
          }),
        ])}
      </tbody>
    </table>
  )
}

/* ---------- footer ---------- */

/** Market series, the served families the catalogue leaves out, and the price columns the map reads with their caveat. */
export function CatalogueFooter({ map, view, viewer }: { map: FeatureMap | null; view: CatalogueView; viewer: Viewer }) {
  const market = map ? map.features.filter((f) => f.role === 'market_series').map((f) => f.feature) : []
  const leftOut = familiesLeftOut(view, new Set(map?.groups.map((g) => g.family)))
  if (market.length + leftOut.length + (map?.priceReads.length ?? 0) === 0) return null
  return (
    <div className="space-y-2 border-t border-[var(--line-soft)] pt-3 text-xs text-content-secondary" {...boardElement('catalogue.footer')}>
      {market.length > 0 ? (
        <p className="flex flex-wrap items-center gap-x-3 gap-y-1" data-market-series="">
          <span className="text-content-primary">Market series {market.length}</span>
          <span className="font-mono text-content-muted">{market.join(', ')}</span>
          <span>Same for every stock: no link to measure</span>
        </p>
      ) : null}
      {leftOut.length > 0 ? (
        <p className="flex flex-wrap items-center gap-x-3 gap-y-1" data-left-out="">
          Left out
          {leftOut.map((g) => (
            <span key={g.id} className="inline-flex items-center gap-1.5"><span className="text-content-primary">{g.id}</span><ServedTag availability={g.availability} viewer={viewer} /></span>
          ))}
        </p>
      ) : null}
      {map && map.priceReads.length > 0 ? (
        <ul className="space-y-1" aria-label="Prices read">
          {map.priceReads.map((p) => (
            <li key={p.column}>
              <details className="group">
                <summary className="cursor-pointer list-none text-content-secondary"><span className="text-content-primary">{priceName(p.column)}</span> read for {p.readFor.join(', ').replace(/_/g, ' ')} <span className="underline underline-offset-2">Caveat</span></summary>
                <p className="mt-1 max-w-3xl text-content-muted" data-price-caveat={p.column}>{p.caveat}</p>
              </details>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  )
}

