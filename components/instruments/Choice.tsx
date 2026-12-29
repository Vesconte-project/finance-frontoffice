'use client'

import { useId, type ReactNode } from 'react'
import SegmentedControl from '@/components/ui/SegmentedControl'
import Select from '@/components/ui/Select'
import { offersChoice, type ChoiceOption } from '@/lib/choice'
import styles from './Choice.module.css'

/**
 * A choice that changes one block, for a block that holds its own state. A few short
 * options stand open as the site's segmented control; many (more than five, unless as short as
 * "1Y"), or long names (`listed`), fold into a named list. Nothing is drawn for one option. `SwitchPanel` holds the state
 * itself, for a panel whose versions are all drawn ahead.
 *
 * Usage: `<ChoiceControl label="Measure" options={options} value={key} onChange={setKey} />`
 */
export function ChoiceControl<T extends string>({ label, options, value, onChange, disabled, waits, listed = options.length > 5 && options.reduce((sum, option) => sum + option.label.length, 0) > 24, analyticsId = 'instrument_choice' }: {
  /** What is chosen, in one or two words. Written before a list, spoken for the open form. */
  label: string
  options: readonly ChoiceOption<T>[]
  value: T
  onChange: (key: T) => void
  /** Why an option cannot be chosen now, by its key. It keeps its place. */
  disabled?: Readonly<Partial<Record<T, string>>>
  /** A list whose options are not known yet: it keeps its place, and does not open. */
  waits?: boolean
  listed?: boolean
  analyticsId?: string
}) {
  const id = useId()
  if (!offersChoice(options)) return null
  if (listed) {
    return (
      <label className={styles.list} htmlFor={id}>
        <span>{label}</span>
        <Select id={id} value={value} disabled={waits} onChange={(event) => onChange(event.target.value as T)} className={styles.select} data-analytics-id={analyticsId}>
          {options.map((option) => <option key={option.key} value={option.key} disabled={Boolean(disabled?.[option.key])}>{option.label}</option>)}
        </Select>
      </label>
    )
  }
  return (
    <SegmentedControl
      options={options.map((option) => option.key)}
      optionDetails={Object.fromEntries(options.map((option) => [option.key, { label: option.label, ...(disabled?.[option.key] ? { disabled: true, title: disabled[option.key] } : {}) }])) as Partial<Record<T, { label: string; title?: string; disabled?: boolean }>>}
      value={value}
      onChange={onChange}
      ariaLabel={label}
      analyticsId={analyticsId}
      className={styles.segments}
    />
  )
}

/**
 * The controls and filter chips of one block, on a line. `place` is for a block that draws the
 * line twice, over its chart and under it: a phone shows the one under, so that the chart opens
 * in the first screen.
 */
export function ChoiceRow({ place, children }: { place?: 'head' | 'foot'; children: ReactNode }) {
  return <div className={styles.row} data-place={place} data-swipe-ignore="">{children}</div>
}
