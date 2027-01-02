'use client'

import { useAddressTurn } from '@/hooks/useAddressTurn'

/**
 * Keeps the choices of a page in turn while the block that holds them is being read again. Without a control on the page nobody is
 * left to ask for what was chosen meanwhile. For a page that puts a waiting copy in the place of its controls: stands outside that `Suspense`.
 */
export default function AddressTurns() {
  useAddressTurn()
  return null
}
