'use client'

import { useState } from 'react'
import DatedBars from '@/components/charts/DatedBars'
import ShareStream from '@/components/charts/ShareStream'
import { ChoiceControl, ChoiceRow } from '@/components/instruments/Choice'
import type { IndexMembers } from '@/lib/instruments/fund'
import styles from './ThenMembers.module.css'

/** What the index was made of on any year's end, and its ten largest on the same date. */
export default function ThenMembers({ groupings, frames }: IndexMembers['then']) {
  const [by, setBy] = useState(groupings[0].key)
  const [date, setDate] = useState(frames.at(-1)!.date)
  const shown = groupings.find((item) => item.key === by)!
  return (
    <div className={styles.root}>
      <div className={styles.stream}>
        <ShareStream key={by} ariaLabel="Members over time" parts={shown.parts} points={shown.points} dateLabel="Date" date={date} onDateChange={setDate} />
        <ChoiceRow><ChoiceControl options={groupings} value={by} onChange={setBy} label="Group" analyticsId="index_then_by" /></ChoiceRow>
      </div>
      <div className={styles.top}>
        <h3>Ten largest</h3>
        <DatedBars ariaLabel="Ten largest members" unit={{ kind: 'percent' }} frames={frames} dateLabel="Date" date={date} slider={false} />
      </div>
    </div>
  )
}
