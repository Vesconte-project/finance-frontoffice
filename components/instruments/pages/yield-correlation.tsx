'use client'

import Answered from '@/components/instruments/Answered'
import InstrumentPanel from '@/components/instruments/InstrumentPanel'
import MovedWith from '@/components/instruments/MovedWith'
import type { Answer } from '@/lib/instruments/answer'
import type { FundMoves } from '@/lib/instruments/fund'
import type { At, Waiting } from '@/components/instruments/pages/yield-tabs'

/** Whether shares and bonds moved together: the fund of a country's shares, beside those of its bonds alone. */
export function CorrelationBlock({ name, page, moves, shares, of, bonds, waiting }: Omit<At, 'first'> & Waiting & { moves: Answer<FundMoves>; shares: string; of: string; bonds: readonly string[] }) {
  return (
    <Answered answer={moves} name="Correlation" ticker={name} page={page} limit="instrument">
      {({ link }) => {
        const factors = link?.factors.filter(({ code }) => bonds.includes(code)) ?? []
        const windows = link?.windows.filter(({ key }) => factors.some((factor) => factor.link[key])) ?? []
        return link && windows.length ? <InstrumentPanel meta={`${shares}, a fund of ${of}`} note={`Weekly moves, ${link.basis}`}><MovedWith ownAxis={link.ownAxis} windows={windows} factors={factors} /></InstrumentPanel> : waiting
      }}
    </Answered>
  )
}
