'use client'

import { useEffect, useState } from 'react'

/** The time in a city, from the server's moment and the minutes gone by since. */
export default function Clock({ at, zone, className }: { at: number; zone: string; className?: string }) {
  const [now, setNow] = useState(at)

  useEffect(() => {
    // Not the reader's clock, which may be wrong: only how far it has moved.
    const begun = Date.now()
    let timer = 0
    const tick = () => {
      const moment = at + Date.now() - begun
      setNow(moment)
      timer = window.setTimeout(tick, 60_000 - (moment % 60_000) + 50)
    }
    timer = window.setTimeout(tick, 60_000 - (at % 60_000) + 50)
    return () => window.clearTimeout(timer)
  }, [at])

  return <time className={className} dateTime={new Date(now).toISOString().slice(0, 16) + 'Z'}>{new Intl.DateTimeFormat('en-GB', { timeZone: zone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(now)}</time>
}
