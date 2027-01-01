'use client'

import { Suspense, use, type ReactNode } from 'react'
import DensityStrips from '@/components/charts/DensityStrips'
import Answered from '@/components/instruments/Answered'
import ChangesTables from '@/components/instruments/ChangesTables'
import InstrumentPanel from '@/components/instruments/InstrumentPanel'
import ResearchChapter from '@/components/stocks/research/ResearchChapter'
import MissingValue from '@/components/ui/MissingValue'
import type { Answer } from '@/lib/instruments/answer'
import { formatInstrumentDate } from '@/lib/instruments/format'
import type { BlockAt, StudyAnswer, WorldMarkets } from '@/lib/instruments/markets'

/** What only an index of shares has. Before the answer says that this is another, the place is kept. */
export function OfShares({ study, children }: { study: StudyAnswer; children: ReactNode }) {
  return <Suspense fallback={children}><Shares study={study}>{children}</Shares></Suspense>
}
function Shares({ study, children }: { study: StudyAnswer; children: ReactNode }) {
  const came = use(study)
  return came.state === 'ready' && !came.data.shares ? null : children
}

/** What an index in points has in place of the same of an index of shares. `known`: whether it is one, for a page laid out before anyone knew. */
export function InPoints({ known, shares, points }: { known: Promise<boolean> | boolean; shares: ReactNode; points: ReactNode }) {
  if (typeof known === 'boolean') return known ? points : shares
  return <Suspense fallback={shares}><Which known={known} shares={shares} points={points} /></Suspense>
}
function Which({ known, shares, points }: { known: Promise<boolean>; shares: ReactNode; points: ReactNode }) {
  return use(known) ? points : shares
}

/** Every index of shares, one table for those that count dividends and one for those that do not. The page's own row is always there; the other line of the same index is a link. */
export function WorldBlock({ name, page, first, id, line, world }: BlockAt & { id: string; /** Which line of it the address asks for. */ line: string; world: Promise<Answer<WorldMarkets>> }) {
  const title = 'World markets'
  return (
    <Answered answer={world} name={title} ticker={name} page={page} first={first} limit="instrument" minHeight="48rem">
      {({ date, periods, groups }) => {
        // A line this index does not have opens the one people quote.
        const asked = `${id} ${line}`, own = groups.some(({ rows }) => rows.some(({ key }) => key === asked)) ? asked : `${id} level`
        return <InstrumentPanel meta={`Each in its own currency, to ${formatInstrumentDate(date)}`}>
          <ChangesTables title={title} item="Index" periods={periods} groups={groups} own={own} />
        </InstrumentPanel>
      }}
    </Answered>
  )
}

/** How many days an index stood at each level. */
export function LevelsBlock({ name, page, first, study }: BlockAt & { study: StudyAnswer }) {
  const title = 'Days at each level'
  return (
    <Answered answer={study} name={title} ticker={name} page={page} first={first} limit="instrument" minHeight="23rem">
      {({ levels }) => (
        <InstrumentPanel>
          {levels ? <DensityStrips ariaLabel={title} unit={levels.unit} value={levels.value} valueLabel={formatInstrumentDate(levels.date)} rows={levels.rows} /> : <MissingValue variant="label" subject={title} reason="Not published" />}
        </InstrumentPanel>
      )}
    </Answered>
  )
}

/** The same for one whose first answer came after the page was laid out as that of an index of shares. */
export function LateLevels(props: BlockAt & { study: StudyAnswer }) {
  return <Suspense fallback={null}><Late {...props} /></Suspense>
}
function Late(props: BlockAt & { study: StudyAnswer }) {
  const came = use(props.study)
  return came.state === 'ready' && came.data.levels ? <ResearchChapter id="levels" label="Days at each level"><LevelsBlock {...props} /></ResearchChapter> : null
}
