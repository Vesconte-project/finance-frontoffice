import { cn } from '@/lib/utils'
import { MINIATURES, type SkyPath } from '@/lib/calendar-sky'
import styles from './CalendarWeek.module.css'

/*
 * The constellations are pictures of a list that is always beside them, so they are hidden
 * from assistive technology: the list says every name, and says it once.
 */

export const Paths = ({ paths }: { paths: SkyPath[] }) => paths.map((path) => <path key={`${path.sector} ${path.tone} ${path.hollow}`} data-hollow={path.hollow || undefined} data-sector={path.sector ?? undefined} data-tone={path.tone} d={path.d} />)

/** A day at a glance. The same days on the same scale, so a full Thursday looks full. */
export function Miniature({ size, paths }: { size: keyof typeof MINIATURES; paths: SkyPath[] }) {
  const { width, height } = MINIATURES[size]
  return <svg className={cn(styles.sky, styles.miniature)} data-size={size} viewBox={`0 0 ${width} ${height}`} aria-hidden="true"><Paths paths={paths} /></svg>
}

export function SkeletonSky({ band = false }: { band?: boolean }) {
  return <span className={styles.ghostSky} data-band={band || undefined} aria-hidden="true"><i /><i /><i /></span>
}
