'use client'

import Answered from '@/components/instruments/Answered'
import InPlaceOf from '@/components/instruments/InPlaceOf'
import InstrumentPanel from '@/components/instruments/InstrumentPanel'
import RankedBars from '@/components/instruments/RankedBars'
import BeingBuilt from '@/components/stocks/research/BeingBuilt'
import ResearchChapter, { ChapterCard } from '@/components/stocks/research/ResearchChapter'
import DocumentLink from '@/components/ui/DocumentLink'
import MissingValue from '@/components/ui/MissingValue'
import type { Answer } from '@/lib/instruments/answer'
import { amountWords, MEASURES, measureNotes, NO_SHARE, reportWords, TOO_OLD, WHOLE, WITHOUT, type CompanyDependencies } from '@/lib/instruments/dependence'
import { formatInstrumentDate } from '@/lib/instruments/format'
import styles from './ResearchViews.module.css'
import own from './WhatItDependsOn.module.css'
import { companyHref } from '@/lib/instruments/href'

/** `here` is the same answer when it was there as the page was laid out. */
export type DependsOn = { answer: Promise<Answer<CompanyDependencies | null>>; here: Answer<CompanyDependencies | null> | null }

const SHARE = { kind: 'percent', part: true } as const

/**
 * What a company depends on: the countries, currencies and goods that its last annual report names, each with its share. What no report
 * says in figures waits in words of its own.
 */
export default function WhatItDependsOn({ ticker, name, answer, here = null, waiting }: { ticker: string; name: string; /** The whole block as long as nobody answers. */ waiting: React.ReactNode } & Partial<DependsOn>) {
  const asked = here ?? answer
  const chapter = (inside: React.ReactNode, aside?: React.ReactNode) => <ResearchChapter id="depends-on" label="What it depends on" band aside={aside}>{inside}</ResearchChapter>
  if (!asked) return chapter(waiting)
  return (
    <Answered answer={asked} name="What it depends on" ticker={ticker} page={companyHref(ticker, 'business')} limit="company" compact around={(inside) => chapter(<InPlaceOf place={waiting}>{inside}</InPlaceOf>)}>
      {(came) => {
        if (!came) return chapter(waiting)
        const stated = came.measures.filter(({ state }) => state === 'stated'), report = <Report name={name} came={came} />
        if (!stated.length) return chapter(<div className={own.main} data-pair="">{report}{COMING}</div>)
        return chapter(
          <div className={own.main}>
            {stated.map((measure) => (
              <InstrumentPanel key={measure.key} title={MEASURES[measure.key]} meta={WHOLE[measure.key]} note={measureNotes(measure, came.currency).join(' ') || undefined}>
                <RankedBars even wide={10} ariaLabel={WHOLE[measure.key]} unit={SHARE} max={100} rows={measure.rows.map((row) => ({ key: row.key, name: row.name, href: row.href ?? undefined, value: row.share, missing: NO_SHARE.reason, basis: [amountWords(row.amounts), row.note].filter(Boolean).join(' · ') }))} />
              </InstrumentPanel>
            ))}
          </div>,
          <>{report}{COMING}</>,
        )
      }}
    </Answered>
  )
}

/** What no report says in figures. */
const COMING = <BeingBuilt>Its main suppliers, its exposure to energy and the concentration of its customers are being added.</BeingBuilt>

/** The report itself, and what it says nothing of. */
function Report({ name, came: { report, old, later, measures } }: { name: string; came: CompanyDependencies }) {
  const without = measures.flatMap(({ key, state }) => (state === 'stated' ? [] : [{ key, state }]))
  return (
    <ChapterCard title="Annual report">
      <dl className={styles.facts}>
        {report ? <div><dt>Report</dt><dd><DocumentLink href={report.href} of={`${report.form} of ${name}`}>{reportWords(report)}</DocumentLink></dd></div> : old ? <div><dt>{later ? 'Last readable report' : 'Last report'}</dt><dd>{TOO_OLD}<br /><DocumentLink href={old.href} of={`${old.form} of ${name}`}>{reportWords(old)}</DocumentLink></dd></div> : later ? null : <div><dt>Report</dt><dd><MissingValue variant="label" reason="Not read" /></dd></div>}
        {without.map(({ key, state }) => <div key={key}><dt>Split of {MEASURES[key].toLowerCase()}</dt><dd>{state === 'stated_otherwise' ? WITHOUT[state] : <MissingValue variant="label" reason={WITHOUT[state]} />}</dd></div>)}
        {later ? <div><dt>{report || old ? 'Newer report' : 'Last report'}</dt><dd>Could not be read<br /><DocumentLink href={later.href} of={`${later.form} of ${name}`}>Filed {formatInstrumentDate(later.filed)}</DocumentLink></dd></div> : null}
      </dl>
    </ChapterCard>
  )
}
