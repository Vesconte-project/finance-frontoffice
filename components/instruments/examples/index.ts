import { cache } from 'react'
import type { BeingBuiltKind } from '@/lib/instruments/being-built'
import type { InstrumentContent, InstrumentSource } from '@/lib/instruments/page'
import { stateGalleryEnabled } from '@/lib/qa/state-gallery'

/** The drawn page of each kind without figures, on invented ones. Only `/qa/instruments` reads them, one kind at a time. */
const EXAMPLES: Record<BeingBuiltKind, () => Promise<{ default: InstrumentSource }>> = {
  index: () => import('./equity-index'),
  country: () => import('./country'),
  currency: () => import('./currency'),
  commodity: () => import('./commodity'),
  crypto: () => import('./crypto'),
  'central-bank': () => import('./central-bank'),
  yields: () => import('./yields'),
  credit: () => import('./credit'),
}

/** The one of an address, or null: for another kind, for an instrument with no drawn page, and wherever the gallery is closed. */
export const findExample = cache(async (kind: string, slug: string): Promise<InstrumentContent | null> =>
  (stateGalleryEnabled() && Object.hasOwn(EXAMPLES, kind) ? (await EXAMPLES[kind as BeingBuiltKind]()).default.find(slug) : null))
