'use client'

import { useRouter } from 'next/navigation'
import { useTransition } from 'react'
import SegmentedControl from '@/components/ui/SegmentedControl'
import { BareSelect } from '@/components/ui/Select'
import { labHref } from '@/lib/model-lab/ia'
import type { Forecasts } from '@/lib/model-lab/life/read'
import { LIFE, ORIGIN_WORDS } from '@/lib/model-lab/life/words'
import styles from './life.module.css'

export type Chosen = Readonly<{ state: string | null; model: string | null; origin: string | null }>
const WORD = { known: LIFE.known, waiting: LIFE.stillWaiting, hidden: LIFE.closed } as const

/** Which forecasts stand in the list. The choice is in the address, so a link opens the same list. What the backend cannot choose by is not drawn. */
export default function ForecastFilters({ filters, models, chosen }: { filters: NonNullable<Forecasts['filters']>; models: readonly Readonly<{ id: string; name: string }>[]; chosen: Chosen }) {
  const router = useRouter()
  const [busy, go] = useTransition()
  const choose = (part: Partial<Chosen>) => {
    const query = new URLSearchParams(Object.entries({ ...chosen, ...part }).flatMap(([name, value]) => (value ? [[name, value]] : [])))
    go(() => router.push(`${labHref.forecasts()}${query.size ? `?${query}` : ''}`, { scroll: false }))
  }
  const states = ['all', ...filters.states] as const
  return (
    <div className={styles.filters} aria-busy={busy || undefined} data-forecast-filters="">
      {filters.states.length > 1 ? <SegmentedControl options={states} optionDetails={Object.fromEntries(states.map((state) => [state, { label: state === 'all' ? LIFE.everyState : WORD[state] }]))} value={states.find((state) => state === chosen.state) ?? 'all'} ariaLabel={LIFE.which} onChange={(state) => choose({ state: state === 'all' ? null : state })} analyticsId="lab_forecasts_state" /> : null}
      {models.length > 1 ? <BareSelect className={styles.field} aria-label={LIFE.model} value={chosen.model ?? ''} onChange={(event) => choose({ model: event.target.value || null })}><option value="">{LIFE.allModels}</option>{models.map((model) => <option key={model.id} value={model.id}>{model.name}</option>)}</BareSelect> : null}
      {filters.origins.length > 1 ? <BareSelect className={styles.field} aria-label="Maker" value={chosen.origin ?? ''} onChange={(event) => choose({ origin: event.target.value || null })}><option value="">{LIFE.allMakers}</option>{filters.origins.map((origin) => <option key={origin} value={origin}>{ORIGIN_WORDS[origin]}</option>)}</BareSelect> : null}
      <span role="status" className={styles.said}>{busy ? LIFE.reading : ''}</span>
    </div>
  )
}
