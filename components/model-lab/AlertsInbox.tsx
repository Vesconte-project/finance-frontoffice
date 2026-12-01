'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useId, useMemo, useRef, useState } from 'react'
import { ArrowRight, Check, RotateCcw } from 'lucide-react'
import Button, { buttonClass } from '@/components/ui/Button'
import Dialog from '@/components/ui/Dialog'
import PromptPanel from '@/components/ui/PromptPanel'
import SegmentedControl from '@/components/ui/SegmentedControl'
import { stateCopy } from '@/lib/state-copy'
import type { AlertItem, PanelSummary, ThesisSummary } from '@/lib/model-lab/contract'
import {
  applyFilter,
  byDay,
  dayLabel,
  panelRule,
  pulse,
  sourceKey,
  sourcesOf,
  timeOf,
  toneCounts,
  withinDays,
  type InboxFilter,
  type PanelRule,
} from '@/lib/model-lab/alerts-view'
import { labFetch } from '@/lib/model-lab/client'
import { cn } from '@/lib/utils'
import { alertHref } from './AlertsFeed'
import AlertsPulse from './alerts/AlertsPulse'
import SourceCard from './alerts/SourceCard'
import { CountDots, SourceIcon, ToneMark, toneLabel } from './alerts/marks'
import styles from './alerts/alerts.module.css'

const FILTERS: readonly InboxFilter[] = ['all', 'unread', 'thesis', 'panel']
const FILTER_LABELS = { all: { label: 'All' }, unread: { label: 'Unread' }, thesis: { label: 'Theses' }, panel: { label: 'Panels' } } as const

type Props = {
  alerts: readonly AlertItem[]
  /** Today's UTC date, `YYYY-MM-DD`, read once on the server. */
  todayDay: string
  /** The reader's theses and panels; null when they could not be read. */
  theses: readonly ThesisSummary[] | null
  panels: readonly PanelSummary[] | null
}

function AlertRow({ alert, rule, pending, onRead }: { alert: AlertItem; rule: PanelRule | null; pending: boolean; onRead: () => void }) {
  const titleId = useId()
  const counts = alert.before && alert.after ? { before: alert.before, after: alert.after } : alert.after ? { before: null, after: alert.after } : null
  return (
    <li className={styles.item} data-unread={alert.read ? undefined : ''}>
      <ToneMark tone={alert.tone} />
      <article aria-labelledby={titleId} className={styles.card}>
        <div className={styles.cardMain}>
          <div className={styles.headline}>
            <time dateTime={alert.at} className={styles.time}>{timeOf(alert.at)}</time>
            <h3 id={titleId} className={styles.title}>
              <span className="sr-only">{alert.read ? '' : 'Unread, '}{toneLabel(alert.tone)}: </span>
              {alert.title}
            </h3>
          </div>
          <div className={styles.meta}>
            <span className={styles.chip}>
              <SourceIcon kind={alert.kind} />
              <span className="sr-only">{alert.kind === 'panel' ? 'Panel' : 'Thesis'} </span>
              {alert.source}
            </span>
            {counts ? (
              <CountDots
                before={counts.before}
                after={counts.after}
                needed={alert.kind === 'panel' && rule && rule.of === counts.after.of ? rule.needed : null}
                noun={alert.kind === 'panel' ? 'models agree' : 'checks hold'}
              />
            ) : null}
            <span className={styles.rule}>{alert.rule}</span>
          </div>
          <p className={styles.why}>{alert.why}</p>
        </div>
        <div className={styles.actions}>
          <Link href={alertHref(alert)} className={cn(buttonClass({ variant: 'ghost', size: 'sm' }), 'gap-1.5 !px-2 text-[var(--text)]')}>
            {alert.kind === 'panel' ? 'Open panel' : 'Open thesis'}
            <ArrowRight aria-hidden="true" className="h-3.5 w-3.5" />
          </Link>
          {alert.read ? null : (
            <Button variant="ghost" size="sm" className="gap-1.5 !px-2" onClick={onRead} disabled={pending} aria-describedby={titleId}>
              <Check aria-hidden="true" className="h-3.5 w-3.5" />
              Mark read
            </Button>
          )}
        </div>
      </article>
    </li>
  )
}

export default function AlertsInbox({ alerts, todayDay, theses, panels }: Props) {
  const router = useRouter()
  const [filter, setFilter] = useState<InboxFilter>('all')
  const [source, setSource] = useState<string | null>(null)
  const [read, setRead] = useState<ReadonlySet<string>>(() => new Set(alerts.filter((a) => a.read).map((a) => a.id)))
  const [pending, setPending] = useState<readonly string[] | 'all' | null>(null)
  const [failed, setFailed] = useState<readonly string[] | 'all' | null>(null)
  const [older, setOlder] = useState(false)
  const timelineRef = useRef<HTMLElement>(null)
  const retryRef = useRef<HTMLButtonElement>(null)
  const markAllRef = useRef<HTMLButtonElement>(null)
  const dialogId = useId()

  const live = useMemo(() => alerts.map((a) => (read.has(a.id) && !a.read ? { ...a, read: true } : a)), [alerts, read])
  const recent = useMemo(() => withinDays(live, todayDay), [live, todayDay])
  const tones = toneCounts(recent)
  const unread = live.filter((a) => !a.read).length
  const sources = useMemo(() => sourcesOf(recent, todayDay, theses, panels), [recent, todayDay, theses, panels])
  const rules = useMemo(() => new Map((panels ?? []).map((p) => [p.id, panelRule(p)])), [panels])
  const shown = applyFilter(live, filter, source, read)
  const shownRecent = withinDays(shown, todayDay)
  const hidden = shown.length - shownRecent.length
  const groups = byDay(older ? shown : shownRecent)

  async function mark(ids: readonly string[] | 'all') {
    setPending(ids)
    try {
      await labFetch('alerts/read', { method: 'POST', body: { ids } })
      setRead((current) => new Set([...current, ...(ids === 'all' ? alerts.map((a) => a.id) : ids)]))
      router.refresh()
    } catch {
      setFailed(ids)
    } finally {
      setPending(null)
    }
  }

  function toggleSource(key: string) {
    setSource((current) => (current === key ? null : key))
    setOlder(false)
    // On a narrow screen the sources sit under the timeline: bring the result into view.
    if (window.matchMedia('(max-width: 63.99rem)').matches) timelineRef.current?.scrollIntoView({ block: 'start' })
  }

  const empty = stateCopy('alerts.empty')
  const none = stateCopy('alerts.filtered')
  const failure = stateCopy('alerts.mark-read.failed')

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="text-page-title text-content-primary">Alerts</h1>
        {alerts.length > 0 ? (
          <button ref={markAllRef} type="button" className={buttonClass({ variant: 'secondary', size: 'sm' })} onClick={() => mark('all')} disabled={unread === 0 || pending !== null}>
            Mark all read
          </button>
        ) : null}
      </div>

      <section aria-labelledby="alerts-month" className="grid gap-x-10 gap-y-4 rounded-md border border-[var(--line)] bg-[var(--surface)] p-4 sm:p-5 md:grid-cols-[auto_minmax(0,1fr)] md:items-end md:gap-y-6">
        <h2 id="alerts-month" className="sr-only">Last 30 days</h2>
        <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-3 md:grid md:justify-start md:gap-4">
          <dl className="flex gap-8">
            <div>
              <dt className="text-caption text-content-muted">Unread</dt>
              <dd className={cn('mt-1 font-mono text-[1.75rem] leading-none tabular-nums md:text-[2rem]', unread ? 'text-[var(--accent)]' : 'text-content-primary')}>{unread}</dd>
            </div>
            <div>
              <dt className="text-caption text-content-muted">Last 30 days</dt>
              <dd className="mt-1 font-mono text-[1.75rem] leading-none tabular-nums text-content-primary md:text-[2rem]">{recent.length}</dd>
            </div>
          </dl>
          {recent.length > 0 ? (
            <ul aria-label="By tone, last 30 days" className="flex flex-wrap gap-x-4 gap-y-1">
              {(['ok', 'warn', 'bad'] as const).map((tone) => (
                <li key={tone} className="inline-flex items-center gap-1.5 text-caption text-content-muted">
                  <ToneMark tone={tone} size="sm" />
                  <span className="font-mono tabular-nums text-content-primary">{tones[tone]}</span>
                  {toneLabel(tone)}
                </li>
              ))}
            </ul>
          ) : null}
        </div>
        <AlertsPulse days={pulse(live, todayDay)} label={`${recent.length} alerts in the last 30 days, ${unread} unread`} />
      </section>

      <div className="grid gap-x-8 gap-y-10 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <section ref={timelineRef} aria-label="Alerts by day" className={cn(styles.timelineWrap, 'scroll-mt-24')}>
          {alerts.length === 0 ? (
            <PromptPanel
              surface="inline"
              constellation
              status={empty.status}
              statusLabel={empty.statusLabel}
              title={empty.title}
              description={empty.description}
              actions={<Link href="/models" className={buttonClass({ variant: 'secondary', size: 'md' })}>{empty.primary}</Link>}
            />
          ) : (
            <>
              <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                <SegmentedControl options={FILTERS} optionDetails={FILTER_LABELS} value={filter} onChange={(next) => { setFilter(next); setOlder(false) }} ariaLabel="Show" analyticsId="model-lab-alerts-filter" />
                <span className="text-caption text-content-muted">Times in UTC</span>
              </div>
              {groups.length === 0 ? (
                <PromptPanel
                  surface="inline"
                  constellation
                  status={none.status}
                  statusLabel={none.statusLabel}
                  title={none.title}
                  actions={<Button variant="secondary" onClick={() => { setFilter('all'); setSource(null) }}>{none.primary}</Button>}
                />
              ) : (
                groups.map((group) => (
                  <section key={group.day} aria-labelledby={`day-${group.day}`} className={styles.day}>
                    <h2 id={`day-${group.day}`} className={styles.dayHead}>
                      {dayLabel(group.day, todayDay)}
                      <span>{group.items.length}</span>
                    </h2>
                    <ol className={styles.rail}>
                      {group.items.map((a) => (
                        <AlertRow
                          key={a.id}
                          alert={a}
                          rule={a.kind === 'panel' ? rules.get(a.sourceId) ?? null : null}
                          pending={pending === 'all' || (Array.isArray(pending) && pending.includes(a.id))}
                          onRead={() => mark([a.id])}
                        />
                      ))}
                    </ol>
                  </section>
                ))
              )}
              {hidden > 0 && !older ? (
                <div className="mt-6 pl-[38px]">
                  <Button variant="secondary" size="sm" onClick={() => setOlder(true)}>Show {hidden} older</Button>
                </div>
              ) : null}
            </>
          )}
        </section>

        {sources.length > 0 ? (
          <aside aria-labelledby="alerts-sources" className="space-y-3">
            <div className="flex items-baseline justify-between">
              <h2 id="alerts-sources" className="text-card-title text-content-primary">Sources</h2>
              <span className="text-caption text-content-muted">30 days</span>
            </div>
            <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1">
              {sources.map((s) => (
                <li key={s.key}>
                  <SourceCard
                    source={s}
                    days={pulse(recent.filter((a) => sourceKey(a.kind, a.sourceId) === s.key), todayDay)}
                    active={source === s.key}
                    onToggle={() => toggleSource(s.key)}
                  />
                </li>
              ))}
            </ul>
          </aside>
        ) : null}
      </div>

      <Dialog
        open={failed !== null}
        onClose={() => setFailed(null)}
        labelledBy={`${dialogId}-title`}
        describedBy={`${dialogId}-description`}
        initialFocusRef={retryRef}
        returnFocusRef={markAllRef}
      >
        <PromptPanel
          status={failure.status}
          statusLabel={failure.statusLabel}
          title={failure.title}
          titleId={`${dialogId}-title`}
          description={failure.description}
          descriptionId={`${dialogId}-description`}
          actions={
            <button
              ref={retryRef}
              type="button"
              className={cn(buttonClass({ variant: 'primary', size: 'md' }), 'gap-2')}
              onClick={() => {
                const ids = failed
                setFailed(null)
                if (ids) void mark(ids)
              }}
            >
              <RotateCcw size={15} aria-hidden="true" />
              {failure.primary}
            </button>
          }
        />
      </Dialog>
    </div>
  )
}
