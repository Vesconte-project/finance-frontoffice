'use client'

import SegmentedControl from '@/components/ui/SegmentedControl'
import { SORT_DETAILS, SORT_OPTIONS, type SortKey } from './watchlist-view'
import styles from './Watchlist.module.css'

/** The watchlist's one control: keep your order, or sort by a dimension. */
export default function WatchlistSort({ value, onChange }: { value: SortKey; onChange: (value: SortKey) => void }) {
  return (
    <div className={styles.sort}>
      <span className={styles.sortLabel} aria-hidden="true">Sort by</span>
      <SegmentedControl
        options={SORT_OPTIONS}
        optionDetails={SORT_DETAILS}
        value={value}
        onChange={onChange}
        ariaLabel="Sort companies by"
        analyticsId="watchlist_sort"
        className={styles.sortControl}
      />
    </div>
  )
}
