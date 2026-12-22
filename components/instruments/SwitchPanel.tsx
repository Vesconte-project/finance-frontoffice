'use client'

import { Fragment, useId, useState, type ReactNode } from 'react'
import InstrumentPanel from '@/components/instruments/InstrumentPanel'
import MissingValue from '@/components/ui/MissingValue'
import SegmentedControl from '@/components/ui/SegmentedControl'
import Select from '@/components/ui/Select'
import { offersChoice } from '@/lib/choice'
import { cn } from '@/lib/utils'
import styles from './SwitchPanel.module.css'

export type PanelChoice = {
  key: string
  /** One or two words: "Period", "Company". */
  label: string
  options: readonly { value: string; label: string }[]
  /** The first option unless named. */
  defaultValue?: string
  /** `list` for more than four options, or long ones. */
  as?: 'segments' | 'list'
}

/**
 * A panel whose drawing the reader can change. Each combination of its choices is drawn ahead
 * and given by its values joined with "/", in the order of `choices`, so every figure still
 * arrives and nothing is worked out here. A choice with one option is not drawn.
 *
 * With `lead` (a tab's main chart) the choices go under the drawing on a phone, so that the
 * chart itself opens in the first screen.
 *
 * Usage: `<SwitchPanel title="Against others" choices={[period]} views={{ '1M': <RankedBars …/>, '1Y': <RankedBars …/> }} />`
 */
export default function SwitchPanel({ title, meta, metas, note, measure, choices, views, lead = false }: {
  /** Left out inside a chapter, whose heading says it. */
  title?: string
  meta?: ReactNode
  /** The unit or basis by combination, where the choice changes it. */
  metas?: Readonly<Record<string, ReactNode>>
  note?: ReactNode
  measure?: string
  choices: readonly PanelChoice[]
  views: Readonly<Record<string, ReactNode>>
  lead?: boolean
}) {
  const id = useId()
  const [chosen, setChosen] = useState<Readonly<Record<string, string>>>({})
  const valueOf = (choice: PanelChoice) => chosen[choice.key] ?? choice.defaultValue ?? choice.options[0]?.value ?? ''
  const at = choices.map(valueOf).join('/')
  const shown = choices.filter((choice) => offersChoice(choice.options))
  const controls = (place: 'head' | 'foot') => (shown.length ? (
    <div className={styles.controls} data-place={place} data-lead={lead ? 'true' : undefined}>
      {shown.map((choice) => {
        const choose = (value: string) => setChosen((now) => ({ ...now, [choice.key]: value }))
        if (choice.as === 'list') {
          return (
            <label key={choice.key} className={styles.list} htmlFor={`${id}-${place}-${choice.key}`}>
              <span>{choice.label}</span>
              <Select id={`${id}-${place}-${choice.key}`} value={valueOf(choice)} onChange={(event) => choose(event.target.value)} className={styles.select}>
                {choice.options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
              </Select>
            </label>
          )
        }
        return (
          <SegmentedControl
            key={choice.key}
            options={choice.options.map((option) => option.value)}
            optionDetails={Object.fromEntries(choice.options.map((option) => [option.value, { label: option.label }]))}
            value={valueOf(choice)}
            onChange={choose}
            ariaLabel={choice.label}
            analyticsId="instrument_panel_choice"
            className={cn(styles.segments)}
          />
        )
      })}
    </div>
  ) : null)
  return (
    <InstrumentPanel title={title} meta={metas?.[at] ?? meta} measure={measure} note={note} actions={controls('head')}>
      <Fragment key="view">{views[at] ?? <MissingValue variant="label" reason="Not reported" />}</Fragment>
      {lead ? controls('foot') : null}
    </InstrumentPanel>
  )
}
