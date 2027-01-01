'use client'

import { use, type ReactNode } from 'react'
import Link from 'next/link'
import Answered from '@/components/instruments/Answered'
import InstrumentHero from '@/components/instruments/InstrumentHero'
import InstrumentPage from '@/components/instruments/InstrumentPage'
import InstrumentPanel from '@/components/instruments/InstrumentPanel'
import PanelPair from '@/components/instruments/PanelPair'
import SourceLines from '@/components/instruments/SourceLines'
import NoneRecounted from '@/components/instruments/NoneRecounted'
import NextRelease from '@/components/instruments/economy/NextRelease'
import ReleaseTable from '@/components/instruments/economy/ReleaseTable'
import styles from '@/components/instruments/economy/Releases.module.css'
import { ConnectedBlock } from '@/components/instruments/pages/connected'
import { FallsBlock, ReturnsBlock } from '@/components/instruments/times/TimesBlocks'
import BeingBuilt from '@/components/ui/BeingBuilt'
import ResearchChapter from '@/components/stocks/research/ResearchChapter'
import type { Answer } from '@/lib/instruments/answer'
import CountriesOf from '@/components/instruments/economy/CountriesOf'
import type { CountryLinks } from '@/lib/instruments/countries'
import { formatInstrumentDate } from '@/lib/instruments/format'
import { EARLY, LATEST, TODAY, type IndicatorCountries, type IndicatorReleases, type IndicatorStudy } from '@/lib/instruments/indicator'
import { CHANGES_TITLE } from '@/lib/instruments/times'
import { carryViewParams } from '@/lib/view-params'

/** What the tabs of an indicator are drawn from, as it comes. `option` is the day the page is read on. */
type From = { name: string; /** What its rate is called, or its own name until that is known. */ label: string; /** Its own address. */ page: string; /** The address the reader is at: the tab, and the day. */ here: string; option: string; study: Promise<Answer<IndicatorStudy>>; releases: Promise<Answer<IndicatorReleases>> }

/** The last lines of a tab: who published the figures. */
const Foot = ({ study, releases }: Pick<From, 'study' | 'releases'>) => <SourceLines answers={[study, releases]} />

/** The next release, with the last figure beside it. */
function Next({ name, page, option, study, data: { next, unit, readAt } }: From & { data: IndicatorReleases }) {
  const figures = use(study), value = figures.state === 'ready' ? figures.data.value : null
  if (!next) return null
  const last = value && value.value !== null ? { value: value.value, period: value.date, early: value.dateLabel === EARLY } : null
  return <NextRelease name={name} page={page} next={next} last={last} unit={unit} past={option !== TODAY} readAt={readAt} />
}

const nowOn = (option: string) => (option === TODAY ? 'Today' : `On ${formatInstrumentDate(option)}`)

export function Overview({ tab, links, countries, waits, times, ...from }: From & { /** The falls of shares of its place and its periods. Null on a past day. */ times: Pick<Parameters<typeof FallsBlock>[0], 'times' | 'here'> | null; /** Whether its releases have a tab of their own. */ tab: boolean | Promise<boolean>; links: Promise<Answer<CountryLinks>>; countries: Promise<Answer<IndicatorCountries | null>>; /** For one that will have its countries: what stands there until then. */ waits?: { title: string; place: ReactNode } }) {
  const { name, label, here, study, releases } = from, at = times && { ...times, name, page: here, first: study }
  return (
    <InstrumentPage foot={<SourceLines answers={[study, ...(times ? [times.times] : []), releases, countries]} />} lead={(
      <Answered answer={study} name={name} ticker={name} page={here} limit="instrument" minHeight="30rem" around={(inside: ReactNode) => <ResearchChapter id="study" label={label}>{inside}</ResearchChapter>}>
        {(figures) => (figures.view ? <InstrumentHero label={figures.label} view={figures.view} level="The rate" />
          : <ResearchChapter id="study" label={figures.label}><NoneRecounted subject={figures.label} recounted={figures.recounted ?? []} room="30rem" /></ResearchChapter>)}
      </Answered>
    )}>
      {at ? <FallsBlock {...at} chapter="falls" waiting={<BeingBuilt height={240}>Each large fall of shares, and what the indicator did from the same high to the same low.</BeingBuilt>} /> : null}
      {at ? <ReturnsBlock {...at} chapter="returns" title={CHANGES_TITLE} waiting={<BeingBuilt height={280}>How far the indicator rose or fell in recent years, since it began and in years of high inflation.</BeingBuilt>} /> : null}
      <Answered answer={releases} name="Releases" ticker={name} page={here} first={study} limit="instrument" minHeight="14rem">
        {(data) => <Published {...from} data={data} tab={tab} />}
      </Answered>
      {/* Without `waits` nobody knows that there is such a block until it comes. */}
      <Answered answer={countries} name={waits?.title ?? 'Countries'} ticker={name} page={here} first={study} limit="instrument" minHeight="24rem" quiet={!waits} around={(inside: ReactNode) => (waits ? <ResearchChapter id="countries" label={waits.title}>{inside}</ResearchChapter> : null)}>
        {(came) => (came ? <ResearchChapter id="countries" label={came.title}><CountriesOf {...came} /></ResearchChapter> : waits?.place ?? null)}
      </Answered>
      <ConnectedBlock name={name} page={here} first={study} links={links} around={(inside) => <ResearchChapter id="connected" label="Connected to">{inside}</ResearchChapter>} />
    </InstrumentPage>
  )
}

/** The next release beside the last ones: all of them while they are few. */
function Published({ tab, data, ...from }: From & { data: IndicatorReleases; tab: boolean | Promise<boolean> }) {
  const own = tab instanceof Promise ? use(tab) : tab, rows = own ? data.rows.slice(0, LATEST) : data.rows
  const list = rows.length ? (
    <InstrumentPanel
      title={own ? 'Latest releases' : 'Releases'}
      actions={own ? <Link prefetch={false} className={styles.link} href={carryViewParams(`${from.page}/releases`, { get: (param) => (param === 'known' && from.option !== TODAY ? from.option : null) })}>All releases</Link> : undefined}
    >
      <ReleaseTable rows={rows} unit={data.unit} now={nowOn(from.option)} />
    </InstrumentPanel>
  ) : null
  if (!list && !data.next) return null
  const next = data.next ? <Next {...from} data={data} /> : null
  return next && list ? <PanelPair>{next}{list}</PanelPair> : next ?? list
}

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
