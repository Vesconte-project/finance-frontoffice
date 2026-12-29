'use client'

import { useInsertionEffect } from 'react'
import { useReaderDay } from '@/hooks/useNow'
import { MARK_TODAY, markToday } from '@/lib/reader-day'

/**
 * Marks the reader's own day on the calendar. The script does it as the page is read, ahead of the days themselves;
 * the effect, on a page opened from another one and when midnight passes. The type keeps React from asking about a script that it does not run.
 */
export default function ReaderToday() {
  const day = useReaderDay()
  useInsertionEffect(() => { if (day) markToday(day) }, [day])
  return <script type={typeof window === 'undefined' ? 'text/javascript' : 'text/plain'} suppressHydrationWarning dangerouslySetInnerHTML={{ __html: MARK_TODAY }} />
}
