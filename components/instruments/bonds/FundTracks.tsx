import type { CSSProperties } from 'react'
import shades from '@/components/charts/PartShades.module.css'
import { orderedShades } from '@/lib/instruments/parts'
import { cn } from '@/lib/utils'
import styles from './FundTracks.module.css'

/** What is drawn in the rows of funds that hold bonds (`FundRows`): when the bonds are repaid, or how safe they are. */

/** The years over the bars, from zero. */
export function YearsScale({ scale }: { scale: readonly number[] }) {
  return <span className={styles.scale}>{scale.map((years) => <span key={years} style={{ left: `${(years / scale[scale.length - 1]) * 100}%` }}>{years === 0 ? '0 years' : years}</span>)}</span>
}
/** The years to repayment that a fund's bonds have, with the average marked where it is known. Without years, the empty scale. */
export function YearsTrack({ scale, from, to, average, ariaLabel }: { scale: readonly number[]; from?: number; to?: number; average?: number; ariaLabel?: string }) {
  const at = (years: number) => `${(years / scale[scale.length - 1]) * 100}%`
  return (
    <span className={styles.track} {...(ariaLabel ? { role: 'img', 'aria-label': ariaLabel } : { 'aria-hidden': true })}>
      {scale.slice(1, -1).map((years) => <i key={years} className={styles.line} style={{ left: at(years) }} />)}
      {from === undefined || to === undefined ? null : <i className={styles.held} data-held="" style={{ '--from': at(from), width: at(to - from) } as CSSProperties} />}
      {average === undefined ? null : <i className={styles.average} data-average="" style={{ left: at(average) }} />}
    </span>
  )
}
/** What the bar and the mark of a `YearsTrack` are. */
export function YearsKey() {
  return <ul className={styles.key} aria-label="Years until repaid"><li><i className={styles.barKey} aria-hidden="true" />Middle 80% of the bonds</li><li><i className={styles.markKey} aria-hidden="true" />Average</li></ul>
}

/** The parts of a fund by quality, safest first and lightest. */
export function QualityKey({ qualities }: { qualities: readonly string[] }) {
  const shade = orderedShades(qualities.length)
  return <ul className={styles.key} aria-label="Quality, safest first"><li>Safer</li>{qualities.map((quality, index) => <li key={quality}><i className={cn(shades.shade, shades.swatch)} data-shade={shade[index]} aria-hidden="true" />{quality}</li>)}<li>Riskier</li></ul>
}
export function QualityMix({ qualities, mix }: { qualities: readonly string[]; mix: readonly number[] }) {
  const shade = orderedShades(qualities.length)
  return (
    <span className={styles.mix} role="img" aria-label={qualities.map((quality, index) => `${quality} ${mix[index]}%`).join(', ')}>
      {mix.map((share, index) => (share > 0 ? <i key={qualities[index]} className={shades.shade} data-shade={shade[index]} style={{ flexGrow: share, flexBasis: 0 }} title={`${qualities[index]} ${share}%`} /> : null))}
    </span>
  )
}
