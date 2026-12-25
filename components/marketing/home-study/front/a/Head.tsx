import Link from 'next/link'
import styles from './Scene.module.css'

/** What can be done here, in the same words everywhere on the page: a name, one sentence, and the way there. `copy`: the same words a second time, for the eye alone. */
export default function Head({ id, title, text, href, button, copy }: { id?: string; title: string; text: string; href?: string; button?: string; copy?: boolean }) {
  return (
    <div className={styles.head} aria-hidden={copy}>
      <h2 id={id}>{title}</h2>
      <p>{text}</p>
      {href ? <Link href={href} prefetch={false} tabIndex={copy ? -1 : undefined}>{button}</Link> : null}
    </div>
  )
}
