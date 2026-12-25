import { NETWORK, SMALL_STAR, STAR } from '@/lib/assistant/star'
import styles from './Star.module.css'

export function Star({ size }: { size: number }) {
  return <svg className={styles.star} width={size} height={size} viewBox="0 0 24 24" aria-hidden="true"><path d={STAR} /></svg>
}

/** The star of the closed button, with the small one beside it. */
export function TwoStars({ size }: { size: number }) {
  return (
    <svg className={styles.star} width={size} height={size} viewBox="0 0 28 28" aria-hidden="true">
      <path d={STAR} transform="translate(-1 2)" />
      <path d={SMALL_STAR} />
    </svg>
  )
}

/** The star among its nodes, in a band as wide as the panel. */
export function Network() {
  const { width, height, lines, dots, disc, star } = NETWORK
  return (
    <svg className={styles.network} viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="xMidYMid slice" aria-hidden="true" data-assistant-network="">
      {lines.map(({ near, ...line }, index) => <line key={index} {...line} data-lit={near || undefined} />)}
      {dots.map((dot, index) => <circle key={index} {...dot} />)}
      <circle className={styles.centre} {...disc} />
      <path className={styles.lit} {...star} />
    </svg>
  )
}
