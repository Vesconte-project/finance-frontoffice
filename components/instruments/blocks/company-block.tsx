'use client'

import type { ReactNode } from 'react'
import Answered from '@/components/instruments/Answered'
import MissingValue from '@/components/ui/MissingValue'
import { writeFigure } from '@/lib/companies/format'
import type { Answer } from '@/lib/instruments/answer'
import { whyFew, type CompanyPage, type CountryCompanies, type MapRow } from '@/lib/instruments/country-companies'
import { cn } from '@/lib/utils'
import styles from './CountryCompanies.module.css'

/**
 * The companies of a country, one block for each place of `being-built.ts`, all from one answer. A country without
 * a known company keeps the place that waits; one with too few for a figure says so, and its list stays.
 */
type Companies<Came> = Answer<Came | null>
export type At<Came = CountryCompanies> = {
  name: string
  /** The address the reader is at. */
  page: string
  /** The tab's first answer, which says for all of them that a limit is reached. */
  first?: Promise<Answer<unknown>>
  companies: Promise<Companies<Came>>
  /** The same, when it was here as the page was laid out: the block then takes the height it has. */
  here: Companies<Came> | null
}
export type Place<Came = CountryCompanies> = At<Came> & { /** The place that waits. */ waiting: ReactNode }

export const moneyIn = (currency: string) => ({ kind: 'money-compact', currency }) as const, PERCENT = { kind: 'percent' } as const, PART = { kind: 'percent', part: true } as const
/** A multiple as the lists of companies write it, also one that is very large because the profits nearly cancel the losses. */
export const times = (value: number) => writeFigure('priceToEarnings', value)
export const many = (count: number) => count.toLocaleString('en-US')
export const TooFew = ({ of, came }: { of: string; came: CountryCompanies<MapRow> }) => <MissingValue variant="label" subject={of} reason={whyFew(came.value, came.companies)} />

/**
 * One block of them. `room` names the height it is given while its answer is on its way (the stylesheet has them), and
 * keeps whatever that turns out to be: an answer that comes late then moves nothing.
 */
export function Block<Came>({ title, room, companies, here, waiting, around = (inside) => inside, children, ...at }: Place<Came> & { title: string; room: 'map' | 'readings' | 'card' | 'tiles' | 'largest' | 'list'; around?: (inside: ReactNode) => ReactNode; children: (came: Came) => ReactNode }) {
  const inRoom = (inside: ReactNode) => <div className={cn(styles.room, styles[`${room}Room`])} data-kept={!here || undefined}>{inside}</div>
  return (
    <Answered answer={here ?? companies} ticker={at.name} {...at} name={title} limit="instrument" minHeight="var(--notice)" compact={room === 'readings'} around={(inside) => inRoom(around(inside))}>
      {(came) => inRoom(came ? children(came) : waiting)}
    </Answered>
  )
}
/** The columns that a list can be without: one that says nothing is not drawn. */
export const LEAVING = ['change', 'nextResults'] as const
/** Whether any row has it. */
export const isIn = ({ rows }: CompanyPage, key: (typeof LEAVING)[number]) => rows.some((row) => row[key] !== null)
