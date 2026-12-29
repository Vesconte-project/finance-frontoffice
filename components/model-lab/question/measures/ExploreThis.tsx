'use client'

import dynamic from 'next/dynamic'
import type { ExplorePair } from '@/lib/model-lab/question/explore'
import { useExplore } from './use-explore'

const ExploreButton = dynamic(() => import('./ExploreParts').then((parts) => parts.ExploreButton), { ssr: false })
const ExploreBlock = dynamic(() => import('./ExploreParts').then((parts) => parts.ExploreBlock), { ssr: false })

/**
 * "Explore this" on the page of a thing: the button beside its name, and its three questions at the end of the
 * page. Nothing at all, no word and no link, for a reader to whom the Lab is closed or of what it does not hold.
 */
export default function ExploreThis({ pair, as }: Readonly<{ pair: ExplorePair; as: 'button' | 'block' }>) {
  const explore = useExplore(pair)
  if (!explore) return null
  return as === 'button' ? <ExploreButton explore={explore} /> : <ExploreBlock explore={explore} />
}
