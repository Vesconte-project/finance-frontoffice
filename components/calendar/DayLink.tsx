'use client'

import Link from 'next/link'
import type { ComponentProps } from 'react'
import { useReaderDay } from '@/hooks/useNow'

/** A day of the month. Whether it is today is for the browser to say. */
export default function DayLink({ date, ...rest }: { date: string } & ComponentProps<typeof Link>) {
  return <Link prefetch={false} data-date={date} aria-current={useReaderDay() === date ? 'date' : undefined} {...rest} />
}
