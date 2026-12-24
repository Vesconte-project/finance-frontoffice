'use client'

import type { ReactNode } from 'react'
import { Check } from 'lucide-react'
import styles from './Parts.module.css'
import { useSavedWords, type SavedTopic } from './saved'

type JustSavedProps = Readonly<{
  topic: SavedTopic
  /** Which address (its id) or provider this row is, where several share the topic. Left out: any of them. */
  id?: string
  /** What stands there the rest of the time: a value or a heading, not a control. */
  children: ReactNode
}>

/**
 * For a few seconds after a change was saved, its words in the place of the value: `Password saved`
 * where `Set` stands. They lie over the value, which keeps its place and size, so nothing moves.
 * Only for the eye: the page's one announcement has already said them (`announce.ts`).
 */
export default function JustSaved({ topic, id, children }: JustSavedProps) {
  const words = useSavedWords(topic, id)
  return (
    <span className={styles.changing} data-just-saved={words === null ? undefined : topic}>
      <span className={styles.usual}>{children}</span>
      {words === null ? null : (
        <span className={styles.justSaved} aria-hidden="true">
          <Check size={14} strokeWidth={2} />
          {words}
        </span>
      )}
    </span>
  )
}
