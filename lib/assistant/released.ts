import 'server-only'
import { releasedToEveryone } from '../surface-access'
import { chatFrameOrigin } from './addresses'

/** What waits here is the same for every reader, and complete without the answer, which is nearly always in the server's memory: it waits this long at most. */
const WAIT_MS = 300

/**
 * Whether every reader has the assistant with its chat, which is part of its panel: from then on it
 * takes the place of a company's AI Research tab, and the FAQ says so. While it is open to some
 * accounts only, they have the panel and the tab. An answer that does not come in time
 * reads as not yet; the request goes on, and fills the memory for the next reader. A deployment
 * without an address for the chat's frame has no chat to put in the tab's place.
 */
export async function assistantReleased(): Promise<boolean> {
  if (!chatFrameOrigin()) return false
  let timer: ReturnType<typeof setTimeout> | undefined
  const late = new Promise<null>((resolve) => { timer = setTimeout(resolve, WAIT_MS, null) })
  const released = await Promise.race([releasedToEveryone(), late])
  clearTimeout(timer)
  return released?.has('assistant.jumps') === true && released.has('assistant.chat')
}
