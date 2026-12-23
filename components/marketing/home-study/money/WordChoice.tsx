'use client'

import { useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react'
import styles from './WordChoice.module.css'

/** `word` is how the sentence says it, where the list says more. */
type Option<T extends string | number> = { value: T; label: string; word?: string }

/**
 * A word of a sentence that can be changed: the select-only combobox pattern, set
 * in the sentence's own type. The list opens under the word; focus stays on it.
 */
export default function WordChoice<T extends string | number>({ name, value, options, onChange, tone, after = '' }: {
  name: string
  value: T
  options: readonly Option<T>[]
  onChange: (value: T) => void
  /** The colour of the line this word names in the drawings. */
  tone?: 'own'
  /** The comma or full stop that follows the word: outside the control, never on a line of its own. */
  after?: string
}) {
  const id = useId()
  const rootRef = useRef<HTMLSpanElement>(null)
  const listRef = useRef<HTMLSpanElement>(null)
  const typed = useRef({ text: '', at: 0 })
  const chosen = Math.max(0, options.findIndex((option) => option.value === value))
  const current = options[chosen]
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(chosen)

  const show = (index = chosen) => { setActive(index); setOpen(true) }
  const pick = (index: number) => {
    setOpen(false)
    if (options[index] && options[index].value !== value) onChange(options[index].value)
  }

  useEffect(() => {
    if (!open) return
    const outside = (event: PointerEvent) => { if (!rootRef.current?.contains(event.target as Node)) setOpen(false) }
    document.addEventListener('pointerdown', outside, true)
    return () => document.removeEventListener('pointerdown', outside, true)
  }, [open])

  // The list keeps inside the screen: shifted left near the right edge, no taller than the room below the word.
  useLayoutEffect(() => {
    const list = listRef.current, root = rootRef.current
    if (!open || !list || !root) return
    list.style.setProperty('--shift', '0px')
    const box = list.getBoundingClientRect(), edge = document.documentElement.clientWidth - 12
    list.style.setProperty('--shift', `${Math.min(0, edge - box.right)}px`)
    list.style.setProperty('--room', `${Math.max(160, window.innerHeight - box.top - 12)}px`)
  }, [open])
  useEffect(() => {
    if (open) listRef.current?.querySelector('[data-active]')?.scrollIntoView({ block: 'nearest' })
  }, [open, active])

  const onKeyDown = (event: KeyboardEvent) => {
    const last = options.length - 1, move = (index: number) => { event.preventDefault(); setActive(Math.max(0, Math.min(last, index))) }
    if (!open) {
      if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(event.key)) { event.preventDefault(); show() }
    } else if (event.key === 'ArrowDown') move(active + 1)
    else if (event.key === 'ArrowUp') move(active - 1)
    else if (event.key === 'Home') move(0)
    else if (event.key === 'End') move(last)
    else if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); pick(active) }
    else if (event.key === 'Tab') pick(active)
    else if (event.key === 'Escape') { event.preventDefault(); setOpen(false) }
    if (event.key.length === 1 && event.key !== ' ' && !event.metaKey && !event.ctrlKey && !event.altKey) {
      const now = Date.now()
      typed.current = { text: (now - typed.current.at < 900 ? typed.current.text : '') + event.key.toLowerCase(), at: now }
      const match = options.findIndex((option) => option.label.toLowerCase().startsWith(typed.current.text))
      if (match >= 0) show(match)
    }
  }

  return (
    <span ref={rootRef} className={styles.root} data-tone={tone}>
      <button
        type="button"
        role="combobox"
        aria-label={name}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={`${id}-list`}
        aria-activedescendant={open ? `${id}-${active}` : undefined}
        className={styles.word}
        onClick={() => (open ? setOpen(false) : show())}
        onKeyDown={onKeyDown}
        onBlur={() => setOpen(false)}
      >
        {current?.word ?? current?.label}
        <svg className={styles.mark} viewBox="0 0 12 8" aria-hidden="true"><path d="M1.5 1.75 6 6.25l4.5-4.5" /></svg>
      </button>
      {after}
      {open ? (
        <span ref={listRef} id={`${id}-list`} role="listbox" aria-label={name} className={styles.list} data-lenis-prevent="">
          {options.map((option, index) => (
            // A button, so that the network behind leaves the press alone.
            <button
              key={option.value}
              id={`${id}-${index}`}
              type="button"
              tabIndex={-1}
              role="option"
              aria-selected={index === chosen}
              data-active={index === active ? '' : undefined}
              className={styles.option}
              // The word keeps the focus; a press on the list only chooses.
              onPointerDown={(event) => event.preventDefault()}
              onMouseDown={(event) => event.preventDefault()}
              onPointerMove={() => setActive(index)}
              onClick={() => pick(index)}
            >
              {option.label}
              {index === chosen ? <svg viewBox="0 0 12 10" aria-hidden="true"><path d="M1.5 5.25 4.5 8.25l6-6.5" /></svg> : null}
            </button>
          ))}
        </span>
      ) : null}
    </span>
  )
}
