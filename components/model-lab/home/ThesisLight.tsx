'use client'

import { useEffect } from 'react'

/**
 * Ties the rail to the theses: the rail names no thesis in words (each is written once, in its
 * row), so pointing at or focusing an item that carries `data-thesis-ref` lights that thesis's
 * row (`data-thesis-row`, styled in globals.css as `[data-lit]`). Draws nothing itself.
 */
export default function ThesisLight() {
  useEffect(() => {
    let lit: Element | null = null
    const light = (event: Event) => {
      const ref = event.target instanceof Element ? event.target.closest('[data-thesis-ref]')?.getAttribute('data-thesis-ref') ?? null : null
      const row = ref ? document.querySelector(`[data-thesis-row="${CSS.escape(ref)}"]`) : null
      if (row === lit) return
      lit?.removeAttribute('data-lit')
      row?.setAttribute('data-lit', '')
      lit = row
    }
    const clear = (event: FocusEvent) => {
      if (!(event.relatedTarget instanceof Element)) light(event)
    }
    document.addEventListener('pointerover', light)
    document.addEventListener('focusin', light)
    document.addEventListener('focusout', clear)
    return () => {
      document.removeEventListener('pointerover', light)
      document.removeEventListener('focusin', light)
      document.removeEventListener('focusout', clear)
      lit?.removeAttribute('data-lit')
    }
  }, [])
  return null
}
