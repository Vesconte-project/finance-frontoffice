'use client'

import Answered from '@/components/instruments/Answered'
import InstrumentPanel from '@/components/instruments/InstrumentPanel'
import Correlation from '@/components/instruments/Correlation'
import { SourceWords } from '@/components/instruments/SourceLines'
import type { Answer } from '@/lib/instruments/answer'
import type { FundMoves } from '@/lib/instruments/fund'
import type { At, Waiting } from '@/components/instruments/blocks/yield-tabs'

/** Whether shares and bonds moved together: the fund of a country's shares, beside those of its bonds alone. */
export function CorrelationBlock({ name, page, moves, shares, of, bonds, waiting }: Omit<At, 'first'> & Waiting & { moves: Answer<FundMoves>; shares: string; of: string; bonds: readonly string[] }) {
  return (
    <Answered answer={moves} name="Correlation" ticker={name} page={page} limit="instrument">
      {({ link }) => {
        const factors = link?.factors.filter(({ code }) => bonds.includes(code)) ?? []
        const windows = link?.windows.filter(({ key }) => factors.some((factor) => factor.windows[key])) ?? []
        // Who published what stands in for a fund that is not shown is not named.
        const sources = link?.sources.filter(({ of: kind }) => !kind || factors.some(({ standIn }) => standIn?.kind === kind)) ?? []
        return link && windows.length ? <InstrumentPanel meta={`${shares}, a fund of ${of}. Weekly moves, ${link.basis}`} note={sources.length ? <SourceWords sources={sources} /> : undefined}><Correlation {...link} windows={windows} factors={factors} page={page} /></InstrumentPanel> : waiting
      }}
    </Answered>
  )
}
