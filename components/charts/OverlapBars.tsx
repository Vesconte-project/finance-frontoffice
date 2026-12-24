import type { OverlapPeer } from '@/lib/instruments/charts-funds'
import { formatInstrumentValue } from '@/lib/instruments/format'
import styles from './OverlapBars.module.css'

const PERCENT = { kind: 'percent', part: true } as const

/**
 * Two wholes laid over each other as far as they hold the same things: each bar is 100%, and
 * the part they share stands under the part it is.
 *
 * Usage: `<OverlapBars own={fund} peer={other} />`
 */
export default function OverlapBars({ own, peer, itemName = 'companies' }: { own: { name: string }; peer: OverlapPeer; /** What they share, several: "holdings". */ itemName?: string }) {
  // Together they are as wide as both less what they share.
  const whole = 200 - peer.shared
  const at = (value: number) => `${(value / whole) * 100}%`
  return (
    <div className={styles.root} role="img" aria-label={`${own.name} and ${peer.name} share ${formatInstrumentValue(peer.shared, PERCENT)} of weight, in ${peer.names.toLocaleString('en-US')} ${itemName}`}>
      <span className={styles.name}>{own.name}</span>
      <span className={styles.track}><i className={styles.bar} data-side="own" style={{ left: 0, width: at(100) }} /></span>
      <span className={styles.track}><i className={styles.bar} data-side="other" style={{ left: at(100 - peer.shared), width: at(100) }} /></span>
      <span className={styles.name} data-side="other">{peer.name}</span>
      <i className={styles.shared} style={{ left: at(100 - peer.shared), width: at(peer.shared) }} />
    </div>
  )
}
