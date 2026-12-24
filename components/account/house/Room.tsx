'use client'

import { useId, useState, type ReactNode } from 'react'
import { ChevronDown } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { Reached } from './useReach'
import type { PanelKey } from './panels'
import styles from './Room.module.css'

type RoomProps = Readonly<{
  id: PanelKey
  title: string
  /** In place of the title's own words, when the panel opens on something larger. */
  heading?: ReactNode
  className?: string
  /** Where the reader was taken, by an address or a link of the index. */
  reached: Reached
  /** The panel the page opens on when the reader asked for none. */
  first?: boolean
  /** At the right of the title. */
  aside?: ReactNode
  /** On a phone the panel is one row, its title with this line, until it is pressed or reached. */
  fold?: string
  /** The panel is there and what it holds is not yet: a dashed edge. */
  coming?: boolean
  children: ReactNode
}>

/** The button that asks again goes away with the state it is in, so focus moves to the panel's title first. */
export function askAgain(id: PanelKey, retry: () => void) {
  return () => {
    document.querySelector<HTMLElement>(`#${id} [data-panel-title]`)?.focus({ preventScroll: true })
    retry()
  }
}

/** One panel of the house: solid, titled, on the page's grid. */
export default function Room({ id, title, heading, className, reached, first = false, aside, fold, coming = false, children }: RoomProps) {
  const bodyId = useId()
  const here = reached.panel === id
  const [open, setOpen] = useState(here)
  const [answered, setAnswered] = useState(reached.times)
  // Reached again, it unfolds again, whatever was done to it since.
  if (answered !== reached.times) {
    setAnswered(reached.times)
    if (here && !open) setOpen(true)
  }
  return (
    <section
      id={id}
      className={cn(styles.room, className)}
      aria-label={title}
      data-here={here || (first && reached.panel === null) || undefined}
      data-fold={fold ? (open ? 'open' : 'shut') : undefined}
      data-coming={coming || undefined}
    >
      <div className={styles.head}>
        <h2 className={styles.title} tabIndex={-1} data-panel-title="">
          <span className={styles.name}>{heading ?? title}</span>
          {fold ? (
            <button type="button" className={styles.latch} aria-expanded={open} aria-controls={bodyId} onClick={() => setOpen((now) => !now)}>
              <span>{title}</span>
              <span className={styles.line}><span className="sr-only">, </span>{fold}</span>
              <ChevronDown size={18} strokeWidth={1.5} aria-hidden="true" />
            </button>
          ) : null}
        </h2>
        {aside ? <div className={styles.aside}>{aside}</div> : null}
      </div>
      <div id={bodyId} className={styles.body}>{children}</div>
    </section>
  )
}
