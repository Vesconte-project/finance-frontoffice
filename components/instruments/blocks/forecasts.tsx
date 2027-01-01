'use client'

import type { CSSProperties, ReactNode } from 'react'
import Answered from '@/components/instruments/Answered'
import { Forecasts, PathHistory, PathNow, PathsPast } from '@/components/instruments/economy/Forecasts'
import styles from '@/components/instruments/economy/Forecasts.module.css'
import type { Answer } from '@/lib/instruments/answer'
import { areHeld, havePath, type InstrumentForecasts } from '@/lib/instruments/forecasts'

/** The forecasts in the places of a page: the tab of an indicator, and the blocks of `being-built.ts` for a central bank. */

type Came = Promise<Answer<InstrumentForecasts | null>>
type At = { name: string; /** The address the reader is at. */ page: string; forecasts: Came; /** The same, when it was here as the page was laid out: a block then takes the height it has. */ here?: Answer<InstrumentForecasts | null> | null }
type Room = { phone: string; wide: string }

/** `room` is the height a block on its way is given and keeps, whatever it turns out to be. */
const roomed = (room: Room, here: At['here']) => function InRoom(inside: ReactNode) { return here ? inside : <div className={styles.room} style={{ '--room': room.wide, '--room-phone': room.phone } as CSSProperties}>{inside}</div> }

export function ForecastsTab({ forecasts, here, name, page }: At) {
  const around = roomed({ phone: '80rem', wide: '50rem' }, here)
  return (
    <Answered answer={forecasts} name="Forecasts" ticker={name} page={page} limit="instrument" minHeight="var(--notice, 12rem)" around={around}>
      {(came) => around(areHeld(came) ? <Forecasts came={came} /> : null)}
    </Answered>
  )
}

/** `waiting` is the place that waits, drawn where the backend has nothing for it. An answer in hand is in the page from the start: as a promise, it could come after a lower place. The first block says for all that a limit is reached. */
function Path({ title, room, first = false, waiting, forecasts, here, name, page, children }: At & { title: string; room: Room; first?: boolean; waiting: ReactNode; children: (came: InstrumentForecasts) => ReactNode }) {
  const around = roomed(room, here)
  return (
    <Answered answer={here ?? forecasts} name={title} ticker={name} page={page} first={first ? undefined : forecasts} limit="instrument" minHeight="var(--notice, 12rem)" around={around}>
      {(came) => around(havePath(came) ? children(came) : waiting)}
    </Answered>
  )
}
type Place = At & { waiting: ReactNode }
export const RatePath = (at: Place) => <Path {...at} first title="Expected rate path" room={{ phone: '42.5rem', wide: '38rem' }}>{(came) => <PathNow came={came} />}</Path>
export const RateHistory = (at: Place) => <Path {...at} title="Expected rate history" room={{ phone: '38.5rem', wide: '35.5rem' }}>{(came) => <PathHistory came={came} />}</Path>
export const RatePaths = (at: Place) => <Path {...at} title="Past paths" room={{ phone: '41.5rem', wide: '42.5rem' }}>{(came) => <PathsPast came={came} />}</Path>
