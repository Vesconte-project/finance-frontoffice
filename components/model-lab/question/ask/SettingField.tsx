'use client'

import { useId, useState } from 'react'
import { ChoiceControl } from '@/components/instruments/Choice'
import { BareSelect } from '@/components/ui/Select'
import { isTries, LENGTH_UNITS, lengthLike, lengthParts, numbersIn, setMoves, settingOptions, valueKey, valuesOf, withValue, type LengthUnit } from '@/lib/model-lab/question/find'
import type { Move, Setting } from '@/lib/model-lab/question/types'
import { ASK } from '@/lib/model-lab/question/words'
import styles from './Ask.module.css'

type Props = Readonly<{ setting: Setting; onMove: (moves: readonly Move[]) => void; busy: boolean; /** Its name stands beside it already. */ named?: boolean }>

/** Two or more of a few: a setting that is a list, or tries of one that is not. */
function Several({ setting, onMove, busy }: Props) {
  return (
    <div className={styles.several} role="group" aria-label={setting.name}>
      {settingOptions(setting).map(({ key, label }) => {
        const next = withValue(setting, key)
        const on = valuesOf(setting).some((value) => valueKey(value) === key)
        return <button key={key} type="button" className={styles.pick} aria-pressed={on} aria-disabled={busy || next === null || undefined} onClick={() => { if (next !== null && !busy) onMove(setMoves(setting, next)) }}>{label}</button>
      })}
    </div>
  )
}

function LengthField({ setting, onMove }: Props) {
  const id = useId()
  const now = lengthParts(valuesOf(setting)[0])
  const [n, setN] = useState('')
  const [unit, setUnit] = useState<LengthUnit>(now?.unit ?? 'months')
  const whole = /^\d{1,5}$/.test(n) ? Number(n) : null
  return (
    <form className={styles.length} onSubmit={(event) => { event.preventDefault(); if (whole !== null) { onMove(setMoves(setting, lengthLike(whole, unit, setting))); setN('') } }}>
      <label htmlFor={id}>{ASK.otherLength}</label>
      <input id={id} className={styles.input} inputMode="numeric" size={4} maxLength={5} value={n} onChange={(event) => setN(event.target.value)} />
      <BareSelect className={styles.input} aria-label={`${ASK.otherLength}, unit`} value={unit} onChange={(event) => setUnit(event.target.value as LengthUnit)}>
        {LENGTH_UNITS.map((one) => <option key={one} value={one}>{one}</option>)}
      </BareSelect>
      <button type="submit" className={styles.quiet} aria-disabled={whole === null || undefined}>{ASK.set}</button>
    </form>
  )
}

function DayField({ setting, onMove }: Props) {
  const own = typeof setting.value === 'string' ? setting.value : ''
  const [day, setDay] = useState(own)
  const send = () => { if (day !== own && (day === '' || /^\d{4}-\d{2}-\d{2}$/.test(day))) onMove(setMoves(setting, day || null)) }
  return (
    <span className={styles.day}>
      <input type="date" className={styles.input} aria-label={setting.name} value={day} onChange={(event) => setDay(event.target.value)} onBlur={send} onKeyDown={(event) => { if (event.key === 'Enter') { event.preventDefault(); send() } }} />
      {own ? <button type="button" className={styles.quiet} onClick={() => onMove(setMoves(setting, null))} aria-label={`${setting.name}: ${ASK.noEnd}`}>{ASK.noEnd}</button> : <span className={styles.fine}>{ASK.noEnd}</span>}
    </span>
  )
}

function NumberField({ setting, onMove }: Props) {
  const id = useId()
  const own = valuesOf(setting).filter((value) => value !== null).join(', ')
  const [text, setText] = useState(own)
  const value = numbersIn(text)
  const send = () => { if (value !== null && text !== own) onMove(setMoves(setting, value)) }
  return (
    <span className={styles.day}>
      <input className={styles.input} inputMode="decimal" size={10} aria-label={setting.name} aria-describedby={id} aria-invalid={value === null || undefined} value={text} onChange={(event) => setText(event.target.value)} onBlur={send} onKeyDown={(event) => { if (event.key === 'Enter') { event.preventDefault(); send() } }} />
      <span id={id} className={styles.fine}>{ASK.numbers}</span>
    </span>
  )
}

/** One setting of a choice or of a chip, by its kind. Every change is one move with the value whole. */
export default function SettingField({ setting, onMove, busy, named = false }: Props) {
  const [several, setSeveral] = useState(false)
  const tries = isTries(setting)
  const options = settingOptions(setting)
  const own = { setting, onMove, busy }
  const now = valueKey(setting.value)
  const picks = setting.kind === 'one' || setting.kind === 'length' || setting.kind === 'stretch'
  const open = several || tries
  return (
    <div className={styles.setting} data-setting={setting.path}>
      {named ? null : <span className={styles.settingName}>{setting.name}</span>}
      <div className={styles.settingBody}>
        {setting.kind === 'day' ? <DayField key={now} {...own} /> : null}
        {setting.kind === 'number' ? <NumberField key={now} {...own} /> : null}
        {setting.kind === 'many' || (picks && open) ? <Several {...own} /> : null}
        {picks && !open ? <ChoiceControl label={setting.name} listed={options.length > 5 || options.reduce((n, option) => n + option.label.length, 0) > 52} options={options.map(({ key, label }) => ({ key, label }))} value={valueKey(setting.value)} onChange={(key) => { const option = options.find((one) => one.key === key); if (option) onMove(setMoves(setting, option.value)) }} analyticsId="lab_question_setting" /> : null}
        {picks && options.length > 1 ? (
          <button type="button" className={styles.quiet} aria-pressed={open} aria-label={`${setting.name}: ${ASK.severalTries}`} onClick={() => { setSeveral(!open); if (tries) onMove(setMoves(setting, valuesOf(setting)[0])) }}>{open ? ASK.oneValue : ASK.severalTries}</button>
        ) : null}
        {setting.kind === 'length' && !open ? <LengthField key={now} {...own} /> : null}
      </div>
    </div>
  )
}
