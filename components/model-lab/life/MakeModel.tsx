'use client'

import { ChevronDown } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useRef, useState } from 'react'
import AddThing from '@/components/model-lab/question/box/AddThing'
import { buttonClass } from '@/components/ui/Button'
import Menu from '@/components/ui/Menu'
import { describeError } from '@/lib/model-lab/client'
import { labHref } from '@/lib/model-lab/ia'
import { coins } from '@/lib/model-lab/life/words'
import { question } from '@/lib/model-lab/question/client'
import { keepDraft } from '@/lib/model-lab/question/draft'
import { lengthParts, setMoves, settingOptions, valueKey, valuesOf } from '@/lib/model-lab/question/find'
import { count } from '@/lib/model-lab/question/numbers'
import type { Ask, Measure, Move } from '@/lib/model-lab/question/types'
import { REFUSAL_WORDS } from '@/lib/model-lab/question/words'
import styles from './life.module.css'

/**
 * A forecast as one sentence with its places to fill. The server writes the question at each change, as on the page to ask,
 * and "Make it" opens that page with it. Nothing is paid here.
 */
export default function MakeModel({ first }: { first: Ask }) {
  const router = useRouter()
  const [ask, setAsk] = useState(first)
  const [busy, setBusy] = useState(false)
  const [says, setSays] = useState('')
  const [adding, setAdding] = useState<'about' | 'reads' | null>(null)
  const about = useRef<HTMLButtonElement>(null), box = useRef<HTMLDivElement>(null)
  const what = ask.parts.find((part) => part.role === 'about')
  const reads = ask.parts.filter((part) => part.role === 'reads')
  const ahead = what?.settings.find((setting) => setting.kind === 'length')

  async function act(moves: readonly Move[]) {
    if (busy) return
    setBusy(true)
    setSays('')
    try {
      const next = await question.ask({ question: ask.question, from: ask.from, dropped: ask.dropped, typed: null, moves })
      if (next.refusal || next.question === null) setSays(next.refusal ? REFUSAL_WORDS[next.refusal.code] : 'That needs the page to ask.')
      else setAsk(next)
    } catch (error) {
      setSays(describeError(error))
    } finally {
      setBusy(false)
    }
  }
  const close = () => { const from = adding; setAdding(null); if (from === 'about') about.current?.focus(); else box.current?.querySelector<HTMLElement>('[data-slot="reads"] button')?.focus() }
  const aheadText = ahead ? (() => { const now = lengthParts(valuesOf(ahead)[0]); return now ? `the next ${now.n === 1 ? now.unit.replace(/s$/, '') : `${count(now.n)} ${now.unit}`}` : settingOptions(ahead).find(({ value }) => valueKey(value) === valueKey(ahead.value))?.label ?? 'its own time' })() : null
  return (
    <div ref={box} aria-busy={busy || undefined}>
      <div className={styles.sentence}>
        Forecast{' '}
        <span className={styles.slotBox}><button ref={about} type="button" className={styles.slot} aria-expanded={adding === 'about'} aria-label={`What to forecast: ${what?.name ?? 'not chosen'}`} onClick={() => setAdding(adding === 'about' ? null : 'about')}>{what?.name ?? 'something'}<ChevronDown size={16} aria-hidden="true" /></button></span>
        {ahead && aheadText ? <>{' '}for{' '}<span className={styles.slotBox}><Menu label={`How far ahead: ${aheadText}`} className={styles.slot} disabled={busy} items={settingOptions(ahead).map(({ key, label, value }) => ({ id: key, label, checked: key === valueKey(ahead.value), onSelect: () => void act(setMoves(ahead, value)) }))}>{aheadText}<ChevronDown size={16} aria-hidden="true" /></Menu></span></> : null}
        , by reading{' '}
        <span className={styles.slotBox} data-slot="reads">
          <Menu label={`What it reads: ${count(reads.length)}`} className={styles.slot} disabled={busy} items={[
            ...reads.map((part) => ({ id: part.line, label: `Leave out ${part.name}`, detail: part.how ?? undefined, onSelect: () => void act([{ do: 'remove', line: part.line }]) })),
            { id: 'add', label: 'Add a thing', separated: reads.length > 0, onSelect: () => setAdding('reads') },
          ]}>{reads.length ? `${count(reads.length)} ${reads.length === 1 ? 'thing' : 'things'} you choose` : 'things you choose'}<ChevronDown size={16} aria-hidden="true" /></Menu>
        </span>
      </div>
      {adding ? (
        <AddThing key={adding} role={adding} busy={busy} onClose={close} onPick={(moves) => { close(); void act(moves) }}
          movesOf={adding === 'about' && what ? (measure: Measure) => [{ do: 'measure', line: what.line, concept: measure.concept, thing: measure.thing, detail: measure.detail }] : undefined} />
      ) : null}
      <div className={styles.askRow}>
        <button type="button" className={buttonClass()} aria-disabled={busy || undefined} onClick={() => {
          if (busy) return
          keepDraft({ question: ask.question, from: ask.from, dropped: ask.dropped, typed: null, moves: [] })
          router.push(labHref.ask())
        }}>Make it</button>
        <span className={styles.fine}>Making it is free.{ask.price ? ` A test of this one on the past costs ${coins(ask.price.amount, ask.price.unit)}${ask.price.provisional ? ', an example price' : ''}.` : ''}</span>
      </div>
      <p role="status" className={styles.said}>{says}</p>
    </div>
  )
}
