import type { ReactNode } from 'react'
import { CircleAlert, Hourglass, Lock, Star, TriangleAlert, type LucideIcon } from 'lucide-react'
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

function edgeStart(field: Field, to: { x: number; y: number }) {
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

  const panel = (
    <div className={styles.prompt} data-status={status} data-surface={surface} data-prompt-panel="">
      <div className={styles.visual} data-prompt-visual="">
        <Constellation status={status} field={band ? BAND : HEADER} />
        <Badge status={status} />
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
