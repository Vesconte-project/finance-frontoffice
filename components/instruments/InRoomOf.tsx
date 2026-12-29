import type { ReactNode } from 'react'
import styles from './InRoomOf.module.css'

/**
 * Words that a choice changes, in the room of the longer of their two wordings: what stands under them keeps its place at
 * every width. `words` is the other wording.
 *
 * Usage: `<InRoomOf words="Below the last high, as traded">Below the last high, across front contracts</InRoomOf>`
 */
export default function InRoomOf({ words, children }: { words: string | undefined; children?: ReactNode }) {
  return words ? <span className={styles.root} data-room={words}>{children ? <span>{children}</span> : null}</span> : children
}
