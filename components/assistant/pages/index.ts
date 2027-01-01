import type { PageFacts } from '../../arrival/jump-trail'
import type { ChatContext } from '../frame/protocol'
import { companyPage, fundPage } from './company'

/** A place of a page the reader can be taken to. */
export type PagePlace = {
  /** The name the reader's AI has for it. */
  id: string
  label: string
  /** The part of the page it is in, said beside its label. */
  part: string
  /** Its address in the site: a path and, after `#`, the id of its element. */
  href: string
  /** The page on screen does not have it. */
  absent?: boolean
}

/** What the assistant says and does on one page. */
export type PageNow = {
  /** What the conversation and the reader's AI are told of the page. */
  context: ChatContext
  /** What the panel's head says of where the reader is. */
  where: string
  /** The subject in "Ask about …", and shorter for a narrow field. */
  ask: { long: string; short: string }
  places: readonly PagePlace[]
  /** The places that fit what is being typed, the best first. */
  find: (text: string) => PagePlace[]
  /** The place a text names and says nothing else about; any other text is a question. */
  named: (text: string) => PagePlace | null
  /** What to offer to a reader who is at this place, or at none. */
  offer: (at: PagePlace | null) => { places: readonly { name: string; destination: PagePlace }[]; questions: readonly string[] }
}

/** A kind of page with the assistant: its addresses, and what one of them is. */
export type AssistantPage = {
  address: RegExp
  /** Null for a page at such an address that is not one of the kind. */
  read: (pathname: string, facts: PageFacts) => PageNow | null
}

/** Every kind of page with the assistant. The rest of it reads these and names none. */
export const ASSISTANT_PAGES: readonly AssistantPage[] = [companyPage, fundPage]
