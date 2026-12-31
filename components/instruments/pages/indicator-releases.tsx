'use client'

import { use } from 'react'
import Answered from '@/components/instruments/Answered'
import InstrumentPage from '@/components/instruments/InstrumentPage'
import InstrumentPanel from '@/components/instruments/InstrumentPanel'
import SourceLines from '@/components/instruments/SourceLines'
import NextRelease from '@/components/instruments/economy/NextRelease'
import ReleaseTable from '@/components/instruments/economy/ReleaseTable'
import styles from '@/components/instruments/economy/Releases.module.css'
import type { Answer } from '@/lib/instruments/answer'
import { formatInstrumentDate } from '@/lib/instruments/format'
import { EARLY, TODAY, type IndicatorReleases, type IndicatorStudy } from '@/lib/instruments/indicator'

/** What the tabs of an indicator are drawn from, as it comes. `option` is the day the page is read on. */
export type From = { name: string; /** What its rate is called, or its own name until that is known. */ label: string; /** Its own address. */ page: string; /** The address the reader is at: the tab, and the day. */ here: string; option: string; study: Promise<Answer<IndicatorStudy>>; releases: Promise<Answer<IndicatorReleases>> }

/** The last lines of a tab: who published the figures. */
const Foot = ({ study, releases }: Pick<From, 'study' | 'releases'>) => <SourceLines answers={[study, releases]} />

/** The next release, with the last figure beside it. */
export function Next({ name, page, option, study, data: { next, unit, readAt } }: From & { data: IndicatorReleases }) {
  const figures = use(study), value = figures.state === 'ready' ? figures.data.value : null
  if (!next) return null
  const last = value && value.value !== null ? { value: value.value, period: value.date, early: value.dateLabel === EARLY } : null
  return <NextRelease name={name} page={page} next={next} last={last} unit={unit} past={option !== TODAY} readAt={readAt} />
}

export const nowOn = (option: string) => (option === TODAY ? 'Today' : `On ${formatInstrumentDate(option)}`)

/** Every release since the site follows them. */
export function Releases(from: From) {
  const { name, here, option, releases } = from
  return (
    <InstrumentPage
      lead={(
        <Answered answer={releases} name="Releases" ticker={name} page={here} limit="instrument" minHeight="30rem">
          {({ rows, unit }) => (
            <InstrumentPanel title="Releases">
              {rows.length ? <ReleaseTable rows={rows} unit={unit} now={nowOn(option)} /> : <p className={styles.none}>None of these releases was out on {formatInstrumentDate(option)}.</p>}
            </InstrumentPanel>
          )}
        </Answered>
      )}
      rail={(
        <Answered answer={releases} name="Next release" ticker={name} page={here} first={releases} limit="instrument" around={() => null}>
          {(data) => <Next {...from} data={data} />}
        </Answered>
      )}
      foot={<Foot {...from} />}
    />
  )
}
