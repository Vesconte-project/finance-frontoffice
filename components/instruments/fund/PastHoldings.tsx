'use client'

import { useState } from 'react'
import DatedBars from '@/components/charts/DatedBars'
import { ChoiceControl, ChoiceRow } from '@/components/instruments/Choice'
import styles from '@/components/instruments/Choice.module.css'
import type { DatedGrouping } from '@/lib/instruments/fund'

/** What it held on any date, by company, sector or country. The date stays when the grouping changes. */
export default function PastHoldings({ groupings, ariaLabel = 'Largest holdings' }: { groupings: readonly DatedGrouping[]; ariaLabel?: string }) {
  const [by, setBy] = useState(groupings[0].key)
  const [date, setDate] = useState(groupings[0].frames.at(-1)!.date)
  const shown = groupings.find((item) => item.key === by)!
  return (
    <div className={styles.root}>
      <DatedBars key={by} ariaLabel={ariaLabel} unit={{ kind: 'percent', decimals: 2, part: true }} frames={shown.frames} dateLabel="Date" date={date} onDateChange={setDate} />
      <ChoiceRow><ChoiceControl options={groupings} value={by} onChange={setBy} label="By" analyticsId="fund_past_by" /></ChoiceRow>
    </div>
  )
}
