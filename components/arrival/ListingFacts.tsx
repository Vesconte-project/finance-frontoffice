'use client'

import { useEffect } from 'react'
import { setJumpState } from './jump-trail'

/** Tells the parts outside the page's own layout whose page it is, where its name came with it. */
export default function ListingFacts({ ticker, name }: { ticker: string; name: string }) {
  useEffect(() => {
    setJumpState({ company: { ticker, known: true, name } })
    return () => setJumpState({ company: null })
  }, [ticker, name])
  return null
}
