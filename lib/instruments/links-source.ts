import 'server-only'
import { ask } from './ask'
import type { LinksThrough } from './links'
import { throughIn } from './links-reader'

/** Read when the reader asks for it, from the answer the block is drawn from: the page does not carry it. */
export const linksThrough = async (id: string, currency: string | null): Promise<LinksThrough> =>
  throughIn(await ask(id, currency ? `exposure?currency=${currency}` : 'exposure', 'backend.links.through'), id)
