'use client'

import type { ReactNode } from 'react'

export type MenuItem = Readonly<{ id: string; label: string; detail?: string; href?: string; onSelect?: () => void; checked?: boolean; disabled?: boolean; separated?: boolean }>
export type MenuProps = Readonly<{
  /** The accessible name of the button. Its visible text is `children`. */
  label: string
  children: ReactNode
  items: readonly MenuItem[]
  /** What stands under the items: a field of a chip. */
  foot?: ReactNode
  align?: 'start' | 'end'
  className?: string
  disabled?: boolean
}>

/** A button that opens a short list of things to do. */
export default function Menu(props: MenuProps) {
  void props
  return null
}
