import type { ReactNode } from 'react'
import styles from './drawings.module.css'

export type KeyLook = 'measure' | 'ink' | 'faded' | 'dashed' | 'greyDashed' | 'dot' | 'greyDot' | 'inkDot' | 'miss' | 'apart' | 'so'
export type KeyItem = Readonly<{ look: KeyLook; label: string }>

/** Names what is drawn, never a value. `end` stands at the right: how much of it is shown, or what one dot is. */
export default function DrawingKey({ items, end }: { items: readonly KeyItem[]; end?: ReactNode }) {
  return (
    <div className={styles.key}>
      <ul aria-label="What is drawn">{items.map(({ look, label }) => <li key={label}><i data-look={look} aria-hidden="true" />{label}</li>)}</ul>
      {end ? <span className={styles.end}>{end}</span> : null}
    </div>
  )
}
