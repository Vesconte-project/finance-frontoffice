import type { JumpOutcome } from '@/components/arrival/arrival'
import { ASSISTANT_COPY as COPY } from '@/lib/assistant-copy'
import type { PagePlace } from './pages'

export const placeName = ({ part, label }: PagePlace) => `${part} › ${label}`
export const notOpened = ({ label }: PagePlace) => COPY.notOpened.replace('{place}', label)

/**
 * Where a jump takes the reader, from the press on. It is `held` once the arrival ended before
 * its page came (the reader scrolled) and `late` once the wait for it is over; a page that comes
 * after all is still the place, with Back.
 */
export type Place = {
  destination: PagePlace
  /** What the reader is told it is: the name they pressed, else the section's own. */
  name: string
  from: string
  path: string
  state: 'opening' | 'held' | 'late' | 'there'
  /** What the reader typed to go there. */
  text: string
  /** A question was being answered when the jump began. */
  answering: boolean
  missing?: string
}

export const ARRIVED = new Set<JumpOutcome>(['done', 'already_visible', 'empty'])
export const MISSING: Partial<Record<JumpOutcome, string>> = { empty: COPY.notYet, not_on_this_page: COPY.notHere, timeout: COPY.notLoaded }

/** The place is on another page, which has not come yet. */
export const isOpening = ({ state, from, path }: Place) => state !== 'there' && from !== path
