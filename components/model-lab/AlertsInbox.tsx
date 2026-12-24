'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useId, useMemo, useRef, useState, type MouseEvent } from 'react'
import { ArrowRight, Check, RotateCcw, X } from 'lucide-react'
import Button, { buttonClass } from '@/components/ui/Button'
import Dialog from '@/components/ui/Dialog'
import PromptPanel from '@/components/ui/PromptPanel'
import SegmentedControl from '@/components/ui/SegmentedControl'
import { stateCopy } from '@/lib/state-copy'
import type { AlertItem, AlertTone, PanelSummary, ThesisSummary } from '@/lib/model-lab/contract'
import {
  applyFilter,
  byDay,
  dayLabel,
  pulse,
  shortWhy,
  sourceKey,
  sourcesOf,
  timeOf,
  withinDays,
  type InboxFilter,
} from '@/lib/model-lab/alerts-view'
import { labFetch } from '@/lib/model-lab/client'
import { cn } from '@/lib/utils'
import { alertHref } from './AlertsFeed'
import AlertsPulse from './alerts/AlertsPulse'
import SourceCard from './alerts/SourceCard'
import { CountDots, SourceIcon, ToneMark, toneLabel } from './alerts/marks'
import styles from './alerts/alerts.module.css'
import MissingValue from '@/components/ui/MissingValue'
import { labHref } from '@/lib/model-lab/ia'

const FILTERS: readonly InboxFilter[] = ['all', 'unread', 'thesis', 'panel']
const FILTER_LABELS = { all: { label: 'All' }, unread: { label: 'Unread' }, thesis: { label: 'Theses' }, panel: { label: 'Panels' } } as const
const TONE_ORDER: readonly AlertTone[] = ['ok', 'warn', 'bad']

type Props = {
  alerts: readonly AlertItem[]
  /** Today's UTC date, `YYYY-MM-DD`, read once on the server. */
  todayDay: string
  /** The reader's theses and panels; null when they could not be read. */
  theses: readonly ThesisSummary[] | null
  panels: readonly PanelSummary[] | null
  /** The server's unread count for the whole inbox, from the viewer. */
  unreadTotal: number | null
  /** The inbox is not served yet (404): the timeline says so and the sources show as quiet. */
  notOpen?: boolean
  /** The filter the address asked for (`?show=unread`). */
  initialFilter?: InboxFilter
  /** The source the address asked for (`?source=thesis:{id}`), as a `sourceKey`. */
  initialSource?: string | null
}

function AlertRow({ alert, pending, onRead }: { alert: AlertItem; pending: boolean; onRead: (event: MouseEvent<HTMLButtonElement>) => void }) {
  const titleId = useId()
  const counts = alert.before && alert.after ? { before: alert.before, after: alert.after } : alert.after ? { before: null, after: alert.after } : null
  const why = shortWhy(alert.why)
  return (
    <li className={styles.item} data-unread={alert.read ? undefined : ''} data-alert-id={alert.id}>
      <ToneMark tone={alert.tone} />
      <article aria-labelledby={titleId} className={styles.card}>
        <div className={styles.cardMain}>
          <div className={styles.headline}>
            {timeOf(alert.at) ? <time dateTime={alert.at} className={styles.time}>{timeOf(alert.at)}</time> : <span className={styles.time}><MissingValue reason="No time" subject="Time" /></span>}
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
              <CountDots before={counts.before} after={counts.after} noun="models agree" />
            ) : null}
            <span className={styles.rule}>{alert.rule}</span>
          </div>
          {why.text ? (
            <p className={styles.why} title={why.cut ? alert.why : undefined}>
              {why.cut ? (
                <>
                  <span aria-hidden="true">{why.text}</span>
                  <span className="sr-only">{alert.why}</span>
                </>
              ) : (
                why.text
              )}
            </p>
          ) : null}
        </div>
        <div className={styles.actions}>
          <Link href={alertHref(alert)} className={cn(buttonClass({ variant: 'ghost', size: 'sm' }), 'gap-1.5 !px-2 text-[var(--text)]')}>
            {alert.kind === 'panel' ? 'Open panel' : 'Open thesis'}
            <ArrowRight aria-hidden="true" className="h-3.5 w-3.5" />
          </Link>
          {alert.read ? null : (
            <Button
              variant="ghost"
              size="sm"
              className="gap-1.5 !px-2"
              onClick={(event) => { if (!pending) onRead(event) }}
              aria-disabled={pending || undefined}
              aria-describedby={titleId}
              data-mark-read=""
            >
              <Check aria-hidden="true" className="h-3.5 w-3.5" />
              Mark read
            </Button>
          )}
        </div>
      </article>
    </li>
  )
}

export default function AlertsInbox({ alerts, todayDay, theses, panels, unreadTotal, notOpen = false, initialFilter = 'all', initialSource = null }: Props) {
  const router = useRouter()
  // The Lab links in filtered (`/alerts?source=thesis:{id}`, `?show=unread`): the inbox opens on that filter.
  const [filter, setFilter] = useState<InboxFilter>(initialFilter)
  const [source, setSource] = useState<string | null>(initialSource)
  const [read, setRead] = useState<ReadonlySet<string>>(() => new Set(alerts.filter((a) => a.read).map((a) => a.id)))
  const [pending, setPending] = useState<readonly string[] | 'all' | null>(null)
  const [failed, setFailed] = useState<readonly string[] | 'all' | null>(null)
  const [older, setOlder] = useState(false)
  // After a row is marked read its button goes: focus moves to the next row, once per mark (each sets a new object).
  const [focusAfter, setFocusAfter] = useState<{ next: string | null } | null>(null)
  const timelineRef = useRef<HTMLElement>(null)
  const titleRef = useRef<HTMLHeadingElement>(null)
  const retryRef = useRef<HTMLButtonElement>(null)
  // The button that asked to mark read: focus returns to it when the failure dialog closes.
  const triggerRef = useRef<HTMLElement | null>(null)
  const dialogId = useId()

  const live = useMemo(() => alerts.map((a) => (read.has(a.id) && !a.read ? { ...a, read: true } : a)), [alerts, read])
  const recent = useMemo(() => withinDays(live, todayDay), [live, todayDay])
  // The server counts the whole inbox; take away what this page marked before the refresh lands.
  const markedHere = alerts.filter((a) => !a.read && read.has(a.id)).length
  const unread = unreadTotal === null ? live.filter((a) => !a.read).length : Math.max(0, unreadTotal - markedHere)
  const sources = useMemo(() => sourcesOf(recent, todayDay, theses, panels), [recent, todayDay, theses, panels])
  const activeSource = source ? sources.find((s) => s.key === source) ?? null : null
  const shown = applyFilter(live, filter, source, read)
  const shownRecent = withinDays(shown, todayDay)
  const hidden = shown.length - shownRecent.length
  const groups = byDay(older ? shown : shownRecent)
  const order = groups.flatMap((g) => g.items.map((a) => a.id))
  // A legend for the rail's marks, in the contract's words, counted over what the band counts.
  const tones = TONE_ORDER.map((tone) => ({ tone, count: recent.filter((a) => a.tone === tone).length }))

  useEffect(() => {
    if (!focusAfter) return
    const row = focusAfter.next ? timelineRef.current?.querySelector<HTMLElement>(`[data-alert-id="${CSS.escape(focusAfter.next)}"]`) : null
    const target = row?.querySelector<HTMLElement>('[data-mark-read]') ?? row?.querySelector<HTMLElement>('a') ?? titleRef.current
    target?.focus()
  }, [focusAfter])

  async function mark(ids: readonly string[] | 'all', trigger: HTMLElement | null) {
    triggerRef.current = trigger
    const at = ids === 'all' ? -1 : order.indexOf(ids[0])
    const next = at < 0 ? null : order[at + 1] ?? order[at - 1] ?? null
    setPending(ids)
    try {
      await labFetch('alerts/read', { method: 'POST', body: { ids } })
      setRead((current) => new Set([...current, ...(ids === 'all' ? alerts.map((a) => a.id) : ids)]))
      setFocusAfter({ next })
      router.refresh()
    } catch {
      setFailed(ids)
    } finally {
      setPending(null)
    }
  }

  function toggleSource(key: string) {
    // A source of the other kind than the kind filter would leave nothing: the kind filter steps back to All.
    const kind = sources.find((s) => s.key === key)?.kind
    if (source !== key && kind && (filter === 'thesis' || filter === 'panel') && filter !== kind) setFilter('all')
    setSource((current) => (current === key ? null : key))
    setOlder(false)
    // On a narrow screen the sources sit under the timeline: bring the result and its filter chip into view.
    if (window.matchMedia('(max-width: 63.99rem)').matches) timelineRef.current?.scrollIntoView({ block: 'start' })
  }

  function clearSource() {
    setSource(null)
    timelineRef.current?.focus()
  }

  const empty = stateCopy(notOpen ? 'alerts.unpublished' : 'alerts.empty')
  const none = stateCopy('alerts.filtered')
  const failure = stateCopy('alerts.mark-read.failed')

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 ref={titleRef} tabIndex={-1} className="text-page-title text-content-primary focus:outline-none">Alerts</h1>
        {alerts.length > 0 ? (
          <button
            type="button"
            className={buttonClass({ variant: 'secondary', size: 'sm' })}
            onClick={(event) => { if (pending === null) void mark('all', event.currentTarget) }}
            disabled={unread === 0}
            aria-disabled={pending !== null || undefined}
          >
            Mark all read
          </button>
        ) : null}
      </div>

      {recent.length > 0 ? (
        <section aria-labelledby="alerts-month" className="grid gap-x-10 gap-y-4 rounded-md border border-[var(--line)] bg-[var(--surface)] p-4 sm:p-5 md:grid-cols-[auto_minmax(0,1fr)] md:items-end">
          <h2 id="alerts-month" className="sr-only">Last 30 days</h2>
          <div className="grid gap-3">
            <dl className="flex gap-8">
              <div>
                <dt className="text-caption text-content-muted">Unread</dt>
                <dd className={cn('mt-1 font-mono text-[1.75rem] leading-none tabular-nums md:text-[2rem]', unread ? 'text-[var(--accent)]' : 'text-content-primary')}>{unread}</dd>
              </div>
              <div>
                <dt className="text-caption text-content-muted">Last 30 days shown</dt>
                <dd className="mt-1 font-mono text-[1.75rem] leading-none tabular-nums text-content-primary md:text-[2rem]">{recent.length}</dd>
              </div>
            </dl>
            <p className={styles.toneLegend} data-tone-legend="">
              {tones.map(({ tone, count }, index) => (
                <span key={tone} className={styles.toneLegendItem}>
                  {index > 0 ? <span aria-hidden="true" className={styles.toneLegendDot}>·</span> : null}
                  <span aria-hidden="true"><ToneMark tone={tone} size="sm" /></span>
                  <span className="font-mono tabular-nums">{count}</span> {toneLabel(tone)}
                </span>
              ))}
            </p>
          </div>
          <AlertsPulse days={pulse(live, todayDay)} label={`${recent.length} alerts shown from the last 30 days, ${unread} unread`} />
        </section>
      ) : null}

      <div className={cn('grid gap-x-8 gap-y-10', sources.length > 0 && 'lg:grid-cols-[minmax(0,1fr)_20rem]')}>
        <section ref={timelineRef} tabIndex={-1} aria-label="Alerts by day" className={cn(styles.timelineWrap, 'scroll-mt-24 focus:outline-none')}>
          {alerts.length === 0 ? (
            <PromptPanel
              surface="inline"
              status={empty.status}
              statusLabel={empty.statusLabel}
              title={empty.title}
              description={empty.description}
              actions={<Link href={labHref.home()} className={buttonClass({ variant: 'secondary', size: 'md' })}>{empty.primary}</Link>}
            />
          ) : (
            <>
              {sources.length > 1 ? (
                // On a phone the source cards sit under the list: their names come first as a row of chips.
                <ul aria-label="Sources" className={cn(styles.sourceChips, 'mb-4 lg:hidden')}>
                  {sources.map((s) => (
                    <li key={s.key}>
                      <button type="button" className={styles.sourceChip} aria-pressed={source === s.key} onClick={() => toggleSource(s.key)}>
                        <SourceIcon kind={s.kind} />
                        <span>{s.name}</span>
                        {s.unread ? <b className="font-mono tabular-nums"><span className="sr-only">, </span>{s.unread}<span className="sr-only"> unread</span></b> : null}
                      </button>
                    </li>
                  ))}
                </ul>
              ) : null}
              <div className="mb-5 flex flex-wrap items-center gap-3">
                <SegmentedControl options={FILTERS} optionDetails={FILTER_LABELS} value={filter} onChange={(next) => { setFilter(next); setOlder(false) }} ariaLabel="Show" analyticsId="model-lab-alerts-filter" />
                {activeSource ? (
                  <button type="button" className={styles.activeSource} onClick={clearSource} aria-label={`Remove filter: ${activeSource.name}`}>
                    <SourceIcon kind={activeSource.kind} />
                    <span>{activeSource.name}</span>
                    <X aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
                  </button>
                ) : null}
                <span className="ml-auto text-caption text-content-muted">Times in UTC</span>
              </div>
              {groups.length === 0 ? (
                <PromptPanel
                  surface="inline"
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
                          pending={pending === 'all' || (Array.isArray(pending) && pending.includes(a.id))}
                          onRead={(event) => void mark([a.id], event.currentTarget)}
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
            <h2 id="alerts-sources" className="text-card-title text-content-primary">Sources</h2>
            <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1">
              {sources.map((s) => (
                <li key={s.key}>
                  <SourceCard
                    source={s}
                    quiet={notOpen}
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
        returnFocusRef={triggerRef}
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
                if (ids) void mark(ids, triggerRef.current)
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
