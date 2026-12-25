import HomeFooter from '../../HomeFooter'
import { sharedHeaderSpacerClass, SiteHeader } from '../../../site-chrome'
import { DRAWINGS } from './drawings'
import styles from './Sources.module.css'

/** What the drawings of the homepage were made from, one after another. */
export default function Sources() {
  return (
    <main className="relative min-h-screen bg-[var(--page-bg)] text-content-primary">
      <SiteHeader />
      <div className={sharedHeaderSpacerClass} aria-hidden="true" />
      <div className={styles.column}>
        <h1>Sources</h1>
        {DRAWINGS.map(({ id, title, lines }) => (
          <section key={id} id={id} aria-labelledby={`${id}-title`}>
            <h2 id={`${id}-title`}>{title}</h2>
            <div>{lines.map((line, at) => <p key={at}>{line}</p>)}</div>
          </section>
        ))}
      </div>
      <HomeFooter />
    </main>
  )
}
