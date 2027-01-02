'use client'

import { useState } from 'react'
import { buttonClass } from '@/components/ui/Button'
import { question } from '@/lib/model-lab/question/client'
import { RESULT } from '@/lib/model-lab/question/words'
import type { From, Move, Stop } from '@/lib/model-lab/question/types'
import { useAsk } from './useAsk'

/** One button that asks again with a change of the server. */
export function AskWith({ from, moves, children }: { from: From; moves: readonly Move[]; children: React.ReactNode }) {
  const ask = useAsk()
  return <button type="button" className={buttonClass({ size: 'sm', variant: 'secondary' })} onClick={() => ask(from, moves)}>{children}</button>
}

/** What a stop offers: a change that makes the question run, or a request for the data that is missing. */
export function StopOffers({ offers, from, text, questionId }: { offers: Stop['offers']; from: From; text: string; questionId: string }) {
  const [asked, setAsked] = useState<'no' | 'sending' | 'yes' | 'failed'>('no')
  async function askForData() {
    if (asked === 'sending' || asked === 'yes') return
    setAsked('sending')
    try {
      await question.askForData({ text, question_id: questionId })
      setAsked('yes')
    } catch {
      setAsked('failed')
    }
  }
  return (
    <>
      {offers.map((offer) => offer.do === 'ask_for_data'
        ? <button key={offer.do} type="button" data-in-person="" className={buttonClass({ size: 'sm', variant: 'secondary' })} aria-disabled={asked === 'sending' || asked === 'yes' || undefined} onClick={() => void askForData()}>{asked === 'yes' ? RESULT.askedData : offer.says}</button>
        : <AskWith key={offer.do} from={from} moves={offer.moves}>{offer.says}</AskWith>)}
      <span role="status" className={asked === 'failed' ? 'text-body-sm text-content-primary' : 'sr-only'}>{asked === 'yes' ? RESULT.askedData : asked === 'failed' ? RESULT.keepFailed : ''}</span>
    </>
  )
}
