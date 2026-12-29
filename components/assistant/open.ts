/** What this reader has of the assistant, on every page that has one: places to go to, and the chat, by the address of its frame. */
export type AssistantOpen = Readonly<{ chat: string | null }>
/**
 * The server's answer. `read` is false when it could not be read whole. `reader` is whose it is, by
 * the session of the request: null for a visitor, who has only what everyone has.
 */
export type AssistantAnswer = Readonly<{ open: AssistantOpen | null; read: boolean; reader: string | null }>

let now: AssistantOpen | null = null
/** Whose answer `now` is. */
let whose: string | null = null
/** Who is signed in in the browser: null for nobody, undefined until it is known. */
let present: string | null | undefined
const listeners = new Set<() => void>()

export const readAssistantOpen = () => now
export function subscribeAssistantOpen(listener: () => void) {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}

function change(open: AssistantOpen | null) {
  if (open?.chat === now?.chat && !open === !now) return
  now = open
  listeners.forEach((listener) => listener())
}

/**
 * An answer that did not come leaves what is open as it is, with its conversation. One for somebody
 * else counts for nothing: Back brings a page with the answer it came with, and one asked for
 * before the person changed may come after. What a visitor has open is open to everyone.
 */
export function setAssistantOpen({ open, read, reader }: AssistantAnswer) {
  if (present !== undefined && reader !== present && !(reader === null && open)) return
  if (!read && now) return
  whose = reader
  change(open)
}

/** The person signed in, once known and at each change. What is open goes with the one who leaves, and the next page asks again. */
export function setAssistantReader(reader: string | null | undefined) {
  const left = present
  present = reader
  if (left ? left !== reader : reader !== undefined && whose && whose !== reader) change(null)
}
