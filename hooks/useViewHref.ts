'use client'

import { useSearchParams } from 'next/navigation'
import { carryViewParams } from '@/lib/view-params'

/** Gives an address the page-wide choices of the page the reader is on (`lib/view-params.ts`). */
export function useViewHref(): (href: string) => string {
  const searchParams = useSearchParams()
  return (href) => carryViewParams(href, searchParams)
}
