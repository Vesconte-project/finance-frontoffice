import { useSyncExternalStore } from 'react'

export type Signal<T> = ReturnType<typeof createSignal<T>>

/** One value outside the page's state, for what changes under a moving pointer: only its readers are drawn again. */
export function createSignal<T>(first: T) {
  let value = first
  const listeners = new Set<() => void>()
  return {
    get: () => value,
    set(next: T) {
      if (Object.is(next, value)) return
      value = next
      listeners.forEach((listener) => listener())
    },
    subscribe(listener: () => void) {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
  }
}

export const useSignal = <T>(signal: Signal<T>): T => useSyncExternalStore(signal.subscribe, signal.get, signal.get)
