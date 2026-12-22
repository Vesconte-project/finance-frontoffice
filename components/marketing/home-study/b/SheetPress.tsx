'use client'

import { useLayoutEffect } from 'react'

/**
 * The field behind the page opens the company nearest a click. A sheet is paper: a click on it,
 * between its controls, belongs to the page. This listens before the field does.
 */
export default function SheetPress() {
  useLayoutEffect(() => {
    const keep = (event: MouseEvent) => {
      const target = event.target
      if (target instanceof Element && target.closest('[data-b-sheet]') && !target.closest('a, button, input, label')) event.preventDefault()
    }
    window.addEventListener('click', keep, true)
    return () => window.removeEventListener('click', keep, true)
  }, [])
  return null
}
