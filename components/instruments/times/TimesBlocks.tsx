'use client'

import { Suspense, use, type ReactNode } from 'react'
import FallsChart from '@/components/charts/FallsChart'
import Answered from '@/components/instruments/Answered'
import InPlaceOf from '@/components/instruments/InPlaceOf'
import InstrumentPanel from '@/components/instruments/InstrumentPanel'
import SwitchPanel, { type PanelChoice } from '@/components/instruments/SwitchPanel'
import FallsBeside from '@/components/instruments/times/FallsBeside'
import ReturnsByPeriod from '@/components/instruments/times/ReturnsByPeriod'
import ResearchChapter from '@/components/stocks/research/ResearchChapter'
import MissingValue from '@/components/ui/MissingValue'
import type { Answer } from '@/lib/instruments/answer'
import { JOINED } from '@/lib/instruments/markets'
import { FALLS_TITLE, fallsDrawn, fallsMeta, fallsNone, fallsSaid, fundNote, noInflation, periodsNone, periodsWords, RETURNS_TITLE, type LineOf, type Times } from '@/lib/instruments/times'
import styles from './Times.module.css'

type Block = {
  name: string
  page: string
  /** The page's first answer: what stops both is said by it alone. */
  first?: Promise<Answer<unknown>>
  limit?: 'company' | 'instrument'
  times: Promise<Answer<Times | null>>
  /** The same, when it was here as the page was laid out: it is then as tall as it is. Late, it keeps the room of a usual one. */
  here: Answer<Times | null> | null
  /** The reader chose which line of it to read, a grade or a maturity: both blocks name it. */
  chosen?: boolean
  /** The id of its chapter, where the page draws none around it: what has nothing to say is then not on the page. */
  chapter?: string
  /** That chapter has the other background, where the page alternates them. */
  band?: boolean
  /** Whose usual number of falls and of years of high inflation gives the room of one that comes late: six falls and two times otherwise. */
  usual?: 'coin' | 'commodity' | 'long' | 'index' | 'country'
  /** What says what the block will show, while the backend does not know the question. */
  waiting: ReactNode
}

/** What else is said under the same heading, as other views of the panel: this one is the first, and the one it opens on. Each view waits for its own answer and holds back no other. */
export type Beside = {
  /** The first is the choice between this block and the others. */
  choices: readonly [PanelChoice, ...PanelChoice[]]
  metas: Readonly<Record<string, ReactNode>>
  notes: Readonly<Record<string, ReactNode>>
  views: Readonly<Record<string, ReactNode>>
}
/** A block: what is over it, itself, and what is under it. */
type Said = { meta?: ReactNode; note?: ReactNode; body: ReactNode }

/** One of the two blocks: both are of one answer. */
function Of({ title, room, times, here, waiting, name, page, first, limit = 'instrument', chapter, band, beside, children }: Block & { title: string; room: string; beside?: Beside; children: (times: Times) => Said }) {
  const within = (inside: ReactNode) => (chapter ? <ResearchChapter id={chapter} label={title} band={band}>{inside}</ResearchChapter> : inside)
  const kept = (inside: ReactNode) => (here ? inside : <InPlaceOf place={<div className={room} />}><div>{inside}</div></InPlaceOf>)
  const at = { answer: here ?? times, name: title, ticker: name, page, first, limit, compact: true }
  if (!beside) return (
    <Answered {...at} around={(inside) => within(here ? inside : <InPlaceOf place={<div className={room} />}>{inside}</InPlaceOf>)}>
      {(data) => {
        if (!data) return within(kept(waiting))
        const { meta, note, body } = children(data)
        return within(kept(<InstrumentPanel meta={meta} note={note}>{body}</InstrumentPanel>))
      }}
    </Answered>
  )
  const { choices, metas, notes, views } = beside, key = choices[0].options[0].key
  const part = (which: 'meta' | 'note') => <Suspense><Part times={at.answer}>{(data) => children(data)[which]}</Part></Suspense>
  return (
    <div className={styles.whole}>
      {first ? <Suspense><Stopped first={first} times={at.answer} /></Suspense> : null}
      {kept(
        <SwitchPanel
          choices={choices} metas={{ [key]: part('meta'), ...metas }} notes={{ [key]: part('note'), ...notes }}
          views={{ [key]: <div className={styles.first} data-first=""><Answered {...at} around={(inside) => <InPlaceOf place={null}>{inside}</InPlaceOf>}>{(data) => (data ? children(data).body : waiting)}</Answered></div>, ...views }}
        />,
      )}
    </div>
  )
}
function useCame<T>(answer: Promise<Answer<T>> | Answer<T>): Answer<T> {
  return 'state' in answer ? answer : use(answer)
}
/** What stands over or under a view, once its answer is here. */
function Part({ times, children }: { times: Promise<Answer<Times | null>> | Answer<Times | null>; children: (times: Times) => ReactNode }) {
  const came = useCame(times)
  return came.state === 'ready' && came.data ? children(came.data) ?? null : null
}
/** Marks a panel whose first view was stopped by what the page's first answer says already, once for the page. */
function Stopped({ first, times }: { first: Promise<Answer<unknown>>; times: Promise<Answer<Times | null>> | Answer<Times | null> }) {
  const { state } = useCame(times)
  return (state === 'limit' || state === 'unkept' || state === 'refused') && use(first).state === state ? <span data-stopped="" hidden /> : null
}
/** A step from one contract to the next is in the line, and nobody earned it. */
const joinedNote = (rows: readonly (LineOf | null)[]) => (rows.some((row) => row?.basis === 'front_contract') ? JOINED : undefined)
const notes = (...all: readonly (string | null | undefined)[]) => all.filter(Boolean).join(' ') || undefined
const without = (title: string, reason: string): Said => ({ body: <MissingValue variant="label" subject={title} reason={reason} /> })

/** Every fall of shares of 20% or more: an index's own, or the home or the world's with what the instrument did over the same dates. */
export function FallsBlock(block: Block & { beside?: Beside }) {
  return (
    <Of {...block} title={FALLS_TITLE} room={`${styles.fallsRoom} ${styles[block.usual ?? 'six']}`}>
      {({ id, kind, currency, falls }) => {
        const { missing, list, of } = falls
        if (missing || !list) return without(FALLS_TITLE, fallsNone(falls, kind))
        return {
          meta: fallsMeta({ ...falls, list }, { id, name: block.name, currency, chosen: block.chosen }), note: notes(fundNote(list, 'falls'), joinedNote(falls.rows.map(({ own }) => own))),
          body: (
            <div className={styles.body}>
              <p className={styles.said}>{fallsSaid(falls, list)}</p>
              {of === 'own' ? <FallsChart ariaLabel={`${list.index.name}, below the last high`} data={fallsDrawn(falls)} /> : <FallsBeside falls={falls} list={list} name={block.name} />}
            </div>
          ),
        }
      }}
    </Of>
  )
}

/** 1, 3 and 10 years and since the first one, then the years of high inflation, on one scale. `title`: that of its chapter. */
export function ReturnsBlock({ title = RETURNS_TITLE, ...block }: Block & { title?: string; beside?: Beside }) {
  return (
    <Of {...block} title={title} room={`${styles.returnsRoom} ${styles[block.usual ?? 'six']}`}>
      {({ id, kind, currency, falls, periods }) => {
        const { measure, missing } = periods
        if (missing || !measure) return without(title, periodsNone(missing ?? 'no_value', falls.missing, kind))
        // The periods of a country are those of the index whose falls it has.
        const own = falls.of === 'own' ? falls.list : null, { meta } = periodsWords({ ...periods, measure }, { kind, currency, of: own && own.index.id !== id ? own.index.name : null, chosen: block.chosen })
        return { meta: meta || undefined, note: notes(fundNote(own, 'returns'), noInflation(periods), joinedNote([...periods.today, ...periods.runs])), body: <ReturnsByPeriod periods={periods} measure={measure} kind={kind} currency={currency} label={title} /> }
      }}
    </Of>
  )
}
