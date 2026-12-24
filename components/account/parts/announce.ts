'use client'

/*
 * One polite live region for the account page, kept outside every row and dialog: a row that
 * is removed, or a dialog that closes, would take its own region with it before it is read.
 */
const CLEAR_AFTER = 6_000

let region: HTMLElement | null = null
let speaking: number | undefined
let clearing: number | undefined

function place(): HTMLElement {
  if (region?.isConnected) return region
  region = document.createElement('div')
  region.setAttribute('role', 'status')
  region.setAttribute('aria-live', 'polite')
  region.setAttribute('data-account-said', '')
  region.className = 'sr-only ph-no-capture'
  document.body.append(region)
  return region
}

/** Puts the region on the page before there is anything to say: one born with its words is not always read. */
export function prepareAnnouncements(): void {
  if (typeof document !== 'undefined') place()
}

/** Says it once, after the dialog that asked for it has closed and the page can be read again. */
export function announce(message: string): void {
  if (typeof document === 'undefined' || !message) return
  const node = place()
  window.clearTimeout(speaking)
  window.clearTimeout(clearing)
  node.textContent = ''
  speaking = window.setTimeout(() => { node.textContent = message }, 120)
  clearing = window.setTimeout(() => { node.textContent = '' }, CLEAR_AFTER)
}
