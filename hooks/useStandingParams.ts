'use client'

import { useMemo, useSyncExternalStore } from 'react'
import { useSearchParams } from 'next/navigation'
import { onWanted, wantedAddress } from '@/lib/address-turn'

const none = () => null

/** The choices in the address, with those made while a page is on its way: what a link to another page takes along. */
export function useStandingParams(): URLSearchParams {
  const drawn = useSearchParams()?.toString() ?? '', wanted = useSyncExternalStore(onWanted, wantedAddress, none)
  return useMemo(() => new URLSearchParams(wanted === null ? drawn : new URL(wanted).search), [wanted, drawn])
}
