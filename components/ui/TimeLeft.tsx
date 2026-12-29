'use client'

import { useNow } from '@/hooks/useNow'
import { timeLeft, type When } from '@/lib/when'

/** How long is left until an event whose hour is known: `in 7 hours`. Nothing once it began. `now` is the instant at which the server wrote the page. */
export default function TimeLeft({ when, now = NaN, className }: { when: Pick<When, 'state' | 'at' | 'hourIs'>; now?: number; className?: string }) {
  const left = timeLeft(when, useNow(now))
  return left ? <span className={className}>{left}</span> : null
}
