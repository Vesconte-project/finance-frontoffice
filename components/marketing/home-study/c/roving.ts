import type { KeyboardEvent } from 'react'

/** One tab stop for a set of marks; the arrow keys walk through them, in the order they stand where that is given. */
export function rove(event: KeyboardEvent<HTMLElement>): void {
  const by = event.key === 'ArrowRight' || event.key === 'ArrowDown' ? 1 : event.key === 'ArrowLeft' || event.key === 'ArrowUp' ? -1 : 0
  const items = [...event.currentTarget.querySelectorAll<HTMLElement>('[data-mark]')].sort((a, b) => Number(a.dataset.mark) - Number(b.dataset.mark))
  const at = items.indexOf(document.activeElement as HTMLElement)
  if (at < 0) return
  const next = event.key === 'Home' ? 0 : event.key === 'End' ? items.length - 1 : by ? (at + by + items.length) % items.length : -1
  if (next < 0) return
  event.preventDefault()
  items[next].focus()
}
