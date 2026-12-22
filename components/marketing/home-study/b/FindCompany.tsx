import HeaderSearch from '@/components/HeaderSearch'
import TapToActivateField from '@/components/search/TapToActivateField'
import styles from './FindCompany.module.css'

/** The end of the page: the search, back on the open field. */
export default function FindCompany() {
  return (
    <section className={styles.find} aria-labelledby="b-find">
      <h2 id="b-find" data-field-obstacle>Now, your company</h2>
      <div className={styles.field} data-field-obstacle>
        <TapToActivateField><HeaderSearch className="w-full" maxSuggestions={4} placeholder="Search a ticker or company…" /></TapToActivateField>
      </div>
    </section>
  )
}
