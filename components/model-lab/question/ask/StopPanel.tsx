'use client'

import { useState } from 'react'
import { buttonClass } from '@/components/ui/Button'
import { describeError } from '@/lib/model-lab/client'
import { formatFullDay } from '@/lib/format-date'
import { question } from '@/lib/model-lab/question/client'
import type { Move, Stop } from '@/lib/model-lab/question/types'
import { ASK, stopSays } from '@/lib/model-lab/question/words'
import AskNotice, { type AskState } from './AskNotice'
import styles from './Ask.module.css'

const STATES: Readonly<Record<Stop['kind'], AskState>> = { not_held: 'lab.question.ask-not-held', no_right: 'lab.question.ask-no-right', cannot_be_calculated: 'lab.question.ask-not-calculated' }

/** What stands in the place of Run when the question cannot run: the cause, and what can be done. */
export default function StopPanel({ stop, questionId, onMove, onEdit }: Readonly<{ stop: Stop; questionId: string | null; onMove: (moves: readonly Move[]) => void; onEdit: () => void }>) {
  const [asked, setAsked] = useState<Readonly<{ on: string } | { failed: string } | 'asking'> | null>(stop.asked_for ? { on: stop.asked_for } : null)
  const on = asked && typeof asked === 'object' && 'on' in asked ? asked.on : null
  const askFor = async () => {
    if (asked === 'asking' || !stop.text) return
    setAsked('asking')
    try {
      setAsked({ on: (await question.askForData({ text: stop.text, question_id: questionId })).asked_at })
    } catch (error) {
      setAsked({ failed: describeError(error) })
    }
  }
  return (
    <div className={styles.stop} data-stop={stop.code}>
      <AskNotice id={STATES[stop.kind]} says={stopSays(stop)} actions={(primary) => (
        <>
          {stop.offers.map((offer, i) => (offer.do === 'ask_for_data' ? (
            on ? null : <button key={offer.do} type="button" data-in-person="" className={buttonClass()} aria-disabled={asked === 'asking' || undefined} onClick={() => void askFor()}>{offer.says}</button>
          ) : <button key={`${offer.do}-${i}`} type="button" className={styles.quiet} onClick={() => onMove(offer.moves)}>{offer.says}</button>))}
          <button type="button" className={styles.quiet} onClick={onEdit}>{primary}</button>
        </>
      )} />
      <p className={styles.askedLine} role="status">{on ? `${ASK.askedOn} ${formatFullDay(on.slice(0, 10))}.` : asked && typeof asked === 'object' && 'failed' in asked ? asked.failed : ''}</p>
    </div>
  )
}
