import Link from 'next/link'
import styles from './Journey.module.css'

export type Said = { title: React.ReactNode; line: string; to?: { href: string; name: string } }

/** What one can do here: a title, one sentence, and the way there. `narrow`: where the drawing is close, the title is in two lines. */
export default function Words({ id, title, line, to, high = false, narrow = false, heard = true }: Said & { id: string; high?: boolean; narrow?: boolean; heard?: boolean }) {
  return (
    <div className={styles.words} data-high={high ? '' : undefined} data-narrow={narrow ? '' : undefined} aria-hidden={heard ? undefined : true} inert={!heard}>
      <h2 id={heard ? id : undefined}>{title}</h2>
      <p>{line}</p>
      {to ? <Link className={styles.button} href={to.href} prefetch={false}>{to.name}</Link> : null}
    </div>
  )
}
