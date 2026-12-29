import { useSyncExternalStore } from 'react'
import type { Slot } from '@/lib/companies/choice'

/** The page's colours, read from the site's tokens for what is drawn on a canvas. */
export type Ink = {
  text: string
  muted: string
  accent: string
  ground: string
  figure: Readonly<Record<Slot, string>>
  dark: boolean
}

/** A colour and how much of it. */
export type Paint = { colour: string; strength: number }

function readInk(): Ink {
  const style = getComputedStyle(document.documentElement)
  const token = (name: string) => style.getPropertyValue(name).trim()
  return {
    text: token('--text'),
    muted: token('--text-muted'),
    accent: token('--accent'),
    ground: token('--bg'),
    figure: { 1: token('--figure-1'), 2: token('--figure-2'), 3: token('--figure-3'), 4: token('--figure-4'), 5: token('--figure-5') },
    dark: style.colorScheme.includes('dark'),
  }
}

let read: Ink | null = null

function subscribe(onChange: () => void): () => void {
  const changed = () => {
    read = null
    onChange()
  }
  const system = window.matchMedia('(prefers-color-scheme: dark)')
  const chosen = new MutationObserver(changed)
  system.addEventListener('change', changed)
  chosen.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'class'] })
  return () => {
    system.removeEventListener('change', changed)
    chosen.disconnect()
  }
}

/** Null on the server: nothing is drawn there. */
export const useInk = (): Ink | null => useSyncExternalStore(subscribe, () => (read ??= readInk()), () => null)

/* Before any choice the clouds are the page's drawing and wear the accent, as a price does. After
   it the chosen take their colour and the others step back. */
export const blankPaint = (ink: Ink): Paint => ({ colour: ink.accent, strength: ink.dark ? 0.8 : 0.7 })
export const quietPaint = (ink: Ink): Paint => ({ colour: ink.text, strength: ink.dark ? 0.5 : 0.46 })
export const chosenPaint = (ink: Ink, slot: Slot): Paint => ({ colour: ink.figure[slot], strength: ink.dark ? 0.95 : 0.92 })
export const pointedPaint = (ink: Ink): Paint => ({ colour: ink.accent, strength: 1 })
/** In an open company: those it is ahead of in the figure's colour, the others behind them. */
export const aheadPaint = (ink: Ink, slot: Slot): Paint => ({ colour: ink.figure[slot], strength: 1 })
export const othersPaint = (ink: Ink): Paint => ({ colour: ink.text, strength: ink.dark ? 0.3 : 0.24 })
/* On a company's own page: those it is higher than wear the accent. Without a value of its own nothing is
   higher or lower, and the dots step back further. */
export const lowerPaint = (ink: Ink): Paint => ({ colour: ink.accent, strength: ink.dark ? 0.85 : 0.78 })
export const higherPaint = (ink: Ink): Paint => ({ colour: ink.text, strength: ink.dark ? 0.32 : 0.27 })
export const unplacedPaint = (ink: Ink): Paint => ({ colour: ink.text, strength: ink.dark ? 0.17 : 0.14 })
export const cardPaint = (ink: Ink): Paint => ({ colour: ink.text, strength: ink.dark ? 0.36 : 0.32 })
