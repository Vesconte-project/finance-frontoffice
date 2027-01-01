'use client'

import { Suspense, use, type ReactNode } from 'react'
import ChoiceLink from '@/components/ui/ChoiceLink'
import Answered from '@/components/instruments/Answered'
import InPlaceOf from '@/components/instruments/InPlaceOf'
import InstrumentHero, { type InstrumentHeroProps } from '@/components/instruments/InstrumentHero'
import InstrumentPanel from '@/components/instruments/InstrumentPanel'
import ResearchChapter from '@/components/stocks/research/ResearchChapter'
import { buttonClass } from '@/components/ui/Button'
import MissingValue from '@/components/ui/MissingValue'
import StatePrompt from '@/components/ui/StatePrompt'
import { earlyWords } from '@/lib/instruments/indicator'
import type { BlockAt, StudyAnswer } from '@/lib/instruments/markets'
import { moneyWords } from '@/lib/instruments/money-words'
import { withViewParam } from '@/lib/view-params'
import styles from './Market.module.css'

/** What an index in points has in place of the same of an index of shares. `known`: whether it is one, for a page laid out before anyone knew. */
export function InPoints({ known, shares, points }: { known: Promise<boolean> | boolean; shares: ReactNode; points: ReactNode }) {
  if (typeof known === 'boolean') return known ? points : shares
  return <Suspense fallback={shares}><Which known={known} shares={shares} points={points} /></Suspense>
}
function Which({ known, shares, points }: { known: Promise<boolean>; shares: ReactNode; points: ReactNode }) {
  return use(known) ? points : shares
}

/** The first chapter of an index, a coin, a commodity or company credit. The blocks of each kind are in a file of their own, so a page loads what it draws. */
export function StudyChapter({ name, page, label, study, money, waiting, points = false, room, hero = (own) => <InstrumentHero {...own} /> }: Omit<BlockAt, 'first'> & { label: string; /** The place that is kept while the line is read, for a kind that knows what will be said over it. */ room?: ReactNode; /** An index in points has its level, and no readings, so its place is only the chart's. What says so can come after the page, and then changes the place alone: the chart, once drawn, stays. */ points?: Promise<boolean> | boolean; study: StudyAnswer; money?: string; waiting?: ReactNode; /** Draws the chapter, for a kind whose line has more than one form. */ hero?: (own: InstrumentHeroProps) => ReactNode }) {
  const placed = (inside: ReactNode, inPoints: boolean) => <ResearchChapter id="study" label={inPoints ? 'Level' : label}><div className={styles.study} data-bare={inPoints || undefined}>{inside}</div></ResearchChapter>
  const around = (inside: ReactNode) => <InPoints known={points} shares={placed(inside, false)} points={placed(inside, true)} />
  return (
    <Answered answer={study} name={name} ticker={name} page={page} limit="instrument" minHeight={room ? undefined : 'var(--study-height)'} around={(inside) => around(room ? <InPlaceOf place={room}>{inside}</InPlaceOf> : inside)}>
      {({ chapter, shares, missing, value, early }) => { const own = label === 'Growth' && !shares ? 'Level' : label; return chapter
        ? hero({ label: own, note: early && value ? earlyWords(`The ${own === 'Growth' ? 'level' : own.toLowerCase()}`, value.date) : undefined, view: chapter.view, over: chapter.over, context: chapter.context, about: chapter.about, counted: chapter.counted, readings: chapter.over ? undefined : waiting })
        : around(
          <InstrumentPanel minHeight="20rem">
            {missing === 'no_rate' && money
              ? <StatePrompt id="currency.rate.none" params={{ name: moneyWords(money) }} actions={(copy) => <ChoiceLink chooses="currency" prefetch={false} href={withViewParam(page, 'currency', null)} className={buttonClass({ variant: 'primary', size: 'sm' })} data-analytics-id="price_in_dollars">{copy.primary}</ChoiceLink>} />
              : <MissingValue variant="label" subject={own} reason={value ? 'Only one month' : 'Not published'} />}
          </InstrumentPanel>,
        ) }}
    </Answered>
  )
}
