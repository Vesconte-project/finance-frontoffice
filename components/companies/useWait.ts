import { useEffect, useState } from 'react'
import { marketLimitWait } from '@/lib/market-limit'

/** "in about 4 minutes" until the time a refusal gave, then null: the reader can ask again. */
export function useWait(againAt: number | null): string | null {
  const [waitMs, setWaitMs] = useState(() => (againAt === null ? 0 : Math.max(0, againAt - Date.now())))
  useEffect(() => {
    if (waitMs === 0) return
    const over = window.setTimeout(() => setWaitMs(0), waitMs)
    return () => window.clearTimeout(over)
  }, [waitMs])
  return waitMs === 0 ? null : marketLimitWait({ minutes: Math.max(1, Math.ceil(waitMs / 60_000)) })
}
