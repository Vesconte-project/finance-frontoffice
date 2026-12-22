import type { ReactNode } from 'react'
import Link from 'next/link'
import { ArrowRight, CircleAlert, Hourglass, Lock, Star, TriangleAlert, type LucideIcon } from 'lucide-react'
import type { PromptStatus, PromptSurface } from '@/lib/state-copy'
import styles from './PromptPanel.module.css'

export type { PromptStatus, PromptSurface } from '@/lib/state-copy'

/*
 * The only way to draw an invite, locked, error or empty state.
 *
 * Each status has its own signature — colour, glyph, constellation and motion —
 * so it can be told apart at a glance, before any copy is read; the status
 * label carries the same meaning in words, so colour is never the only cue.
 *
 * - `invite`: something an account unlocks. Accent, a star, a connected field.
 * - `locked`: a paid feature. Accent, a lock, a quieter field.
 * - `error`: something went wrong. The negative token, a warning glyph that
 *   shakes once, and a field whose edges are broken.
 * - `empty`: nothing is wrong, there is just nothing yet. Neutral grey, an
 *   hourglass, and nodes that are not yet connected.
 * - `warning`: the block is there, but a check on it does not hold. Ink, a
 *   circled mark that settles once, and a field whose one edge is cut. Not red:
 *   nothing failed to load and nothing is a loss. Inline only.
 *
 * The surface follows the trigger (`docs/design/design-system.md`, "States"):
 * `dialog` inside `Dialog` right after an action, `page` when the route has
 * nothing to show, `inline` in place of the one block that could not render,
 * `overlay` over a blurred, made-up picture of the block a plan unlocks.
 * Every surface draws the constellation: the full header on dialog, page and
 * overlay, a compact band on inline. Its words come from `lib/state-copy.ts`.
 */

const GLYPHS: Record<PromptStatus, LucideIcon> = {
  invite: Star,
  locked: Lock,
  error: TriangleAlert,
  empty: Hourglass,
  warning: CircleAlert,
}

const HEADINGS: Record<PromptSurface, 'h1' | 'h2' | 'h3'> = {
  dialog: 'h2',
  page: 'h1',
  inline: 'h3',
  overlay: 'h3',
}

/** One part of a weighed result, drawn as a star of the panel's constellation. */
export type PromptMeasure = {
  label: string
  /** "40%", or null for a part without a fixed weight: its star shows the icon instead. */
  weight: string | null
  icon: LucideIcon
}

type PromptPanelProps = {
  /** Defaults to `dialog`, the surface the panel was first built for. */
  surface?: PromptSurface
  status: PromptStatus
  /** The category in one or two words, shown as the status label: "Error", "Pro feature"… */
  statusLabel: string
  title: ReactNode
  titleId?: string
  /** At most one short sentence. Leave it out when the title says enough. */
  description?: ReactNode
  descriptionId?: string
  /** The ticker named beside the status glyph (dialog and page). */
  ticker?: string
  /** On a page without a ticker, the section named beside the glyph: "Watchlist". */
  section?: string
  /** Optional numbered points, in reading order: invite and locked only. */
  points?: readonly ReactNode[]
  note?: ReactNode
  /** An error's reference, in small print under the actions. */
  reference?: string
  actions: ReactNode
  /**
   * 2–5 words shown instead of the status, title and description when the panel's own
   * width is under 17.5rem (the small form, decided here for every surface, never per page).
   */
  short?: ReactNode
  /** Overrides the surface's heading level (dialog h2, page h1, inline and overlay h3). */
  headingLevel?: 'h1' | 'h2' | 'h3'
  /**
   * `inline` only: one compact line (a small constellation, the label and title, the
   * description, the action), for a warning that sits above the block it concerns.
   */
  compact?: boolean
  /**
   * Compact inline only: `down` draws the warning's left edge and label in the loss colour, for
   * a warning that blocks an action (the Checks guard warning, C2 boards).
   */
  edge?: 'down'
  /**
   * `overlay` only: the made-up picture of the locked block, drawn blurred and dimmed
   * behind the panel. It must be static and fake, built in the browser (as
   * `components/picks/RankingPreview.tsx` is), never the gated data: the panel hides
   * nothing, so nothing real may sit under it. Hidden from assistive technology and
   * inert; the panel is the block's accessible content.
   */
  preview?: ReactNode
  /**
   * `overlay` only: exactly three parts of the locked result. The constellation then says what
   * it is made of: one star per part, its area in proportion to the weight (FV-91, FV-92).
   */
  measures?: readonly PromptMeasure[]
  /** One row at the foot of the panel: what the reader can open for free instead (FV-89). */
  offer?: { label: string; title: string; href: string; analyticsId?: string }
}

/*
 * Decorative constellation in the homepage's language. It implies no
 * relationship data — no neighbour is named — and changes with the status.
 *
 * Two layouts of the same field: the header of dialog, page and overlay, and a
 * long, low band for inline, wide enough that a narrow block shows its middle
 * and a wide one (up to about 1100 px) draws it whole, without cropping a node.
 */
type Node = { x: number; y: number; r: number; accent?: boolean }
type Field = {
  width: number
  height: number
  center: { x: number; y: number }
  /** Edges begin outside the glyph so they read as leaving it. */
  clearance: number
  neighbours: readonly Node[]
  outer: readonly (Node & { from: number })[]
  dust: readonly (readonly [number, number])[]
}

const HEADER: Field = {
  width: 400,
  height: 132,
  center: { x: 200, y: 64 },
  clearance: 30,
  neighbours: [
    { x: 92, y: 30, r: 3, accent: true },
    { x: 128, y: 100, r: 2.4 },
    { x: 286, y: 28, r: 3.2 },
    { x: 318, y: 94, r: 2.6, accent: true },
    { x: 246, y: 114, r: 2.2 },
  ],
  outer: [
    { x: 150, y: 16, r: 1.8, from: 0 },
    { x: 362, y: 54, r: 2, from: 2 },
    { x: 46, y: 82, r: 2, from: 1 },
    { x: 372, y: 118, r: 1.6, from: 3 },
  ],
  dust: [
    [22, 24], [64, 120], [176, 120], [226, 12], [340, 18], [392, 86], [12, 58], [270, 70],
  ],
}

const BAND: Field = {
  width: 960,
  height: 72,
  center: { x: 480, y: 36 },
  clearance: 22,
  neighbours: [
    { x: 406, y: 20, r: 2.6, accent: true },
    { x: 424, y: 54, r: 2.2 },
    { x: 554, y: 18, r: 2.8 },
    { x: 566, y: 54, r: 2.4, accent: true },
    { x: 334, y: 40, r: 2.2 },
    { x: 636, y: 36, r: 2 },
  ],
  outer: [
    { x: 356, y: 16, r: 1.6, from: 0 },
    { x: 270, y: 30, r: 1.8, from: 4 },
    { x: 710, y: 22, r: 1.8, from: 5 },
    { x: 680, y: 56, r: 1.6, from: 3 },
    { x: 216, y: 50, r: 1.4, from: 4 },
    { x: 760, y: 46, r: 1.4, from: 5 },
    { x: 132, y: 26, r: 1.6, from: 4 },
    { x: 846, y: 30, r: 1.6, from: 5 },
  ],
  dust: [
    [24, 22], [70, 58], [120, 12], [178, 62], [240, 12], [300, 62], [456, 10], [514, 62],
    [602, 12], [656, 62], [732, 10], [792, 62], [880, 14], [936, 50], [20, 44], [906, 36],
  ],
}

/**
 * The compact inline line (`compact`): the same constellation, drawn small in a 56 × 44 box
 * left of the words, around the status glyph. For a warning read on one line above the block
 * it concerns (the Checks tally's guard warning, FV-41).
 */
const LINE: Field = {
  width: 56,
  height: 44,
  center: { x: 28, y: 22 },
  clearance: 13,
  neighbours: [
    { x: 8, y: 9, r: 1.8, accent: true },
    { x: 49, y: 10, r: 1.6 },
    { x: 46, y: 37, r: 1.8, accent: true },
    { x: 9, y: 36, r: 1.4 },
  ],
  outer: [],
  dust: [[28, 3], [28, 42], [2, 22], [54, 24]],
}

function edgeStart(field: Pick<Field, 'center' | 'clearance'>, to: { x: number; y: number }) {
  const { center, clearance } = field
  const dx = to.x - center.x
  const dy = to.y - center.y
  const length = Math.hypot(dx, dy)
  return { x: center.x + (dx / length) * clearance, y: center.y + (dy / length) * clearance }
}

/** Where an edge stops when the field is drawn broken. */
function edgeEnd(from: { x: number; y: number }, to: { x: number; y: number }, index: number, broken: boolean | 'one') {
  if (!broken || (broken === 'one' ? index !== 1 : index % 2 === 0)) return to
  const reach = 0.5
  return { x: from.x + (to.x - from.x) * reach, y: from.y + (to.y - from.y) * reach }
}

function Constellation({ status, field }: { status: PromptStatus; field: Field }) {
  // An error breaks every other edge; a warning cuts one, the rest still hold.
  const broken = status === 'error' ? true : status === 'warning' ? 'one' : false
  // Nothing connected yet: an empty prompt draws its nodes without edges.
  const connected = status !== 'empty'
  const { neighbours, outer, dust } = field

  return (
    <svg
      className={styles.constellation}
      viewBox={`0 0 ${field.width} ${field.height}`}
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
      data-prompt-constellation=""
    >
      {dust.map(([x, y], index) => (
        <circle key={`dust-${index}`} className={styles.dust} cx={x} cy={y} r={1} style={{ ['--i' as never]: index }} />
      ))}
      {connected
        ? neighbours.map((node, index) => {
            const start = edgeStart(field, node)
            const end = edgeEnd(start, node, index, broken)
            return (
              <line
                key={`edge-${index}`}
                className={styles.edge}
                x1={start.x}
                y1={start.y}
                x2={end.x}
                y2={end.y}
                pathLength={1}
                style={{ ['--i' as never]: index }}
              />
            )
          })
        : null}
      {connected
        ? outer.map((node, index) => {
            const from = neighbours[node.from]!
            const end = edgeEnd(from, node, index + 1, broken)
            return (
              <line
                key={`outer-edge-${index}`}
                className={styles.edgeFaint}
                x1={from.x}
                y1={from.y}
                x2={end.x}
                y2={end.y}
                pathLength={1}
                style={{ ['--i' as never]: index + neighbours.length }}
              />
            )
          })
        : null}
      {[...neighbours, ...outer].map((node, index) => (
        <circle
          key={`node-${index}`}
          className={node.accent ? styles.nodeAccent : styles.node}
          cx={node.x}
          cy={node.y}
          r={node.r}
          style={{ ['--i' as never]: index }}
        />
      ))}
    </svg>
  )
}

/*
 * The weighed constellation, in three shapes of the same figure: the overlay's own width, a
 * phone's, and beside the words on a phone on its side. CSS shows one of them.
 */
type Weighed = {
  width: number
  height: number
  center: { x: number; y: number }
  clearance: number
  /** Star radius per square root of a percent. */
  scale: number
  label: number
  figure: number
  stars: readonly [Point, Point, Point]
  outer: readonly (Node & { from: number })[]
  dust: readonly (readonly [number, number])[]
}
type Point = { x: number; y: number }

const WEIGHED: Record<'wide' | 'narrow' | 'side', Weighed> = {
  wide: {
    width: 432, height: 212, center: { x: 216, y: 64 }, clearance: 30, scale: 4.9, label: 13.5, figure: 16,
    stars: [{ x: 84, y: 96 }, { x: 348, y: 88 }, { x: 216, y: 166 }],
    outer: [
      { x: 132, y: 34, r: 1.8, from: 0 }, { x: 30, y: 58, r: 1.8, from: 0 }, { x: 404, y: 52, r: 2, from: 1 },
      { x: 302, y: 40, r: 1.6, from: 1 }, { x: 272, y: 196, r: 1.6, from: 2 }, { x: 160, y: 196, r: 1.8, from: 2 },
    ],
    dust: [[24, 28], [62, 30], [150, 24], [290, 22], [404, 30], [410, 160], [24, 170], [140, 196], [300, 190]],
  },
  narrow: {
    width: 318, height: 150, center: { x: 159, y: 42 }, clearance: 26, scale: 4.1, label: 13, figure: 14,
    stars: [{ x: 63, y: 60 }, { x: 259, y: 55 }, { x: 159, y: 120 }],
    outer: [
      { x: 98, y: 20, r: 1.6, from: 0 }, { x: 16, y: 34, r: 1.6, from: 0 }, { x: 302, y: 24, r: 1.8, from: 1 },
      { x: 222, y: 18, r: 1.5, from: 1 }, { x: 206, y: 146, r: 1.5, from: 2 }, { x: 112, y: 144, r: 1.6, from: 2 },
    ],
    dust: [[20, 14], [126, 12], [190, 10], [306, 120], [14, 136], [84, 140], [286, 142]],
  },
  side: {
    width: 236, height: 212, center: { x: 118, y: 42 }, clearance: 26, scale: 4, label: 13, figure: 14,
    stars: [{ x: 54, y: 96 }, { x: 186, y: 90 }, { x: 118, y: 172 }],
    outer: [
      { x: 34, y: 40, r: 1.6, from: 0 }, { x: 14, y: 66, r: 1.6, from: 0 }, { x: 216, y: 50, r: 1.8, from: 1 },
      { x: 176, y: 30, r: 1.5, from: 1 }, { x: 156, y: 200, r: 1.5, from: 2 }, { x: 76, y: 196, r: 1.6, from: 2 },
    ],
    dust: [[60, 16], [150, 14], [222, 150], [14, 170], [210, 196], [30, 196]],
  },
}

/** Parts without a fixed weight are drawn alike, at the size of an equal share. */
const EQUAL_SHARE = 5.5

function WeighedConstellation({ shape, measures }: { shape: keyof typeof WEIGHED; measures: readonly PromptMeasure[] }) {
  const { width, height, center, clearance, scale, label, figure, stars, outer, dust } = WEIGHED[shape]
  return (
    <svg className={styles.weighed} data-shape={shape} viewBox={`0 0 ${width} ${height}`} aria-hidden="true">
      {dust.map(([x, y], index) => (
        <circle key={`dust-${index}`} className={styles.dust} cx={x} cy={y} r={1} style={{ ['--i' as never]: index }} />
      ))}
      {outer.map((node, index) => (
        <g key={`outer-${index}`}>
          <line className={styles.edgeFaint} x1={stars[node.from]!.x} y1={stars[node.from]!.y} x2={node.x} y2={node.y} pathLength={1} style={{ ['--i' as never]: index + 3 }} />
          <circle className={styles.node} cx={node.x} cy={node.y} r={node.r} style={{ ['--i' as never]: index }} />
        </g>
      ))}
      {measures.slice(0, 3).map((measure, index) => {
        const star = stars[index]!
        const start = edgeStart({ center, clearance }, star)
        return (
          <line
            key={measure.label}
            className={styles.edgeMeasure}
            data-measure={index + 1}
            x1={start.x}
            y1={start.y}
            x2={star.x}
            y2={star.y}
            pathLength={1}
            style={{ ['--i' as never]: index }}
          />
        )
      })}
      {measures.slice(0, 3).map(({ label: name, weight, icon: Icon }, index) => {
        const { x, y } = stars[index]!
        const share = weight ? Number.parseFloat(weight) : Number.NaN
        const radius = scale * (Number.isFinite(share) ? Math.sqrt(share) : EQUAL_SHARE)
        return (
          <g key={name} className={styles.star} data-measure={index + 1} style={{ ['--i' as never]: index }}>
            <circle className={styles.starDisc} cx={x} cy={y} r={radius} />
            {weight ? (
              <text className={styles.starFigure} x={x} y={y + figure * 0.34} textAnchor="middle" fontSize={figure}>{weight}</text>
            ) : (
              <Icon className={styles.starIcon} x={x - 10} y={y - 10} width={20} height={20} strokeWidth={1.7} />
            )}
            {/* The lowest star has room beside it, not under it. */}
            {index < 2 ? (
              <text className={styles.starLabel} x={x} y={y + radius + label + 4.5} textAnchor="middle" fontSize={label}>{name}</text>
            ) : (
              <text className={styles.starLabel} x={x + radius + 9} y={y + 5} fontSize={label}>{name}</text>
            )}
          </g>
        )
      })}
    </svg>
  )
}

/** The weights in words, for the figure's accessible name. */
function measuresName(measures: readonly PromptMeasure[]): string {
  return measures.map(({ label, weight }) => (weight ? `${label} ${weight}` : label)).join(', ')
}

function Badge({ status }: { status: PromptStatus }) {
  const Glyph = GLYPHS[status]
  return (
    <span className={styles.badge} aria-hidden="true">
      <span className={styles.badgeRing} />
      <Glyph className={styles.glyph} strokeWidth={1.75} />
    </span>
  )
}

/**
 * A status's picture alone, small (the compact line's constellation and glyph, 56 × 44, on no
 * ground of its own): for a block that is not a prompt but stands in a state all the same, such
 * as a job the platform does not run yet. The block writes the state in words beside it; this
 * draws nothing a reader of the words would miss.
 */
export function PromptMark({ status }: { status: PromptStatus }) {
  return (
    <span className={styles.prompt} data-status={status} data-surface="inline" data-compact="" data-mark="" aria-hidden="true">
      <span className={styles.visual}>
        <Constellation status={status} field={LINE} />
        <Badge status={status} />
      </span>
    </span>
  )
}

export default function PromptPanel({
  surface = 'dialog',
  status,
  statusLabel,
  title,
  titleId,
  description,
  descriptionId,
  ticker,
  section,
  points,
  note,
  reference,
  actions,
  headingLevel,
  preview,
  short,
  compact = false,
  edge,
  measures,
  offer,
}: PromptPanelProps) {
  const Heading = headingLevel ?? HEADINGS[surface]
  const band = surface === 'inline'
  // The band is too low for a name beside the glyph; the block's own heading names it.
  const name = band ? undefined : ticker ?? section
  const withPoints = points && points.length > 0 && (status === 'invite' || status === 'locked')

  if (band && compact) {
    return (
      <div className={styles.prompt} data-status={status} data-surface={surface} data-compact="" data-edge={edge} data-prompt-panel="">
        <div className={styles.visual} data-prompt-visual="">
          <Constellation status={status} field={LINE} />
          <Badge status={status} />
        </div>
        <div className={styles.body} data-prompt-body="">
          <div className={styles.headline}>
            <p className={styles.status} data-prompt-status={status}>
              <span className={styles.statusDot} aria-hidden="true" />
              {statusLabel}
            </p>
            <Heading id={titleId} className={styles.title} data-prompt-title="">{title}</Heading>
          </div>
          {description ? <p id={descriptionId} className={styles.description} data-prompt-description="">{description}</p> : null}
          <div className={styles.actions} data-prompt-actions="">{actions}</div>
        </div>
      </div>
    )
  }

  const weighed = surface === 'overlay' && measures?.length === 3 ? measures : null
  const panel = (
    <div className={styles.prompt} data-status={status} data-surface={surface} data-weighed={weighed ? '' : undefined} data-prompt-panel="">
      <div className={styles.visual} data-prompt-visual="" {...(weighed ? { role: 'img', 'aria-label': measuresName(weighed) } : {})}>
        {/* Under a weighed figure too: the small form keeps the plain field, where names would not fit. */}
        <Constellation status={status} field={band ? BAND : HEADER} />
        {weighed ? (
          <div className={styles.figure}>
            <WeighedConstellation shape="wide" measures={weighed} />
            <WeighedConstellation shape="narrow" measures={weighed} />
            <WeighedConstellation shape="side" measures={weighed} />
            <Badge status={status} />
          </div>
        ) : (
          <Badge status={status} />
        )}
        {name ? (
          <span className={styles.name} aria-hidden="true" data-kind={ticker ? 'ticker' : 'section'}>
            {name}
          </span>
        ) : null}
      </div>
      <div className={styles.body} data-prompt-body="" data-has-short={short ? '' : undefined}>
        {short ? <p className={styles.short} aria-hidden="true" data-prompt-short="">{short}</p> : null}
        <p className={styles.status} data-prompt-status={status}>
          <span className={styles.statusDot} aria-hidden="true" />
          {statusLabel}
        </p>
        <Heading id={titleId} className={styles.title} data-prompt-title="">{title}</Heading>
        {description ? <p id={descriptionId} className={styles.description} data-prompt-description="">{description}</p> : null}
        {withPoints ? (
          <ol className={styles.points}>
            {points.map((point, index) => (
              <li key={index} className={styles.point} style={{ ['--i' as never]: index }}>
                <span className={styles.index} aria-hidden="true">{String(index + 1).padStart(2, '0')}</span>
                <span>{point}</span>
              </li>
            ))}
          </ol>
        ) : null}
        <div className={styles.actions} data-prompt-actions="" style={{ ['--i' as never]: withPoints ? points.length : 0 }}>
          {actions}
        </div>
        {note ? <p className={styles.note}>{note}</p> : null}
        {reference ? <p className={styles.reference}>Ref {reference}</p> : null}
      </div>
      {offer ? (
        <Link href={offer.href} className={styles.offer} data-prompt-offer="" data-analytics-id={offer.analyticsId}>
          <span className={styles.offerWords}>
            <span className={styles.offerLabel}>{offer.label}</span>
            <span className={styles.offerTitle}>{offer.title}</span>
          </span>
          <ArrowRight className={styles.offerArrow} strokeWidth={1.75} aria-hidden="true" />
        </Link>
      ) : null}
    </div>
  )

  // A page state stands alone in the route, centred in the page gutter.
  if (surface === 'page') return <section className={styles.page}>{panel}</section>

  // An overlay keeps the locked block's place: its made-up picture, blurred and
  // dimmed, with the panel centred over it. Only the panel is read or reached.
  if (surface === 'overlay') {
    return (
      <div className={styles.overlay} data-prompt-overlay="">
        <div className={styles.preview} aria-hidden="true" inert data-locked-preview="">
          <div className={styles.previewPicture}>{preview}</div>
        </div>
        {panel}
      </div>
    )
  }

  return panel
}
