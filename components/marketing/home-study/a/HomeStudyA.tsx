import Link from 'next/link'
import HeaderSearch from '@/components/HeaderSearch'
import TapToActivateField from '@/components/search/TapToActivateField'
import Record from './Record'
import Week from './Week'
import styles from './HomeStudyA.module.css'

const WAYS = [['Calendar', '/calendar'], ['Correlation', '/markets/network'], ['Screener', '/screener']] as const

/** Version A: twenty years on record. */
export default function HomeStudyA() {
  return (
    <div className={styles.page}>
      <p className={styles.opening}><span data-field-obstacle>Listed companies leave a record. <br />Vesconte reads it.</span></p>
      <Record />
      <div className={styles.week}>
        <Week />
      </div>
      <section className={styles.close} aria-labelledby="close-title">
        <div>
          <h2 id="close-title" className={styles.title} data-field-obstacle>Look up a company</h2>
          <TapToActivateField className={styles.search}>
            <HeaderSearch className="w-full" maxSuggestions={4} placeholder="Search a ticker or company…" />
          </TapToActivateField>
        </div>
        <ul className={styles.ways} data-field-obstacle>
          {WAYS.map(([label, href]) => <li key={href}><Link prefetch={false} href={href}>{label}<span aria-hidden="true">→</span></Link></li>)}
        </ul>
      </section>
    </div>
  )
}
