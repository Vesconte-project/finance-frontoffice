'use client'

import { useState } from 'react'
import { buttonClass } from '@/components/ui/Button'
import { describeError } from '@/lib/model-lab/client'
import { question } from '@/lib/model-lab/question/client'
import { count } from '@/lib/model-lab/question/numbers'
import type { Answer, ThingsNotUsedRead } from '@/lib/model-lab/question/types'
import { UNUSED_WORDS } from '@/lib/model-lab/question/words'
import styles from './parts.module.css'

type Why = keyof typeof UNUSED_WORDS

/** The things that gave nothing to the answer: how many for each reason, and their names when they are asked for. */
export default function ThingsNotUsed({ answer }: { answer: Answer }) {
  const [read, setRead] = useState<ThingsNotUsedRead | null>(null)
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState<string | null>(null)
  const things = answer.counted?.things_not_used
  if (!things?.count) return null

  async function more() {
    if (busy) return
    setBusy(true)
    setFailed(null)
    try {
      const page = await question.thingsNotUsed(answer.test_id, { version: answer.version?.number, cursor: read?.next_cursor })
      setRead((before) => ({ ...page, items: [...(before?.items ?? []), ...page.items] }))
    } catch (error) {
      setFailed(describeError(error))
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className={styles.stack} aria-label="Things not used" data-things-not-used="">
      <h4 className="text-label-md font-medium text-content-primary">Things not used: {count(things.count)}</h4>
      <ul className="space-y-1">{Object.entries(things.because).map(([why, many]) => <li key={why}>{UNUSED_WORDS[why as Why]}: {count(many)}</li>)}</ul>
      {read ? <ul className="columns-1 gap-8 space-y-1 sm:columns-2">{read.items.map((item) => <li key={item.thing} className="break-inside-avoid">{item.name}: {UNUSED_WORDS[item.because].toLowerCase()}</li>)}</ul> : null}
      {read && !read.next_cursor && things.written < things.count ? <p>The names of {count(things.written)} of them are kept.</p> : null}
      {failed ? <p role="alert">{failed}</p> : null}
      {!read || read.next_cursor ? <div><button type="button" onClick={() => void more()} aria-disabled={busy || undefined} className={buttonClass({ variant: 'secondary', size: 'sm' })}>{read ? 'Show more' : 'Show names'}</button></div> : null}
    </section>
  )
}
