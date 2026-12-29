'use client'

import { useSyncExternalStore } from 'react'
import { readerDay } from '@/lib/reader-day'

const MINUTE = 60_000
const listeners = new Set<() => void>()
let timer: ReturnType<typeof setInterval> | undefined
const tell = () => { if (!document.hidden) listeners.forEach((listener) => listener()) }

/** One clock for the whole page: told on each new minute, and when a page that slept is looked at again. */
function subscribe(listener: () => void) {
  if (!listeners.size) {
    timer = setInterval(tell, 10_000)
    document.addEventListener('visibilitychange', tell)
  }
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
    if (listeners.size) return
    clearInterval(timer)
    document.removeEventListener('visibilitychange', tell)
  }
}
/** Rounded up, so that what is left of a whole minute is counted as it is. */
const minute = () => Math.ceil(Date.now() / MINUTE) * MINUTE

/** The present, by the minute. `written` is the instant at which the server wrote the page: the browser starts from the same words. */
export function useNow(written: number): number {
  return useSyncExternalStore(subscribe, minute, () => written)
}

/** The day on the reader's own calendar. Null until the browser has read the page: the server does not know it. */
export function useReaderDay(): string | null {
  return useSyncExternalStore(subscribe, () => readerDay(), () => null)
}
