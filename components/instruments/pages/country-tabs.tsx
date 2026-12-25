'use client'

import type { ReactNode } from 'react'
import Link from 'next/link'
import SeriesChart from '@/components/charts/SeriesChart'
import Answered from '@/components/instruments/Answered'
import InstrumentHero from '@/components/instruments/InstrumentHero'
import InstrumentPanel from '@/components/instruments/InstrumentPanel'
import ResearchChapter, { ChapterCard } from '@/components/stocks/research/ResearchChapter'
import { buttonClass } from '@/components/ui/Button'
import StatePrompt from '@/components/ui/StatePrompt'
import type { Answer } from '@/lib/instruments/answer'
import type { CountryLatest, CountryLinks, CountrySectors, CountryStudy, FigureKey } from '@/lib/instruments/countries'
import { formatInstrumentDate, formatInstrumentValue } from '@/lib/instruments/format'
import { withViewParam } from '@/lib/view-params'
import styles from './Country.module.css'

/**
 * The blocks of a country that have figures, one for each place of `being-built.ts`. Each waits for its own answer, and
 * draws the place that waits (`waiting`) where the answer has nothing for it.
 */
type At = { name: string; /** The address the reader is at. */ page: string; /** The tab's first answer, which says for all of them that a limit is reached. */ first: Promise<Answer<unknown>> }

const STUDY_ROOM = '30rem'

/** The figure of the address over the years, with the newest of every other beside it. */
export function StudyChapter({ name, page, study, title, latest, none }: Omit<At, 'first'> & { study: Promise<Answer<CountryStudy>>; title: string; latest: Promise<Answer<CountryLatest>>; /** It is known to have no figure at all: that is said at once, with nothing to wait for. */ none: boolean }) {
  const around = (label: string, inside: ReactNode, aside?: ReactNode) => <ResearchChapter id="study" label={label} aside={aside}>{inside}</ResearchChapter>
  const card = (chosen: FigureKey | null) => <LatestCard name={name} page={page} first={study} latest={latest} chosen={chosen} />
  if (none) return around(title, <NoFigure name={name} page={page} some={false} />)
  return (
    <Answered answer={study} name={name} ticker={name} page={page} limit="instrument" minHeight={STUDY_ROOM} around={(inside) => around(title, inside, card(null))}>
      {({ view, figure, lines, title: label, value, counts }) => {
        const readings = lines.length ? card(figure) : undefined
        // No key on it: the list beside the chart stays the same one, with the focus of the reader who pressed a figure.
        return view && value
          ? <InstrumentHero label={label} view={view} level={value.lead} context={counts} defaultRange="10Y" readings={readings} />
          : around(label, <NoFigure name={lines.length ? label.toLowerCase() : name} page={page} some={lines.length > 0} room={STUDY_ROOM} />, readings)
      }}
    </Answered>
  )
}

/** `room` is the one kept while its answer was on its way. */
function NoFigure({ name, page, some, room }: { name: string; page: string; some: boolean; room?: string }) {
  return (
    <InstrumentPanel {...(room ? { state: 'notice', minHeight: room } : {})}>
      <StatePrompt id={some ? 'country.figure.none' : 'country.figures.none'} params={{ name }} actions={(copy) => <Link prefetch={false} href={some ? withViewParam(page, 'figure', null) : '/countries'} className={buttonClass({ variant: 'primary', size: 'sm' })} data-analytics-id="country_without_figure">{copy.primary}</Link>} />
    </InstrumentPanel>
  )
}

/** The newest of each figure, with its period and how it is counted. Pressing one draws its years in the chart beside it. */
function LatestCard({ name, page, first, latest, chosen }: At & { latest: Promise<Answer<CountryLatest>>; chosen: FigureKey | null }) {
  const around = (inside: ReactNode) => <ChapterCard title="Latest figures">{inside}</ChapterCard>
  return (
    <Answered answer={latest} name="Latest figures" ticker={name} page={page} first={first} limit="instrument" minHeight="24rem" around={around}>
      {({ rows }) => (rows.length ? around(
        <ul className={styles.latest} aria-label="Latest figures">
          {rows.map(({ key, label, value, unit, of, counts }) => (
            <li key={key}>
              <Link prefetch={false} replace scroll={false} href={withViewParam(page, 'figure', key === 'output' ? null : key)} aria-current={key === chosen ? 'true' : undefined} data-analytics-id="country_figure">
                <strong>{label}</strong>
                <span className={styles.value}>{formatInstrumentValue(value, unit)}</span>
                <small><time>{formatInstrumentDate(of)}</time>{counts ? ` · ${counts}` : null}</small>
              </Link>
            </li>
          ))}
        </ul>,
      ) : null)}
    </Answered>
  )
}

export function SectorsBlock({ sectors, waiting, ...at }: At & { sectors: Promise<Answer<CountrySectors | null>>; waiting: ReactNode }) {
  return (
    <Answered answer={sectors} ticker={at.name} {...at} name="Output by sector" limit="instrument" minHeight="24rem">
      {(came) => (came ? (
        <InstrumentPanel note="Shares of output as published. Farming, building, mining and energy are not in either.">
          <SeriesChart ariaLabel="Share of output by sector" unit={{ kind: 'percent' }} headline="level" named series={came.series} gaps={came.gaps} />
        </InstrumentPanel>
      ) : waiting)}
    </Answered>
  )
}

/** What a country is tied to, each with its reason. One without a page is a name. */
export function ConnectedBlock({ links, waiting, ...at }: At & { links: Promise<Answer<CountryLinks>>; waiting: ReactNode }) {
  return (
    <Answered answer={links} ticker={at.name} {...at} name="Connected to" limit="instrument" minHeight="12rem">
      {(came) => (came.links.length ? (
        <InstrumentPanel>
          <ul className={styles.links} aria-label="Connected to">
            {came.links.map(({ key, kind, name, href, reason }) => (
              <li key={key}>
                <span>{kind}</span>
                {href ? <Link prefetch={false} href={href} data-analytics-id="country_connected">{name}</Link> : <strong>{name}</strong>}
                <small>{reason}</small>
              </li>
            ))}
          </ul>
        </InstrumentPanel>
      ) : waiting)}
    </Answered>
  )
}
