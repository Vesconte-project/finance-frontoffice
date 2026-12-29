'use client'

import type { ReactNode } from 'react'

export type ChoiceCard<T extends string> = Readonly<{ value: T; label: string; picture: ReactNode }>
export type ChoiceCardsProps<T extends string> = Readonly<{ label: string; value: T | null; cards: readonly ChoiceCard<T>[]; onChange: (value: T) => void; disabled?: boolean }>

/** One choice among a few cards with a small picture, with the keyboard of a radio group. */
export default function ChoiceCards<T extends string>(props: ChoiceCardsProps<T>) {
  void props
  return null
}
