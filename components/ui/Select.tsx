'use client'

import { useEffect, useLayoutEffect, useRef, useState, type SelectHTMLAttributes } from 'react'
import { cn } from '@/lib/utils'

type SelectProps = Omit<SelectHTMLAttributes<HTMLSelectElement>, 'multiple' | 'defaultValue' | 'autoComplete'> & { value: string | number }

/** What the reader chose in a list as the server sent it, before React had it; null when it stands as it was drawn. No list of the site puts options in a closed group. */
function chosenBefore(list: HTMLSelectElement, value: string): string | null {
  const options = [...list.options]
  const drawn = options.find((option) => option.defaultSelected) ?? options.find((option) => option.value === value) ?? options.find((option) => !option.disabled)
  return drawn && list.value !== drawn.value ? list.value : null
}

/**
 * The browser's own list, without a look of its own. Every list of the site is this one: it opens and takes a choice as soon as the
 * server has sent it, and React hears of no choice made before it has the list. It would write its own value over that one the next
 * time it draws. Here such a choice stays in the list, and is told as any other once the whole part answers.
 *
 * `autoComplete` is off so that no browser puts back a choice of an earlier visit, which nobody made on this page.
 */
export function BareSelect({ value, onChange, ...props }: SelectProps) {
  const list = useRef<HTMLSelectElement>(null), first = useRef(String(value)), looked = useRef(false)
  const [early, setEarly] = useState<string | null>(null)
  // Before anything is drawn again over the choice, and once: React runs this again for a part that it hides and shows, whose list has had choices that it was told of.
  useLayoutEffect(() => {
    if (!list.current || looked.current) return
    looked.current = true
    setEarly(chosenBefore(list.current, first.current))
  }, [])
  // After every effect of the part, so that a choice kept in the address has its way there. The browser may still tell of it first. An option that went meanwhile takes the choice with it: what the browser moved to is nobody's.
  useEffect(() => {
    if (early === null) return
    const tell = window.setTimeout(() => {
      if (list.current?.value === early) list.current.dispatchEvent(new Event('change', { bubbles: true }))
      else setEarly(null)
    })
    return () => window.clearTimeout(tell)
  }, [early])
  return <select {...props} ref={list} autoComplete="off" value={early ?? value} onChange={(event) => { setEarly(null); onChange?.(event) }} />
}

export default function Select({ className, ...props }: SelectProps) {
  return (
    <BareSelect
      className={cn(
        'state-interactive h-11 w-full rounded-[var(--radius-md)] border border-input bg-surface-card px-4 text-body-sm text-content-primary outline-none focus-visible:border-primary/55 focus-visible:ring-2 focus-visible:ring-primary/30 focus-visible:ring-offset-1 focus-visible:ring-offset-page-bg',
        className
      )}
      {...props}
    />
  )
}
