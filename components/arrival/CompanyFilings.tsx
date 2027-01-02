'use client'

import { useEffect } from 'react'
import { setJumpState } from './jump-trail'

/** Tells the parts outside the company's own layout, once it is known, that it has filings to show. */
export default function CompanyFilings({ ticker }: { ticker: Promise<string | null> }) {
  useEffect(() => {
    let shown = true
    ticker.then((filedBy) => { if (shown) setJumpState({ filedBy }) }, () => {})
    return () => {
      shown = false
      setJumpState({ filedBy: null })
    }
  }, [ticker])
  return null
}
