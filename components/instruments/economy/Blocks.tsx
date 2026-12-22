'use client'

import { useId, type ReactNode } from 'react'
import { useSearchParams } from 'next/navigation'
import SegmentedControl from '@/components/ui/SegmentedControl'
import Select from '@/components/ui/Select'
import { offersChoice } from '@/lib/choice'
import { viewValue, type ViewChoice } from '@/lib/view-params'
import styles from './Blocks.module.css'

export type BlockOption<T extends string = string> = { value: T; label: string }

/**
 * A choice that changes one block. Up to four short options stand open as the site's
 * segmented control; `list` folds a longer set into a native list.
 *
 * Usage: `<BlockChoice label="Measure" options={options} value={value} onChange={setValue} />`
 */
export function BlockChoice<T extends string>({ label, options, value, onChange, list = false }: {
  label: string
  options: readonly BlockOption<T>[]
  value: T
  onChange: (value: T) => void
  list?: boolean
}) {
  const id = useId()
  if (!offersChoice(options)) return null
  if (list) {
    return (
      <label className={styles.pick} htmlFor={id}>
        {label}
        <Select id={id} value={value} onChange={(event) => onChange(event.target.value as T)} className={styles.select}>
          {options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
        </Select>
      </label>
    )
  }
  return (
    <SegmentedControl
      options={options.map((option) => option.value)}
      optionDetails={Object.fromEntries(options.map((option) => [option.value, { label: option.label }])) as Partial<Record<T, { label: string }>>}
      value={value}
      onChange={onChange}
      ariaLabel={label}
      analyticsId="instrument_block_choice"
      className={styles.choice}
    />
  )
}

/** Panels that share a row. `inside` a chapter it brings no space of its own. */
export function BlockRow({ split = 'even', inside = false, children }: { split?: 'even' | 'wide-left' | 'wide-right'; inside?: boolean; children: ReactNode }) {
  return <div className={`${styles.row} ${inside ? styles.inside : ''}`} data-split={split}>{children}</div>
}

/** What the reader chose for the whole page, from the address. */
export function useViewChoice(choice: ViewChoice): string {
  return viewValue(choice, useSearchParams()?.get(choice.param))
}
