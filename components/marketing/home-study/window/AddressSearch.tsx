'use client'

import HeaderSearch from '@/components/HeaderSearch'
import TapToActivateField from '@/components/search/TapToActivateField'
import styles from './AddressSearch.module.css'

/** The site's search, written where the address goes. Its results open below the bar, inside the window. */
export default function AddressSearch() {
  return (
    <TapToActivateField className={styles.field}>
      <HeaderSearch className="w-full" maxSuggestions={4} placeholder="Type a name" />
      <svg className={styles.glass} viewBox="0 0 18 18" aria-hidden="true"><circle cx="7.75" cy="7.75" r="5.25" /><path d="m11.75 11.75 4 4" /></svg>
    </TapToActivateField>
  )
}

/** The title of the last window. A click on it goes to the field above, which wakes and takes the keyboard in the same gesture. */
export function AskTitle({ className, children }: { className?: string; children: string }) {
  return (
    <h2 className={className}>
      <button
        type="button"
        tabIndex={-1}
        onClick={(event) => event.currentTarget.closest('section')?.querySelector<HTMLElement>(`.${styles.field}`)?.click()}
      >
        {children}
      </button>
    </h2>
  )
}
