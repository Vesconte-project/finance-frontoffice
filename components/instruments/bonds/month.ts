'use client'

import { useAddressChoice } from '@/hooks/useAddressChoice'
import type { YieldMonth } from '@/lib/instruments/bonds'

/** The month the reader looks at: the last one, until another is chosen. */
export function useMonth(months: readonly YieldMonth[]) {
  const [key, choose] = useAddressChoice('month', months.map((month) => month.key), months[months.length - 1].key)
  return { month: months.find((month) => month.key === key)!, choose }
}
