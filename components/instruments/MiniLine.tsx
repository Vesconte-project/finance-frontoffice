import { cn } from '@/lib/utils'
import styles from './MiniLine.module.css'

/**
 * A small line with no axis, for a row or a grid of small multiples. A missing value breaks
 * it. Give the same `domain` to lines that are compared, so one scale holds them all.
 *
 * Usage: `<MiniLine values={values} ariaLabel="Euro, last 12 months" />`
 */
export default function MiniLine({
  values,
  ariaLabel,
  domain,
  className,
}: {
  /** Oldest first, evenly spaced; null where the source has none. */
  values: readonly (number | null)[]
  /** Left out when the row's own words already say it: the line is then decoration. */
  ariaLabel?: string
  domain?: readonly [number, number]
  className?: string
}) {
  const known = values.filter((value): value is number => value !== null)
  if (known.length < 2) return null
  const [low, high] = domain ?? [Math.min(...known), Math.max(...known)]
  const x = (index: number) => (index / (values.length - 1)) * 100
  const y = (value: number) => 100 - ((value - low) / (high - low || 1)) * 100
  const path = values.map((value, index) => {
    if (value === null) return ''
    const starts = index === 0 || values[index - 1] === null
    return `${starts ? 'M' : 'L'}${x(index).toFixed(2)} ${y(value).toFixed(2)}`
  }).join('')
  const last = values.at(-1)
  return (
    <span className={cn(styles.frame, className)} role={ariaLabel ? 'img' : undefined} aria-label={ariaLabel} aria-hidden={ariaLabel ? undefined : true} data-mini-line="">
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" className={styles.drawing} aria-hidden="true">
        <path d={path} className={styles.line} vectorEffect="non-scaling-stroke" />
      </svg>
      {last !== null && last !== undefined ? <i className={styles.end} style={{ top: `${y(last)}%` }} /> : null}
    </span>
  )
}
