'use client'

import { useRouter } from 'next/navigation'
import { useRef, useState } from 'react'
import { buttonClass } from '@/components/ui/Button'
import { cn } from '@/lib/utils'
import type { AlertReplay, PanelAlertKey, PanelAlerts, PanelSummary } from '@/lib/model-lab/contract'
import { labFetch } from '@/lib/model-lab/client'
import { formatDayRange, formatMonthYearTick } from '@/lib/format-date'
import { Section } from '../ui'
import RetryDialog from './RetryDialog'
import { Stepper } from './RuleEditor'
import styles from './panel.module.css'

const ALERTS: readonly (readonly [PanelAlertKey, string, string])[] = [
  ['reached', 'Agreement reached', 'A stock gets the agreement the rule asks for.'],
  ['flip', 'A stock flips', 'A flagged stock stops being flagged, or the other way round.'],
  ['collapse', 'Agreement collapses', 'Agreement falls a lot in a single day.'],
  ['spec', 'The specialists change', 'The models with a good record in today’s conditions change.'],
  ['blind', 'Conditions nobody covers', 'Conditions arrive that none of the models has a good record in.'],
]
const CHANNELS = [['app', 'In the app'], ['email', 'Email'], ['push', 'Push']] as const

const W = 720
const H = 64
const BASE = H - 12

/** The market over the replayed days, with an ink tick under every day the alert would have fired. */
function ReplayStrip({ replay, on, name }: { replay: AlertReplay; on: boolean; name: string }) {
  const values = replay.market
  const count = values.length
  if (count === 0) return null
  const min = Math.min(...values)
  const max = Math.max(...values)
  const x = (i: number) => (count > 1 ? (i / (count - 1)) * W : W / 2)
  const y = (v: number) => 4 + (1 - (v - min) / Math.max(1e-9, max - min)) * (BASE - 14)
  const ink = on ? 'var(--text)' : 'var(--text-muted)'
  const first = replay.dates[0]
  const last = replay.dates[replay.dates.length - 1]
  const middle = replay.dates[Math.floor((replay.dates.length - 1) / 2)]
  return (
    <div>
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role="img" aria-label={`${name}: ${replay.events.length} times over these days, the market line behind`} className={styles.replay}>
        <line x1="0" x2={W} y1={BASE} y2={BASE} stroke="var(--line)" vectorEffect="non-scaling-stroke" />
        <path d={values.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join(' ')} fill="none" stroke="var(--line-strong)" strokeWidth="1.25" vectorEffect="non-scaling-stroke" />
        {replay.events.map((e, i) => (
          <g key={i}>
            <line x1={x(e.index)} x2={x(e.index)} y1={y(values[e.index] ?? min)} y2={BASE} stroke={ink} strokeOpacity={0.35} strokeDasharray="2 2" vectorEffect="non-scaling-stroke" />
            <rect x={x(e.index) - 1.5} y={BASE} width="3" height="9" fill={ink} />
          </g>
        ))}
      </svg>
      <div className={styles.replayAxis} aria-hidden="true">
        <span>{first ? formatMonthYearTick(first) : ''}</span>
        <span>{middle ? formatMonthYearTick(middle) : ''}</span>
        <span>{last ? formatMonthYearTick(last) : ''}</span>
      </div>
    </div>
  )
}

/** Which alerts are on, how often each would have fired on the replayed days, and the limits and delivery. */
export default function AlertsTab({ panel, replays }: { panel: PanelSummary; replays: PanelAlerts['replays'] }) {
  const router = useRouter()
  const [alerts, setAlerts] = useState(panel.alerts)
  const [channels, setChannels] = useState<readonly string[]>(panel.channels)
  const [quiet, setQuiet] = useState(panel.quietDays)
  const [cap, setCap] = useState(panel.weeklyCap)
  const [state, setState] = useState<'idle' | 'saving' | 'saved' | 'failed'>('idle')
  const saveRef = useRef<HTMLButtonElement>(null)
  const dates = replays.find((r) => r.dates.length > 0)?.dates ?? []
  const period = dates.length ? formatDayRange(dates[0], dates[dates.length - 1]) : null

  async function save() {
    if (state === 'saving') return
    setState('saving')
    try {
      await labFetch<PanelSummary>(`panels/${panel.id}`, { method: 'PATCH', body: { alerts, channels, quietDays: quiet, weeklyCap: cap } })
      setState('saved')
      router.refresh()
    } catch {
      setState('failed')
    }
  }

  const touch = () => setState((s) => (s === 'saving' ? s : 'idle'))
  const onCount = ALERTS.filter(([key]) => alerts[key]).length

  return (
    <div className="space-y-6">
      <Section level={3} title="What to alert you about" aside={period ? `Replayed on ${period}` : undefined}>
        <p className="mb-3 text-caption text-content-muted"><span className="font-mono tabular-nums text-content-primary">{onCount}</span> of {ALERTS.length} on · each tick is a day it would have fired</p>
        <ul className="divide-y divide-[var(--line)]">
          {ALERTS.map(([key, name, hint]) => {
            const replay = replays.find((r) => r.key === key)
            const on = alerts[key]
            return (
              <li key={key} className="grid gap-x-8 gap-y-2 py-4 first:pt-1 md:grid-cols-[minmax(0,19rem)_minmax(0,1fr)]">
                <label className="flex min-h-11 cursor-pointer items-start gap-3">
                  <input type="checkbox" checked={on} onChange={(e) => { setAlerts({ ...alerts, [key]: e.target.checked }); touch() }} className="mt-1 h-4 w-4 shrink-0 cursor-pointer accent-[var(--text)]" />
                  <span>
                    <span className={`block text-sm font-medium ${on ? 'text-content-primary' : 'text-content-muted'}`}>{name}</span>
                    <span className="block text-caption text-content-muted">{hint}</span>
                  </span>
                </label>
                {replay ? (
                  <div className="min-w-0">
                    <ReplayStrip replay={replay} on={on} name={name} />
                    <p className="mt-1 text-caption text-content-muted">
                      <span className="font-mono tabular-nums text-content-primary">{replay.events.length}</span> times · about <span className="font-mono tabular-nums">{replay.perMonth.toFixed(1)}</span> a month
                      {replay.droppedByCap > 0 ? <> · <span className="font-mono tabular-nums">{replay.droppedByCap}</span> held back by the weekly limit</> : null}
                    </p>
                  </div>
                ) : null}
              </li>
            )
          })}
        </ul>
      </Section>

      <Section level={3} title="Limits and delivery">
        <div className="space-y-4">
          <Stepper label="Quiet after an alert" value={quiet} min={0} max={30} onChange={(next) => { setQuiet(next); touch() }} unit={['day', 'days']} />
          <Stepper label="Alerts a week, at most" value={cap} min={1} max={20} onChange={(next) => { setCap(next); touch() }} />
          <fieldset className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <legend className="float-left mr-4 min-w-[9rem] text-body-sm text-content-primary">Send them</legend>
            {CHANNELS.map(([key, label]) => (
              <label key={key} className="flex min-h-11 cursor-pointer items-center gap-2 text-body-sm text-content-primary">
                <input type="checkbox" checked={channels.includes(key)} onChange={(e) => { setChannels(e.target.checked ? [...channels, key] : channels.filter((c) => c !== key)); touch() }} className="h-4 w-4 cursor-pointer accent-[var(--text)]" />
                {label}
              </label>
            ))}
          </fieldset>
        </div>
        <div className="mt-5 flex flex-wrap items-center gap-3 border-t border-[var(--line)] pt-4">
          <button ref={saveRef} type="button" onClick={save} aria-disabled={state === 'saving' || undefined} className={cn(buttonClass({ size: 'sm' }), state === 'saving' && 'opacity-60')}>{state === 'saving' ? 'Saving…' : 'Save alerts'}</button>
          <span role="status" className="text-body-sm text-content-muted">{state === 'saved' ? 'Saved.' : ''}</span>
        </div>
      </Section>
      <RetryDialog open={state === 'failed'} id="lab.panels.save.failed" onClose={() => setState('idle')} onRetry={() => void save()} returnFocusRef={saveRef} />
    </div>
  )
}
