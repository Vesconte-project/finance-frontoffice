'use client'

import { Check } from 'lucide-react'
import Link from 'next/link'
import { useEffect, useId, useLayoutEffect, useRef, useState, type FocusEvent, type KeyboardEvent, type ReactNode } from 'react'
import { cn } from '@/lib/utils'
import styles from './Menu.module.css'

export type MenuItem = Readonly<{ id: string; label: string; detail?: string; href?: string; onSelect?: () => void; checked?: boolean; disabled?: boolean; separated?: boolean }>
export type MenuProps = Readonly<{
  /** The accessible name of the button. Its visible text is `children`. */
  label: string
  children: ReactNode
  items: readonly MenuItem[]
  /** What stands under the items: a field of a chip. As a function it is given what closes the list, which also returns the focus to the button. */
  foot?: ReactNode | ((close: () => void) => ReactNode)
  align?: 'start' | 'end'
  className?: string
  disabled?: boolean
}>

const ITEM = '[data-menu-item]'
const FIELD = 'input:not([disabled]), select:not([disabled]), button:not([disabled]), a[href], textarea:not([disabled])'
const GAP = 4
const EDGE = 8

const Foot = ({ foot, close }: { foot: NonNullable<MenuProps['foot']>; close: () => void }): ReactNode => (typeof foot === 'function' ? foot(close) : foot)

/**
 * A button that opens a short list of things to do. Arrows, Home and End move in the list, Escape goes
 * back to the button, Tab leaves the list and closes it (it goes through `foot` first). The list is in the
 * top layer, over or under the button, and never past the screen.
 */
export default function Menu({ label, children, items, foot, align = 'start', className, disabled = false }: MenuProps) {
  const id = useId()
  const [open, setOpen] = useState(false)
  const from = useRef<'first' | 'last'>('first')
  const tabbing = useRef(false)
  const root = useRef<HTMLDivElement>(null)
  const button = useRef<HTMLButtonElement>(null)
  const box = useRef<HTMLDivElement>(null)

  const close = () => {
    setOpen(false)
    button.current?.focus({ preventScroll: true })
  }

  useLayoutEffect(() => {
    const list = box.current
    if (!open || !list) return
    if (typeof list.showPopover === 'function' && !list.matches(':popover-open')) list.showPopover()
    const place = () => {
      const at = button.current?.getBoundingClientRect()
      if (!at) return
      const wide = document.documentElement.clientWidth, high = window.innerHeight
      list.style.maxHeight = ''
      const { width, height } = list.getBoundingClientRect()
      const under = high - at.bottom - GAP - EDGE, over = at.top - GAP - EDGE
      const up = height > under && over > under
      list.style.maxHeight = `${Math.max(120, up ? over : under)}px`
      const left = align === 'end' ? at.right - width : at.left
      list.style.left = `${Math.max(EDGE, Math.min(left, wide - EDGE - width))}px`
      list.style.top = `${up ? Math.max(EDGE, at.top - GAP - Math.min(height, over)) : at.bottom + GAP}px`
    }
    place()
    const rows = [...list.querySelectorAll<HTMLElement>(ITEM)]
    const first = from.current === 'last' ? rows.at(-1) : rows.find((row) => row.getAttribute('aria-checked') === 'true') ?? rows[0]
    ;(first ?? list.querySelector<HTMLElement>(FIELD))?.focus({ preventScroll: true })
    window.addEventListener('scroll', place, { capture: true, passive: true })
    window.addEventListener('resize', place)
    return () => {
      window.removeEventListener('scroll', place, { capture: true })
      window.removeEventListener('resize', place)
    }
  }, [open, align])

  useEffect(() => {
    if (!open) return
    const outside = (event: PointerEvent) => { if (!root.current?.contains(event.target as Node)) setOpen(false) }
    document.addEventListener('pointerdown', outside)
    return () => document.removeEventListener('pointerdown', outside)
  }, [open])

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    tabbing.current = event.key === 'Tab'
    if (event.key === 'Escape') {
      event.preventDefault()
      event.stopPropagation()
      return close()
    }
    const rows = [...(box.current?.querySelectorAll<HTMLElement>(ITEM) ?? [])]
    const at = rows.indexOf(document.activeElement as HTMLElement)
    if (at < 0) return
    const next = { ArrowDown: at + 1, ArrowUp: at - 1 + rows.length, Home: 0, End: rows.length - 1 }[event.key]
    if (next !== undefined) {
      event.preventDefault()
      rows[next % rows.length].focus()
    } else if (event.key === ' ') {
      event.preventDefault()
      rows[at].click()
    }
  }
  // Leaving by Tab closes. A press is left to `outside` and to the button itself.
  const onBlur = (event: FocusEvent<HTMLDivElement>) => {
    if (box.current?.contains(event.relatedTarget as Node | null)) return
    if (tabbing.current || (event.relatedTarget && event.relatedTarget !== button.current)) setOpen(false)
    tabbing.current = false
  }

  const radio = items.some((item) => item.checked !== undefined)
  const row = (item: MenuItem) => {
    const inside = (
      <>
        {radio ? <span className={styles.tick} aria-hidden="true">{item.checked ? <Check size={14} /> : null}</span> : null}
        <span className={styles.words}>
          {item.label}
          {item.detail ? <span className={styles.detail}>{item.detail}</span> : null}
        </span>
      </>
    )
    const shared = { role: radio ? 'menuitemradio' : 'menuitem', 'aria-checked': radio ? item.checked === true : undefined, 'aria-disabled': item.disabled || undefined, tabIndex: -1, className: styles.item, 'data-menu-item': item.id, 'data-separated': item.separated ? '' : undefined }
    if (item.href && !item.disabled) return <Link key={item.id} href={item.href} prefetch={false} {...shared} onClick={() => { close(); item.onSelect?.() }}>{inside}</Link>
    return <button key={item.id} type="button" {...shared} onClick={() => { if (item.disabled) return; close(); item.onSelect?.() }}>{inside}</button>
  }

  return (
    <div ref={root} className={styles.root}>
      <button
        ref={button}
        type="button"
        className={cn(styles.button, className)}
        aria-label={label}
        aria-haspopup={items.length ? 'menu' : 'dialog'}
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        disabled={disabled}
        onClick={() => { from.current = 'first'; setOpen((now) => !now) }}
        onKeyDown={(event) => {
          if (event.key === 'Escape' && open) return close()
          if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return
          event.preventDefault()
          from.current = event.key === 'ArrowUp' ? 'last' : 'first'
          setOpen(true)
        }}
      >
        {children}
      </button>
      {open ? (
        <div ref={box} id={id} popover="manual" className={styles.box} role={items.length ? undefined : 'dialog'} aria-label={items.length ? undefined : label} onKeyDown={onKeyDown} onBlur={onBlur} data-menu="">
          {items.length ? <div role="menu" aria-label={label}>{items.map(row)}</div> : null}
          {foot ? <div className={styles.foot}><Foot foot={foot} close={close} /></div> : null}
        </div>
      ) : null}
    </div>
  )
}
