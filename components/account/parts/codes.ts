/*
 * When a code last went to an address, kept outside its dialog: closing and opening it again is not
 * a reason for a second email. Only for as long as the page is open.
 */

/** Seconds before the code can be sent again. The sign-in service refuses a second one sooner. */
export const AGAIN_AFTER = 30

const sent = new Map<string, number>()
const keyOf = (address: string) => address.trim().toLowerCase()

export function codeWentTo(address: string, at: number = Date.now()): void {
  sent.set(keyOf(address), at)
}

/** Whole seconds until another code can go to this address; 0 when it can go now. */
export function secondsToWait(address: string, now: number = Date.now()): number {
  const at = sent.get(keyOf(address))
  if (at === undefined) return 0
  return Math.min(AGAIN_AFTER, Math.max(0, Math.ceil((at + AGAIN_AFTER * 1_000 - now) / 1_000)))
}
