'use client'

import SegmentedControl from '@/components/ui/SegmentedControl'
import { offersChoice } from '@/lib/choice'
import styles from './Bonds.module.css'

/** One choice inside a block, by key. Past five options, or where names are long, a list that opens. */
export default function Choose({ options, value, onChange, label, id, listed = options.length > 5 }: {
  options: readonly { key: string; label: string }[]
  value: string
  onChange: (key: string) => void
  /** What is chosen, for a screen reader: "Sector". */
  label: string
  id: string
  listed?: boolean
}) {
  if (!offersChoice(options)) return null
  if (listed) {
    return (
      <select className={styles.select} aria-label={label} value={value} onChange={(event) => onChange(event.target.value)} data-analytics-id={id}>
        {options.map((option) => <option key={option.key} value={option.key}>{option.label}</option>)}
      </select>
    )
  }
  return (
    <SegmentedControl
      options={options.map((option) => option.key)}
      optionDetails={Object.fromEntries(options.map((option) => [option.key, { label: option.label }]))}
      value={value}
      onChange={onChange}
      ariaLabel={label}
      analyticsId={id}
      className={styles.choose}
    />
  )
}
