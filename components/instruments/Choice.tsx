'use client'

import { Fragment, useState, type ReactNode } from 'react'
import SegmentedControl from '@/components/ui/SegmentedControl'
import { offersChoice } from '@/lib/choice'
import styles from './Choice.module.css'

export type ChoiceOption = { key: string; label: string }

/** The control alone, for a block that holds its own state. Nothing is drawn for one option. */
export function ChoiceControl({ options, value, onChange, label, analyticsId }: {
  options: readonly ChoiceOption[]
  value: string
  onChange: (key: string) => void
  label: string
  analyticsId: string
}) {
  if (!offersChoice(options)) return null
  return (
    <SegmentedControl
      options={options.map((option) => option.key)}
      optionDetails={Object.fromEntries(options.map((option) => [option.key, { label: option.label }]))}
      value={value}
      onChange={onChange}
      ariaLabel={label}
      analyticsId={analyticsId}
    />
  )
}

/** One or more controls in a row above (or under) a chart. */
export function ChoiceRow({ children }: { children: ReactNode }) {
  return <div className={styles.row} data-swipe-ignore="">{children}</div>
}

/**
 * One block in a few versions, by a segmented choice: the same chart by company, sector or
 * country. Every version is given; the choice only shows one.
 *
 * Usage: `<Choice label="By" analyticsId="fund_river" options={options} panels={{ earns: <River …/>, based: <River …/> }} />`
 */
export default function Choice({ options, panels, label, analyticsId, defaultKey }: {
  options: readonly ChoiceOption[]
  panels: Readonly<Record<string, ReactNode>>
  label: string
  analyticsId: string
  defaultKey?: string
}) {
  const [key, setKey] = useState(defaultKey ?? options[0].key)
  return (
    <div className={styles.root}>
      <ChoiceRow><ChoiceControl options={options} value={key} onChange={setKey} label={label} analyticsId={analyticsId} /></ChoiceRow>
      <Fragment key={key}>{panels[key]}</Fragment>
    </div>
  )
}
