'use client'

import { useState } from 'react'
import { buttonClass } from '@/components/ui/Button'
import { formatFullDay } from '@/lib/format-date'
import { question } from '@/lib/model-lab/question/client'
import type { Move, Stop } from '@/lib/model-lab/question/types'
import { ASK, STOP_TITLES, stopSays } from '@/lib/model-lab/question/words'
import { ModelLabError } from '@/lib/model-lab/contract'
import AskNotice from './AskNotice'
import styles from './Ask.module.css'

/** What stands in the place of Run when the question cannot run: the cause, and what can be done. */
export default function StopPanel({ stop, onMove }: Readonly<{ stop: Stop; onMove: (moves: readonly Move[]) => void }>) {
  const [asked, setAsked] = useState<Readonly<{ on: string } | { failed: string } | 'asking'> | null>(stop.asked_for ? { on: stop.asked_for } : null)
  const on = asked && typeof asked === 'object' && 'on' in asked ? asked.on : null
  const askFor = async () => {
    if (asked === 'asking' || !stop.text) return
    setAsked('asking')
    try {
      setAsked({ on: (await question.askForData({ text: stop.text, question_id: null })).asked_at })
    } catch (error) {
      setAsked({ failed: error instanceof ModelLabError ? error.message : new ModelLabError('upstream').message })
    }
  }
  return (
    <div className={styles.stop} data-stop={stop.code}>
      <AskNotice status="warning" label={ASK.warning} title={STOP_TITLES[stop.kind]} says={stopSays(stop)} actions={(
        <>
          {stop.offers.map((offer, i) => (offer.do === 'ask_for_data' ? (
            on ? null : <button key={offer.do} type="button" className={buttonClass()} aria-disabled={asked === 'asking' || undefined} onClick={() => void askFor()}>{offer.says}</button>
          ) : <button key={`${offer.do}-${i}`} type="button" className={styles.quiet} onClick={() => onMove(offer.moves)}>{offer.says}</button>))}
        </>
      )} />
      <p className={styles.askedLine} role="status">{on ? `${ASK.askedOn} ${formatFullDay(on.slice(0, 10))}.` : asked && typeof asked === 'object' && 'failed' in asked ? asked.failed : ''}</p>
    </div>
  )
}
