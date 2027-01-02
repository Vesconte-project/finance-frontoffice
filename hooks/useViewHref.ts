'use client'

import { useStandingParams } from '@/hooks/useStandingParams'
import { carryViewParams } from '@/lib/view-params'

/** Gives an address the page-wide choices of the page the reader is on (`lib/view-params.ts`). */
export function useViewHref(): (href: string) => string {
  const standing = useStandingParams()
  return (href) => carryViewParams(href, standing)
}
