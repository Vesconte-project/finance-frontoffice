/**
 * How many navigations have begun in this tab, those still waiting for their page included. A press of a link
 * changes neither the address nor the page until the next one comes; this says at once that the reader is leaving.
 * Counted by `instrumentation-client.ts`.
 */
let begun = 0
export const countNavigation = () => { begun += 1 }
export const navigationsBegun = () => begun
