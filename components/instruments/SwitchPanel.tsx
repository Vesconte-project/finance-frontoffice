'use client'

import { Fragment, useState, type ReactNode } from 'react'
import { ChoiceControl, ChoiceRow } from '@/components/instruments/Choice'
import InstrumentPanel from '@/components/instruments/InstrumentPanel'
import MissingValue from '@/components/ui/MissingValue'
import { offersChoice, type ChoiceOption } from '@/lib/choice'

export type PanelChoice = {
  key: string
  /** One or two words: "Period", "Company". */
  label: string
  options: readonly ChoiceOption[]
  /** The first option unless named. */
  defaultValue?: string
  /** For long names; more than five options are listed anyway. */
  listed?: boolean
  /** Offered only while another choice is at this option of it: `['falls', 'own']`. It has no key in a combination it is not offered in. */
  under?: readonly [choice: string, option: string]
  /** Options found to have nothing once the page was drawn: one is offered only while the reader is on it. */
  gone?: readonly string[]
}

/**
 * A panel whose drawing the reader can change. Each combination of its choices is drawn ahead
 * and given by its keys joined with "/", in the order of `choices`, so every figure still
 * arrives and nothing is worked out here. A choice with one option is not drawn.
 *
 * With `lead` (a tab's main chart) the choices go under the drawing on a phone, so that the
 * chart itself opens in the first screen.
 *
 * Usage: `<SwitchPanel title="Against others" choices={[period]} views={{ '1M': <RankedBars …/>, '1Y': <RankedBars …/> }} />`
 */
export default function SwitchPanel({ title, meta, metas, note, notes, measure, choices: all, views, lead = false }: {
  /** Left out inside a chapter, whose heading says it. */
  title?: string
  meta?: ReactNode
  /** The unit or basis by combination, where the choice changes it. */
  metas?: Readonly<Record<string, ReactNode>>
  note?: ReactNode
  /** The same of the foot. */
  notes?: Readonly<Record<string, ReactNode>>
  measure?: string
  choices: readonly PanelChoice[]
  views: Readonly<Record<string, ReactNode>>
  lead?: boolean
}) {
  const [chosen, setChosen] = useState<Readonly<Record<string, string>>>({})
  const valueOf = (choice: PanelChoice) => chosen[choice.key] ?? choice.defaultValue ?? choice.options[0]?.key ?? ''
  const choices = all.filter(({ under }) => !under || all.some((choice) => choice.key === under[0] && valueOf(choice) === under[1]))
    .map((choice) => (choice.gone?.length ? { ...choice, options: choice.options.filter(({ key }) => !choice.gone!.includes(key) || key === valueOf(choice)) } : choice))
  const at = choices.map(valueOf).join('/')
  const shown = choices.filter((choice) => offersChoice(choice.options))
  const controls = (place?: 'head' | 'foot') => (shown.length ? (
    <ChoiceRow place={place}>
      {shown.map((choice) => (
        <ChoiceControl
          key={choice.key}
          label={choice.label}
          options={choice.options}
          value={valueOf(choice)}
          onChange={(value) => setChosen((now) => ({ ...now, [choice.key]: value }))}
          listed={choice.listed}
          analyticsId="instrument_panel_choice"
        />
      ))}
    </ChoiceRow>
  ) : null)
  return (
    <InstrumentPanel title={title} meta={metas?.[at] ?? meta} measure={measure} note={notes?.[at] ?? note} actions={controls(lead ? 'head' : undefined)}>
      <Fragment key="view">{views[at] ?? <MissingValue variant="label" reason="Not reported" />}</Fragment>
      {lead ? controls('foot') : null}
    </InstrumentPanel>
  )
}
