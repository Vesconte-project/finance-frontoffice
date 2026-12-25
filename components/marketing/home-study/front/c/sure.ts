import { useSyncExternalStore } from 'react'

/** How sure the model has to be: chosen in the sentence, drawn on the mountain. One value for the page, so that the two always agree. */
export const SURE = [50, 55, 60] as const
export type Sure = (typeof SURE)[number]

let value: Sure = 55
const told = new Set<() => void>()

export function setSure(next: Sure) {
  value = next
  told.forEach((tell) => tell())
}

const subscribe = (tell: () => void) => {
  told.add(tell)
  return () => { told.delete(tell) }
}

export const useSure = () => useSyncExternalStore(subscribe, () => value, () => 55 as Sure)
