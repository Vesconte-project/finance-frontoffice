'use client'

import { useState } from 'react'
import type { ForecastQuery } from '@/lib/model-lab/life/api'
import { life } from '@/lib/model-lab/life/client'
import { csvCell } from '@/lib/model-lab/life/csv'
import { againstOf, LIFE } from '@/lib/model-lab/life/words'
import styles from './life.module.css'

const HEAD = ['name', 'statement', 'version', 'made_by', 'locked_at', 'thing', 'from', 'until', 'forecast', 'unit', 'simplest_guess', 'what_came', 'known_at', 'state', 'against_the_simplest_guess', 'sha256'] as const

/** The whole list as a file, read page by page from the address that the JSON has, and written in the reader's browser. */
export default function DownloadForecasts({ query, names }: { query: ForecastQuery; names: Readonly<Record<string, string>> }) {
  const [state, setState] = useState<'idle' | 'busy' | 'failed'>('idle')
  async function make() {
    if (state === 'busy') return
    setState('busy')
    try {
      const rows: string[] = [HEAD.join(',')]
      for (let cursor: string | null = null; ;) {
        const page = await life.forecasts({ ...query, cursor, limit: 100 })
        for (const item of page.items) {
          // A forecast of more things than the list carries has the rest under its own address.
          let places = item.places
          for (let after: string | null = String(places.length); after !== null && places.length < item.held;) {
            const own = await life.forecasts({ statement: item.statement, cursor: after, limit: 100 })
            places = [...places, ...(own.items[0]?.places ?? [])]
            after = own.next_cursor
          }
          for (const place of places) rows.push([item.name ?? names[item.question_id] ?? null, item.statement, item.version, item.origin, item.sealed_at, place.thing_name ?? place.thing, place.moment, place.until, place.said, item.unit, place.usual, place.came, place.known, item.hidden ?? place.state, againstOf(place, item), item.seal.sha256].map(csvCell).join(','))
        }
        if (!page.next_cursor) break
        cursor = page.next_cursor
      }
      const href = URL.createObjectURL(new Blob([`${rows.join('\r\n')}\r\n`], { type: 'text/csv;charset=utf-8' }))
      const link = document.createElement('a')
      link.href = href
      link.download = 'vesconte-forecasts.csv'
      link.click()
      setTimeout(() => URL.revokeObjectURL(href), 1000)
      setState('idle')
    } catch {
      setState('failed')
    }
  }
  return (
    <>
      <button type="button" data-in-person="" className={styles.quiet} aria-disabled={state === 'busy' || undefined} onClick={() => void make()}>{state === 'busy' ? LIFE.downloading : LIFE.download}</button>
      <span role="status" className={styles.said}>{state === 'failed' ? LIFE.downloadFailed : ''}</span>
    </>
  )
}
