'use client'

import type { ReactNode } from 'react'
import Link from 'next/link'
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

/** The first chapter of an index, a coin, a commodity or company credit. The blocks of each kind are in a file of their own, so a page loads what it draws. */
export function StudyChapter({ name, page, label, study, range, money, waiting, bare, room, hero = (own) => <InstrumentHero {...own} /> }: Omit<BlockAt, 'first'> & { label: string; /** The place that is kept while the line is read, for a kind that knows what will be said over it. */ room?: ReactNode; /** Known to have no readings, so its place is only the chart's. */ bare?: boolean; study: StudyAnswer; range: string; money?: string; waiting?: ReactNode; /** Draws the chapter, for a kind whose line has more than one form. */ hero?: (own: InstrumentHeroProps) => ReactNode }) {
  const around = (inside: ReactNode) => <ResearchChapter id="study" label={label}><div className={styles.study} data-bare={bare || undefined}>{inside}</div></ResearchChapter>
  return (
    <Answered answer={study} name={name} ticker={name} page={page} limit="instrument" minHeight={room ? undefined : 'var(--study-height)'} around={(inside) => around(room ? <InPlaceOf place={room}>{inside}</InPlaceOf> : inside)}>
      {({ chapter, shares, missing, value, early }) => (chapter
        ? hero({ label: label === 'Growth' && !shares ? 'Level' : label, note: early && value ? earlyWords(`The ${label === 'Growth' ? 'level' : label.toLowerCase()}`, value.date) : undefined, view: chapter.view, over: chapter.over, context: chapter.context, about: chapter.about, counted: chapter.counted, defaultRange: range, readings: chapter.over ? undefined : waiting })
        : around(
          <InstrumentPanel minHeight="20rem">
            {missing === 'no_rate' && money
              ? <StatePrompt id="currency.rate.none" params={{ name: moneyWords(money) }} actions={(copy) => <Link prefetch={false} href={withViewParam(page, 'currency', null)} className={buttonClass({ variant: 'primary', size: 'sm' })} data-analytics-id="price_in_dollars">{copy.primary}</Link>} />
              : <MissingValue variant="label" subject={label} reason={value ? 'Only one month' : 'Not published'} />}
          </InstrumentPanel>,
        ))}
    </Answered>
  )
}
