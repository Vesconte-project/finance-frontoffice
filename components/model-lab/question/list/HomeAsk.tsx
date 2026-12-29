'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { labHref } from '@/lib/model-lab/ia'
import { EMPTY_BODY, keepDraft } from '@/lib/model-lab/question/draft'
import type { AskBody, AskStart } from '@/lib/model-lab/question/types'
import { LAB } from '@/lib/model-lab/question/words'
import QuestionBox from '../box/QuestionBox'
import QuestionRowLine from './QuestionRowLine'

/** The box and the last questions, on the home of the Lab. */
export type HomeAskProps = Readonly<{ start: AskStart }>

export default function HomeAsk({ start }: HomeAskProps) {
  const router = useRouter()
  const [busy, setBusy] = useState(false)
  // The question goes on in the Ask page: this tab keeps it, the address does not.
  const go = (part: Partial<AskBody>) => {
    setBusy(true)
    keepDraft({ ...EMPTY_BODY, ...part })
    router.push(labHref.ask())
  }
  return (
    <section aria-label={LAB.ask} className="min-w-0 space-y-3 rounded-md border border-[var(--line)] bg-[var(--surface)] px-4 py-4 sm:px-6" data-home-ask="">
      <QuestionBox text="" busy={busy} onAsk={(typed) => go({ typed })} onPick={(moves) => go({ moves })} />
      {start.last.length > 0 ? (
        <div>
          <div className="flex items-baseline justify-between gap-4">
            <h2 className="text-label-md font-medium text-content-primary">{LAB.last}</h2>
            <Link href={labHref.questions()} className="inline-flex min-h-6 items-center text-body-sm text-content-primary underline decoration-[var(--line-strong)] underline-offset-[3px] [@media(pointer:coarse)]:min-h-11">All runs</Link>
          </div>
          <ul>{start.last.map((row) => <QuestionRowLine key={row.run_id} row={row} />)}</ul>
        </div>
      ) : null}
    </section>
  )
}
