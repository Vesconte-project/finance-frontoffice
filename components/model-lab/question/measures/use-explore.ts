'use client'

import { useAuth } from '@clerk/nextjs'
import { useEffect, useState } from 'react'
import { useFeatureLinks } from '@/components/header-menu/feature-links'
import { ModelLabError } from '@/lib/model-lab/contract'
import { LAB_BASE } from '@/lib/model-lab/ia'
import { detailText, type ExplorePair } from '@/lib/model-lab/question/explore'
import type { Explore } from '@/lib/model-lab/question/types'

/** One read for each reader and thing, whichever part of the page asks first. What the Lab does not hold is null. */
const read = new Map<string, Promise<Explore | null>>()
function exploreOnce(key: string, { concept, thing, detail }: ExplorePair): Promise<Explore | null> {
  const known = read.get(key)
  if (known) return known
  // The Lab's readers come only to those who can open it.
  const asked = import('@/lib/model-lab/question/client').then(({ question }) => question.explore({ concept, thing, detail: detailText(detail) })).catch((error: unknown) => {
    // Not held, or not for this plan, stays so. Anything else is asked again by the next page.
    if (!(error instanceof ModelLabError && ['not-found', 'invalid', 'forbidden'].includes(error.code))) read.delete(key)
    return null
  })
  read.set(key, asked)
  return asked
}

/**
 * What the Lab can ask of the thing on a page. These pages are written once for everybody, so the right is
 * asked for after the page is drawn, the way the header's menus do: a reader to whom the Lab is closed gets null.
 */
export function useExplore(pair: ExplorePair): Explore | null {
  const { userId, orgId } = useAuth()
  const { links, askLinks } = useFeatureLinks()
  const open = Boolean(userId) && links.some(({ href }) => href === LAB_BASE)
  const key = `${userId}:${orgId ?? ''}:${pair.concept}:${pair.thing}:${detailText(pair.detail)}`
  const [came, setCame] = useState<Readonly<{ key: string; explore: Explore | null }> | null>(null)
  useEffect(() => { if (userId) askLinks() }, [userId, askLinks])
  useEffect(() => {
    if (!open) return
    let live = true
    void exploreOnce(key, pair).then((explore) => { if (live) setCame({ key, explore }) })
    return () => { live = false }
    // The key says all that is in the pair.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, key])
  return open && came?.key === key ? came.explore : null
}
