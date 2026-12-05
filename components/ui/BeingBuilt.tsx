import type { CSSProperties, ReactNode } from 'react'
import { cn } from '@/lib/utils'
import styles from './BeingBuilt.module.css'

/**
 * The final place of an element whose data has not arrived yet: a research block on a
 * ticker tab, or a board element of the Model Lab that the platform does not serve
 * (founder FV-36, FV-37). `docs/design/design-system.md`, "Being built".
 *
 * It shows the element's label, one sentence telling the reader what will appear here,
 * and the "Being built" badge: never a value, a dash, a zero or sample data. It keeps the
 * element's final size, so the page does not move when the data lands, and a board
 * element is never shrunk into a small tag. The sentence talks to the reader, never to
 * the team: what they will see, not why it is missing ("Each run of this thesis, as a
 * mark on one line.", never "The backend does not serve runs yet.").
 *
 * Sizes:
 * - `chart`: a chart's place. Without `height` it keeps the ticker pages' responsive height;
 *   with `height` (px) it is exactly the board's chart height.
 * - `block`: a card in the page's body (min 7.5rem, or `height`).
 * - `inline`: one row inside a block.
 * - `rail`: a card in a side rail (the Lab home's right column, a run's "This run").
 * For a table use `BeingBuiltHead` and `BeingBuiltCell`; for one field, `BeingBuiltBadge`.
 *
 * `element` names the board element it stands in for (`lib/model-lab/board-elements.ts`), so
 * the guard can tell a placeholder from an element that vanished.
 */
export default function BeingBuilt({
  label,
  children,
  size = 'block',
  height,
  headingLevel = 'h3',
  element,
  className,
}: {
  /** The element's own label, as it will read once the data is there. */
  label?: string
  /** What the element will show, in one sentence for the reader (≤20 words). */
  children: ReactNode
  size?: 'chart' | 'block' | 'inline' | 'rail'
  /** The element's final height in CSS px (`chart`, `block`, `rail`). */
  height?: number
  headingLevel?: 'h2' | 'h3' | 'h4'
  /** The board element this stands in for, e.g. `home.worth-comparing`. */
  element?: string
  className?: string
}) {
  const Heading = headingLevel
  const style = height ? ({ '--being-built-height': `${height}px` } as CSSProperties) : undefined
  return (
    <div
      className={cn(styles.block, className)}
      data-being-built={element ?? true}
      data-board-element={element}
      data-size={size}
      data-fixed-height={height ? '' : undefined}
      style={style}
    >
      <div className={styles.head}>
        {label ? <Heading className={styles.label}>{label}</Heading> : null}
        <BeingBuiltBadge />
      </div>
      <p className={styles.message}>{children}</p>
    </div>
  )
}

/** The badge alone, for a row or a field that is not there yet. */
export function BeingBuiltBadge({ className }: { className?: string } = {}) {
  return <span className={cn(styles.badge, className)} data-being-built-badge>Being built</span>
}

/**
 * A table column's head whose values have not arrived: the column's label and the badge.
 * Put it inside the `<th>`; each cell of the column holds a `BeingBuiltCell`.
 */
export function BeingBuiltHead({ children, element }: { children: ReactNode; element?: string }) {
  return (
    <span className={styles.headCell} data-being-built-head={element ?? true}>
      <span>{children}</span>
      <BeingBuiltBadge />
    </span>
  )
}

/**
 * One cell of an element that has not arrived, at that element's final size: a per-row
 * chart (the Lab home's run strip) or a value column. A dashed slot of `width` × `height`
 * holding the badge, so the row keeps its shape and the element is never a bare tag.
 * `subject` starts its accessible name ("Runs: Being built").
 */
export function BeingBuiltCell({
  subject,
  width,
  height,
  element,
  className,
}: {
  /** What the cell will hold ("Runs", "Points ahead"); read before "Being built". */
  subject: string
  /** The element's final width, in CSS px; without it the cell fills its column. */
  width?: number
  /** The element's final height, in CSS px; without it one row of text. */
  height?: number
  element?: string
  className?: string
}) {
  const style = {
    ...(width ? { width: `${width}px` } : {}),
    ...(height ? { height: `${height}px` } : {}),
  } as CSSProperties
  return (
    <span className={cn(styles.cell, className)} style={style} data-being-built={element ?? true} data-board-element={element} data-size="cell">
      <span className="sr-only">{subject}: </span>
      <BeingBuiltBadge />
    </span>
  )
}
