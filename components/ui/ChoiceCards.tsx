'use client'

import { useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import styles from './ChoiceCards.module.css'

export type ChoiceCard<T extends string> = Readonly<{ value: T; label: string; picture: ReactNode }>
export type ChoiceCardsProps<T extends string> = Readonly<{ label: string; value: T | null; cards: readonly ChoiceCard<T>[]; onChange: (value: T) => void; disabled?: boolean }>

const NEXT: Readonly<Record<string, number>> = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }

/**
 * One choice among a few cards with a small picture, with the keyboard of a radio group: one tab stop,
 * arrows inside. While nothing is chosen an arrow only moves the focus, and Space or Enter chooses.
 */
export default function ChoiceCards<T extends string>({ label, value, cards, onChange, disabled = false }: ChoiceCardsProps<T>) {
  const id = useId()
  const group = useRef<HTMLDivElement>(null)
  const [at, setAt] = useState<T | null>(null)
  const chosen = cards.some((card) => card.value === value)
  const stop = chosen ? value : cards.some((card) => card.value === at) ? at : cards[0]?.value

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const now = cards.findIndex((card) => card.value === (event.target as HTMLElement).dataset.value)
    const next = event.key === 'Home' ? 0 : event.key === 'End' ? cards.length - 1 : event.key in NEXT ? (now + NEXT[event.key] + cards.length) % cards.length : -1
    if (now < 0 || next < 0) return
    event.preventDefault()
    group.current?.querySelectorAll<HTMLButtonElement>('[role="radio"]')[next]?.focus()
    if (chosen && !disabled && cards[next].value !== value) onChange(cards[next].value)
  }

  return (
    <div ref={group} role="radiogroup" aria-label={label} aria-disabled={disabled || undefined} className={styles.cards} data-count={cards.length} onKeyDown={onKeyDown} data-choice-cards="">
      {cards.map((card) => (
        <button
          key={card.value}
          type="button"
          role="radio"
          aria-checked={card.value === value}
          aria-labelledby={`${id}-${card.value}`}
          aria-disabled={disabled || undefined}
          tabIndex={card.value === stop ? 0 : -1}
          className={styles.card}
          data-value={card.value}
          onFocus={() => setAt(card.value)}
          onClick={() => { if (!disabled && card.value !== value) onChange(card.value) }}
        >
          <span className={styles.picture} aria-hidden="true">{card.picture}</span>
          <span id={`${id}-${card.value}`}>{card.label}</span>
        </button>
      ))}
    </div>
  )
}
