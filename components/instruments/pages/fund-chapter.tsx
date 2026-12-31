import type { ComponentProps, ReactNode } from 'react'
import ResearchChapter from '@/components/stocks/research/ResearchChapter'
import { formatInstrumentDate } from '@/lib/instruments/format'

export const PERCENT = { kind: 'percent' } as const
export const BY_YEAR = 'clamp(15rem, 12rem + 8vw, 20rem)'

/** A chapter that stands around its block while it loads and when it fails, so the page keeps its shape. */
export const chapter = (props: Omit<ComponentProps<typeof ResearchChapter>, 'children'>) => function AroundBlock(inside: ReactNode) { return <ResearchChapter {...props}>{inside}</ResearchChapter> }

/** What each block of a fund's tab is drawn from, as it comes. The blocks without `Answer` are drawn when their figures are held. */
export type From = { /** The ticker. */ code: string; /** Its own address. */ page: string }

/** The year still running is not a whole one. */
export const OpenYear = ({ year, to }: { year: number; to: string }) => <>{year} goes to <time dateTime={to}>{formatInstrumentDate(to)}</time>. </>
