'use client'

import { useState } from 'react'
import { ChevronDown } from 'lucide-react'
import type { ForecastQuery } from '@/lib/model-lab/life/api'
import { life } from '@/lib/model-lab/life/client'
import type { Forecast, LineUnit } from '@/lib/model-lab/life/read'
import { LIFE } from '@/lib/model-lab/life/words'
import { count } from '@/lib/model-lab/question/numbers'
import ForecastTable, { type Guess } from './ForecastTable'
import styles from './life.module.css'

/** Forecasts a part at a time: the ones at hand first, then the next page of the same question to the backend. */
export default function MoreForecasts({ first, next, query, names, caption, short = false, shown = 6, total = null, guess, unit }: Readonly<{ first: readonly Forecast[]; next: string | null; query: ForecastQuery; names?: Readonly<Record<string, string>>; caption: string; short?: boolean; shown?: number; /** How many there are, where the backend says it. */ total?: number | null; guess?: Guess; /** The unit of the model, for forecasts that come without a code of their own. */ unit?: LineUnit }>) {
  const [items, setItems] = useState(first)
  const [cursor, setCursor] = useState(next)
  const [many, setMany] = useState(shown)
  const [state, setState] = useState<'idle' | 'busy' | 'failed'>('idle')
  const left = items.length > many || cursor !== null
  async function more() {
    if (state === 'busy') return
    if (items.length > many) { setMany(many + 25); if (items.length > many + 25 || cursor === null) return }
    setState('busy')
    try {
      const page = await life.forecasts({ ...query, cursor, limit: 50 })
      const all = [...items, ...page.items]
      setItems(all); setCursor(page.next_cursor); setMany((now) => Math.max(now, items.length) + 25); setState('idle')
    } catch {
      setState('failed')
    }
  }
  return (
    <>
      <ForecastTable forecasts={items.slice(0, many)} names={names} caption={caption} short={short} guess={guess} unit={unit} />
      {left ? <button type="button" className={styles.tell} aria-disabled={state === 'busy' || undefined} onClick={() => void more()}>{state === 'busy' ? LIFE.reading : total !== null && total > many ? `${count(total - many)} more` : LIFE.more}<ChevronDown size={14} aria-hidden="true" /></button> : null}
      <p role="status" className={styles.said}>{state === 'failed' ? LIFE.moreFailed : ''}</p>
    </>
  )
}
