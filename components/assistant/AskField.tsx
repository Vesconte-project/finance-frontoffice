import { useEffect, useRef, useState, type FocusEventHandler, type KeyboardEvent, type RefObject } from 'react'
import { ArrowDownRight, ArrowUp, Square } from 'lucide-react'
import { ASSISTANT_COPY as COPY } from '@/lib/assistant-copy'
import styles from './AskField.module.css'
import type { PagePlace } from './pages'
import { Star } from './Star'

const LIST_ID = 'assistant-parts'
const optionId = (index: number) => `${LIST_ID}-${index}`

/** What the typed text can do: go to one of these places, or be asked. `active` is what Enter takes, or -1. */
export type Choices = { places: readonly PagePlace[]; canAsk: boolean; listed: boolean; active: number }
const countOf = ({ places, canAsk }: Choices) => places.length + (canAsk ? 1 : 0)

/** The card just above the field, while the reader types. */
export function ChoiceList({ choices, onChoose }: { choices: Choices; onChoose: (index: number) => void }) {
  const { places, canAsk, active } = choices
  const list = useRef<HTMLUListElement>(null)
  // Also when the list gets shorter under it, as when a phone's keyboard comes up.
  useEffect(() => {
    if (active < 0) return
    const show = () => document.getElementById(optionId(active))?.scrollIntoView({ block: 'nearest' })
    show()
    const sizes = new ResizeObserver(show)
    sizes.observe(list.current!)
    return () => sizes.disconnect()
  }, [active, places])
  const option = (index: number) => ({
    id: optionId(index), role: 'option', 'aria-selected': index === active, 'data-active': index === active || undefined,
    onMouseDown: (event: { preventDefault: () => void }) => event.preventDefault(), onClick: () => onChoose(index),
  })
  return (
    <ul ref={list} id={LIST_ID} role="listbox" aria-label={COPY.goTo} tabIndex={-1} className={styles.list}>
      {places.map((destination, index) => (
        <li key={destination.id} {...option(index)}>
          <span>{destination.label}</span>
          <small>{destination.part}</small>
          <ArrowDownRight size={14} strokeWidth={1.7} aria-hidden="true" />
        </li>
      ))}
      {canAsk ? <li data-ask="" {...option(places.length)}><Star size={15} /><span>{COPY.askThis}</span></li> : null}
    </ul>
  )
}

/** Whether these words fit in the field, whatever the width of the panel. */
function useFits(field: RefObject<HTMLInputElement | null>, words: string): boolean {
  const [fits, setFits] = useState(true)
  useEffect(() => {
    const input = field.current
    const pen = document.createElement('canvas').getContext('2d')
    if (!input || !pen) return
    const measure = () => {
      const { fontWeight, fontSize, fontFamily } = getComputedStyle(input)
      pen.font = `${fontWeight} ${fontSize} ${fontFamily}`
      setFits(pen.measureText(words).width <= input.clientWidth)
    }
    const width = new ResizeObserver(measure)
    width.observe(input)
    return () => width.disconnect()
  }, [field, words])
  return fits
}

export function AskField({ field, label, placeholder, value, choices, busy, onChange, onChoose, onMark, onStop, onFocus, onBlur }: {
  field: RefObject<HTMLInputElement | null>
  label: string
  /** The words of the empty field, and shorter ones where these do not fit. */
  placeholder: { long: string; short: string }
  value: string
  choices: Choices
  /** A question is being answered, and can be stopped. */
  busy: boolean
  onChange: (value: string) => void
  onChoose: (index: number) => void
  /** The reader moved the mark in the list. */
  onMark: (index: number) => void
  onStop: () => void
  onFocus: FocusEventHandler
  onBlur: FocusEventHandler
}) {
  const { places, listed, active } = choices
  const fits = useFits(field, placeholder.long)
  const ready = active >= 0

  function onKeyDown(event: KeyboardEvent) {
    if (event.nativeEvent.isComposing) return
    const count = countOf(choices)
    if ((event.key === 'ArrowDown' || event.key === 'ArrowUp') && count) {
      event.preventDefault()
      const step = event.key === 'ArrowDown' ? 1 : -1
      onMark(active < 0 ? (step > 0 ? 0 : count - 1) : (active + step + count) % count)
    } else if (event.key === 'Enter') {
      event.preventDefault()
      if (ready) onChoose(active)
    }
  }

  return (
    <div className={styles.field}>
      <input
        ref={field}
        type="text"
        role="combobox"
        aria-label={label}
        aria-expanded={listed}
        aria-controls={LIST_ID}
        aria-activedescendant={listed && ready ? optionId(active) : undefined}
        aria-autocomplete="list"
        autoComplete="off"
        enterKeyHint="go"
        placeholder={fits ? placeholder.long : placeholder.short}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={onKeyDown}
        onFocus={onFocus}
        onBlur={onBlur}
      />
      {busy ? (
        <button key="stop" type="button" className={styles.send} aria-label={COPY.stop} onClick={onStop}><Square size={13} fill="currentColor" aria-hidden="true" /></button>
      ) : (
        <button key="send" type="button" className={styles.send} aria-label={ready && active < places.length ? COPY.goTo : COPY.send} disabled={!ready} onClick={() => onChoose(active)}>
          <ArrowUp size={20} strokeWidth={1.7} aria-hidden="true" />
        </button>
      )}
    </div>
  )
}
