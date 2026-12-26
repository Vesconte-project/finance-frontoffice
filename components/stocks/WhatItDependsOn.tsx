'use client'

import Answered from '@/components/instruments/Answered'
import InstrumentPanel from '@/components/instruments/InstrumentPanel'
import RankedBars from '@/components/instruments/RankedBars'
import { InRoom } from '@/components/instruments/pages/events'
import BeingBuilt from '@/components/stocks/research/BeingBuilt'
import ResearchChapter, { ChapterCard } from '@/components/stocks/research/ResearchChapter'
import DocumentLink from '@/components/ui/DocumentLink'
import MissingValue from '@/components/ui/MissingValue'
import type { Answer } from '@/lib/instruments/answer'
import { amountWords, MEASURES, measureNotes, NO_SHARE, reportWords, withoutWords, type CompanyDependencies } from '@/lib/instruments/dependence'
import { formatInstrumentDate } from '@/lib/instruments/format'
import styles from './ResearchViews.module.css'
import own from './WhatItDependsOn.module.css'

/** `here` is the same answer when it was there as the page was laid out. */
export type DependsOn = { answer: Promise<Answer<CompanyDependencies | null>>; here: Answer<CompanyDependencies | null> | null }

const SHARE = { kind: 'percent', part: true } as const
/** As tall as a report with much to say opens. The wide one is in the stylesheet: it depends on whether the detail stands beside. */
const ROOM = { phone: '59rem', wide: 'var(--opened)' }
/** What is said of the whole measure, so a bar is seen against all of it. */
const WHOLE = { sales: 'Share of all sales', operating_profit: 'Share of operating profit', debt: 'Share of all debt' } as const

/**
 * What a company depends on: the countries, currencies and goods that its last annual report names, each with its share. What no report
 * says in figures waits in words of its own.
 */
export default function WhatItDependsOn({ ticker, name, answer, here = null, waiting }: { ticker: string; name: string; /** The whole block as long as nobody answers. */ waiting: React.ReactNode } & Partial<DependsOn>) {
  const asked = here ?? answer
  const chapter = (inside: React.ReactNode, aside?: React.ReactNode) => <ResearchChapter id="depends-on" label="What it depends on" band aside={aside}>{inside}</ResearchChapter>
  const inRoom = (inside: React.ReactNode) => <div className={own.block}><InRoom room={ROOM} kept={!here}>{inside}</InRoom></div>
  if (!asked) return chapter(waiting)
  return (
    <Answered answer={asked} name="What it depends on" ticker={ticker} page={`/stocks/${encodeURIComponent(ticker)}/business`} limit="company" minHeight="calc(var(--notice) - 10rem)" around={(inside) => inRoom(chapter(inside))}>
      {(came) => {
        if (!came) return inRoom(chapter(waiting))
        const stated = came.measures.filter(({ state }) => state === 'stated'), report = <Report name={name} came={came} />
        if (!stated.length) return inRoom(chapter(<div className={own.main} data-pair="">{report}{COMING}</div>))
        return inRoom(chapter(
          <div className={own.main}>
            {stated.map((measure) => (
              <InstrumentPanel key={measure.key} title={MEASURES[measure.key]} meta={WHOLE[measure.key]} note={measureNotes(measure, came.currency).join(' ') || undefined}>
                <RankedBars even wide={10} ariaLabel={WHOLE[measure.key]} unit={SHARE} max={100} rows={measure.rows.map((row) => ({ key: row.key, name: row.name, href: row.href ?? undefined, value: row.share, missing: NO_SHARE.reason, basis: [amountWords(row.amounts), row.note].filter(Boolean).join(' · ') }))} />
              </InstrumentPanel>
            ))}
          </div>,
          <>{report}{COMING}</>,
        ))
      }}
    </Answered>
  )
}

/** What no report says in figures. */
const COMING = <BeingBuilt>Its main suppliers, its exposure to energy and the concentration of its customers are being added.</BeingBuilt>

/** The report itself, and what it says nothing of. */
function Report({ name, came: { report, later, measures } }: { name: string; came: CompanyDependencies }) {
  const without = measures.flatMap(({ key, state }) => (state === 'stated' ? [] : [{ key, state }]))
  return (
    <ChapterCard title="Annual report">
      <dl className={styles.facts}>
        {report ? <div><dt>Report</dt><dd><DocumentLink href={report.href} of={`${report.form} of ${name}`}>{reportWords(report)}</DocumentLink></dd></div> : later ? null : <div><dt>Report</dt><dd><MissingValue variant="label" reason="Not read" /></dd></div>}
        {without.map(({ key, state }) => <div key={key}><dt>Split of {MEASURES[key].toLowerCase()}</dt><dd>{state === 'stated_otherwise' ? withoutWords(key, state) : <MissingValue variant="label" reason={withoutWords(key, state)} />}</dd></div>)}
        {later ? <div><dt>{report ? 'Newer report' : 'Last report'}</dt><dd>Could not be read<br /><DocumentLink href={later.href} of={`${later.form} of ${name}`}>Filed {formatInstrumentDate(later.filed)}</DocumentLink></dd></div> : null}
      </dl>
    </ChapterCard>
  )
}
