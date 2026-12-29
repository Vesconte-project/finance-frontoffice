'use client'

import { useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { navigationsBegun } from '@/lib/navigation-start'

/**
 * Sends the reader of a tab to the page, once the answer is that there is no such tab, if they are still on
 * it and going nowhere else. A `redirect` that comes after the page began to arrive is a timer of the browser
 * instead, and fires wherever the reader has gone since. Draws nothing.
 *
 * Usage: `<LeaveWithout has={answer} to="/economy/us-inflation" />`, beside the tab.
 */
export default function LeaveWithout({ has, to }: { has: Promise<boolean>; to: string }) {
  const router = useRouter()
  useEffect(() => {
    const begun = navigationsBegun()
    let left = false
    has.then((found) => { if (!found && !left && navigationsBegun() === begun) router.replace(to) }, () => undefined)
    return () => { left = true }
  }, [has, to, router])
  return null
}
