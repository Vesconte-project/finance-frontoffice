import 'server-only'
import { surfaceAccess } from './surface-access'

/** An answer that takes longer is one that could not be read: a page does not wait for it. */
const LONGEST_WAIT_MS = 1_500

/**
 * Whether the companies' figures are open to the current reader: the answer that opens
 * `/companies`. Where a page still shows our scores, the figures take their place on this answer
 * and no other; closed or unreadable, the page stays as it is.
 */
export async function figuresAreOpen(): Promise<boolean> {
  let timer: NodeJS.Timeout | undefined
  const late = new Promise<false>((resolve) => {
    timer = setTimeout(() => resolve(false), LONGEST_WAIT_MS)
  })
  try {
    return await Promise.race([surfaceAccess('/companies').then(({ state }) => state === 'open'), late])
  } finally {
    clearTimeout(timer)
  }
}
