'use client'

import { useId, useRef, useState, type KeyboardEvent } from 'react'
import { buttonClass } from '@/components/ui/Button'
import { addMoves, holdsText, markedAfter, measureKey, pickable } from '@/lib/model-lab/question/find'
import type { Measure, QuestionBoxProps } from '@/lib/model-lab/question/types'
import { ASK, LAB, RIGHT_WORDS } from '@/lib/model-lab/question/words'
import { cn } from '@/lib/utils'
import AddThing from './AddThing'
import { useMeasures } from './use-measures'
import styles from './Box.module.css'

const SHOWN = 8

/**
 * The box to ask in. Enter asks the sentence as it was written; the list under it has what there is with those
 * words, and an arrow marks one, which Enter then picks. Nothing is marked by itself, so a sentence is never lost to a pick.
 */
export default function QuestionBox({ text, onAsk, onPick, busy, autoFocus = false }: QuestionBoxProps) {
  const id = useId()
  const list = useRef<HTMLUListElement>(null)
  const [value, setValue] = useState(text)
  const [open, setOpen] = useState(false)
  const [marked, setMarked] = useState(-1)
  /** The whole list, in place. */
  const [all, setAll] = useState(false)
  const everything = useRef<HTMLButtonElement>(null)
  const q = value.trim()
  const { found, waiting } = useMeasures(open && q ? q : null, SHOWN)
  const { items } = found
  const shown = open && q !== '' && (items.length > 0 || (!waiting && found.failed === null))

  const close = () => { setOpen(false); setMarked(-1) }
  const pick = (measure: Measure) => {
    if (busy || !pickable(measure)) return
    close()
    onPick(addMoves(measure, 'about'))
  }
  const ask = () => {
    if (!q || busy) return
    close()
    onAsk(q)
  }
  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.nativeEvent.isComposing) return
    if (event.key === 'Escape') {
      if (!shown) return
      event.preventDefault()
      event.stopPropagation()
      return close()
    }
    if (event.key === 'Enter') {
      event.preventDefault()
      if (shown && items[marked]) return pick(items[marked])
      return ask()
    }
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return
    event.preventDefault()
    // The first arrow after Escape opens the list again.
    if (!shown) return setOpen(true)
    const next = markedAfter(event.key, marked, items.length)
    if (next === null) return
    setMarked(next)
    list.current?.children[next]?.scrollIntoView({ block: 'nearest' })
  }

  return (
    <div className={styles.root} data-question-box="" onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) close() }}>
      <div className={styles.box}>
        <input
          className={styles.input}
          type="text"
          role="combobox"
          aria-label={LAB.empty}
          aria-expanded={shown}
          aria-controls={`${id}-list`}
          aria-autocomplete="list"
          aria-activedescendant={shown && marked >= 0 ? `${id}-${marked}` : undefined}
          aria-busy={busy || undefined}
          placeholder={LAB.empty}
          value={value}
          maxLength={1000}
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          enterKeyHint="go"
          autoFocus={autoFocus}
          onChange={(event) => { setValue(event.target.value); setOpen(true); setMarked(-1) }}
          onKeyDown={onKeyDown}
        />
        <button type="button" aria-disabled={!q || busy || undefined} className={cn(buttonClass(), styles.ask)} onClick={ask}>{LAB.ask}</button>
        <button ref={everything} type="button" aria-expanded={all} className={cn(buttonClass({ variant: 'secondary' }), styles.everything)} onClick={() => { close(); setAll(!all) }}>{LAB.everything}</button>
      </div>
      <div className={styles.under} hidden={!shown}>
        <ul ref={list} id={`${id}-list`} role="listbox" aria-label={ASK.toPick} className={styles.list} data-lenis-prevent="">
          {items.map((measure, i) => (
            // The focus stays in the field: the list is read through `aria-activedescendant`.
            <li key={measureKey(measure)} id={`${id}-${i}`} role="option" aria-selected={i === marked} aria-disabled={!pickable(measure) || undefined} className={styles.option} onPointerDown={(event) => event.preventDefault()} onPointerMove={() => { if (i !== marked) setMarked(i) }} onClick={() => pick(measure)}>
              <span className={styles.group}>{measure.group}</span>
              <span className={styles.name}>{measure.name}{RIGHT_WORDS[measure.right] ? <span className={styles.right}>{RIGHT_WORDS[measure.right]}</span> : null}</span>
              <span className={styles.of}>{measure.of}</span>
              <span className={styles.holds}>{holdsText(measure)}</span>
            </li>
          ))}
        </ul>
        <p className={styles.hint}>{items.length ? ASK.enterAsks : `${ASK.nothingFound}. ${ASK.enterAsks}.`}</p>
      </div>
      {all ? <div className={styles.all}><AddThing role="about" busy={busy} onPick={(moves) => { setAll(false); onPick(moves) }} onClose={() => { setAll(false); everything.current?.focus() }} /></div> : null}
      <p className="sr-only" role="status">{shown && !waiting ? `${items.length} ${ASK.found}` : ''}</p>
    </div>
  )
}
