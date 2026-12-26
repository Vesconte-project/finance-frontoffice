'use client'

import { useState, type ReactNode } from 'react'
import Answered from '@/components/instruments/Answered'
import { ChoiceControl, ChoiceRow } from '@/components/instruments/Choice'
import InPlaceOf from '@/components/instruments/InPlaceOf'
import InstrumentPanel from '@/components/instruments/InstrumentPanel'
import RankedBars from '@/components/instruments/RankedBars'
import type { Answer } from '@/lib/instruments/answer'
import { askedOf, beforeWords, CHANCE, chanceWords, choiceOf, newerWords, notesOf, openOn, overWords, rateWords, type Chances } from '@/lib/instruments/probabilities'
import styles from './Probabilities.module.css'

const TITLE = 'Rate probabilities'

/** The ranges of one target, the highest on top as on the scale of a rate, each with its chance and what that was in the survey before. */
function Likely({ came }: { came: Chances }) {
  const [chosen, choose] = useState(openOn(came).key), shown = came.targets.find(({ key }) => key === chosen) ?? came.targets[0]
  const most = chanceWords(shown), over = overWords(shown), newer = newerWords(came, shown), { rate, before, rows } = shown
  const moved = before && rows.some((row) => row.before !== null), held = rows.find(({ holdsRate }) => holdsRate)
  return (
    <InstrumentPanel meta={askedOf(came, shown)} note={notesOf(shown).join(' ') || undefined}>
      <div className={styles.targets}><ChoiceRow><ChoiceControl label="Date" options={came.targets.map((target) => ({ key: target.key, label: choiceOf(target) }))} value={shown.key} onChange={choose} analyticsId="bank_chance_date" /></ChoiceRow></div>
      <div className={styles.said} aria-live="polite">
        {most ? <p><strong>{most.chance}</strong> {most.of}</p> : null}
        {over || newer ? <p>{[over, newer].filter(Boolean).join(' ')}</p> : null}
      </div>
      <RankedBars
        key={shown.key} even bothEnds opens={rows.length} ariaLabel={`Chance of each range of the rate, ${choiceOf(shown)}`} unit={CHANCE} selected={held?.key} beforeLabel={moved ? `Survey of ${before.edition}` : undefined}
        rows={rows.map((row) => ({
          key: row.key, name: row.name, value: row.chance, ...(row.before === null ? {} : { before: row.before }),
          basis: [...(rate && row === held ? [rateWords(rate)] : []), ...(before && row.before !== null && row.before !== row.chance ? [beforeWords(row.before, before.edition)] : [])].join(' · ') || undefined,
        }))}
      />
    </InstrumentPanel>
  )
}

/** It is the last block of its tab: one that comes late grows down from the top of its place, and moves nothing but the line that says who published the figures. */
export function RateProbabilities({ chances, here, waiting, ...at }: {
  name: string
  /** The address the reader is at. */
  page: string
  /** The tab's first answer, which says for all of them that a limit is reached. */
  first: Promise<Answer<unknown>>
  chances: Promise<Answer<Chances | null>>
  /** The same, when it was here as the page was laid out. */
  here: Answer<Chances | null> | null
  /** The place that waits, where no survey says it. */
  waiting: ReactNode
}) {
  return (
    <Answered answer={here ?? chances} ticker={at.name} {...at} name={TITLE} limit="instrument" around={(inside) => <InPlaceOf place={waiting}>{inside}</InPlaceOf>}>
      {(came) => (came ? <Likely came={came} /> : waiting)}
    </Answered>
  )
}
