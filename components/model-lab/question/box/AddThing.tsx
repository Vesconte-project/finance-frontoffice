'use client'

import { Plus, Search } from 'lucide-react'
import Link from 'next/link'
import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react'
import { labHref } from '@/lib/model-lab/ia'
import { addMoves, holdsText, markedAfter, measureKey, pickable } from '@/lib/model-lab/question/find'
import { count } from '@/lib/model-lab/question/numbers'
import type { Measure, Move, Role } from '@/lib/model-lab/question/types'
import { ASK, LAB, RIGHT_WORDS } from '@/lib/model-lab/question/words'
import { cn } from '@/lib/utils'
import { useMeasures } from './use-measures'
import styles from './Box.module.css'

/** "Add a thing": the list of what there is, by kind. A pick gives the moves; the role is the one of the row it was opened from. */
export type AddThingProps = Readonly<{
  role: Role; onPick: (moves: readonly Move[]) => void; onClose: () => void; busy: boolean
  /** What the list opens with: the name of the thing whose other measures are looked for. */
  query?: string
  /** The moves of a pick that does not add: another measure of a line, or another thing in its place. */
  movesOf?: (measure: Measure) => readonly Move[]
}>

const SHOWN = 25

export default function AddThing({ role, onPick, onClose, busy, query = '', movesOf = (measure) => addMoves(measure, role) }: AddThingProps) {
  const id = useId()
  const input = useRef<HTMLInputElement>(null)
  const list = useRef<HTMLUListElement>(null)
  const [value, setValue] = useState(query)
  const [marked, setMarked] = useState(-1)
  const [attempt, setAttempt] = useState(0)
  const { found, waiting } = useMeasures(value.trim(), SHOWN, attempt)
  const { items, total, failed } = found

  useEffect(() => { input.current?.focus() }, [])
  const pick = (measure: Measure | undefined) => { if (measure && !busy && pickable(measure)) onPick(movesOf(measure)) }
  const onKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); return onClose() }
    if (event.target !== input.current || event.nativeEvent.isComposing) return
    if (event.key === 'Enter') { event.preventDefault(); return pick(items[marked]) }
    const next = markedAfter(event.key, marked, items.length)
    if (next === null) return
    event.preventDefault()
    setMarked(next)
    list.current?.children[next]?.scrollIntoView({ block: 'nearest' })
  }

  return (
    <section className={styles.open} aria-label={LAB.addThing} onKeyDown={onKeyDown} data-add-thing="">
      <div className={styles.find}>
        <Search size={16} aria-hidden="true" />
        <input ref={input} type="text" role="combobox" aria-label={ASK.addPlaceholder} aria-expanded={items.length > 0} aria-controls={`${id}-list`} aria-autocomplete="list" aria-activedescendant={items[marked] ? `${id}-${marked}` : undefined} placeholder={ASK.addPlaceholder} value={value} maxLength={100} autoComplete="off" autoCorrect="off" spellCheck={false} onChange={(event) => { setValue(event.target.value); setMarked(-1) }} />
        <button type="button" className={styles.quiet} onClick={onClose}>{ASK.close}</button>
      </div>
      <ul ref={list} id={`${id}-list`} role="listbox" aria-label={ASK.toPick} aria-busy={waiting || undefined} className={cn(styles.list, styles.tall)} data-lenis-prevent="">
        {items.map((measure, i) => (
          <li key={measureKey(measure)} id={`${id}-${i}`} role="option" aria-selected={i === marked} aria-disabled={!pickable(measure) || undefined} className={cn(styles.option, styles.withPlus)} onPointerDown={(event) => event.preventDefault()} onPointerMove={() => { if (i !== marked) setMarked(i) }} onClick={() => pick(measure)}>
            <span className={styles.group}>{measure.group}</span>
            <span className={styles.name}>{measure.name}{RIGHT_WORDS[measure.right] ? <span className={styles.right}>{RIGHT_WORDS[measure.right]}</span> : null}</span>
            <span className={styles.of}>{measure.of}</span>
            <span className={styles.holds}>{holdsText(measure)}</span>
            <span className={styles.plus}>{pickable(measure) ? <Plus size={18} aria-hidden="true" /> : null}</span>
          </li>
        ))}
      </ul>
      {items.length === 0 ? <p className={styles.none}>{failed ?? (waiting ? ASK.searching : ASK.nothingFound)}{failed ? <> <button type="button" className={styles.quiet} onClick={() => setAttempt(attempt + 1)}>{ASK.retry}</button></> : null}</p> : null}
      <div className={styles.foot}>
        <span>{total > items.length ? `${count(items.length)} of ${count(total)}` : ASK.anything}</span>
        <Link href={labHref.measures()} prefetch={false} className={styles.quiet}>{LAB.everything}</Link>
      </div>
      <p className="sr-only" role="status">{waiting ? '' : failed ?? `${count(total)} ${ASK.found}`}</p>
    </section>
  )
}
