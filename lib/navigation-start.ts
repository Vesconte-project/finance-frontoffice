/**
 * How many navigations have begun in this tab, those still waiting for their page included. A press of a link
 * changes neither the address nor the page until the next one comes; this says at once that the reader is leaving.
 * Counted by `instrumentation-client.ts`.
 */
let begun = 0
const listeners = new Set<(to: string) => void>()
export function countNavigation(to: string) {
  begun += 1
  for (const tell of listeners) tell(to)
}
export const navigationsBegun = () => begun
/** `tell` hears of each that begins, with where it goes. */
export const onNavigation = (tell: (to: string) => void) => { listeners.add(tell) }
