import type { CSSProperties, ReactNode } from 'react'
import styles from './Room.module.css'

/**
 * The room of a block whose answer was not here as the page was laid out: as tall while it waits as with its figures,
 * or with the place that says they are being built, so that nothing below it moves. A block that was here has its own height.
 *
 * Usage: `<Room late={!here} phone="29rem" wide="27rem"><Answered answer={here ?? answer} …/></Room>`
 */
export default function Room({ late, phone, wide, children }: { late: boolean; /** The height of the block with its figures, on a phone and from 44rem on. */ phone: string; wide: string; children: ReactNode }) {
  return late ? <div data-room="" className={styles.room} style={{ '--room-phone': phone, '--room-wide': wide } as CSSProperties}>{children}</div> : children
}
