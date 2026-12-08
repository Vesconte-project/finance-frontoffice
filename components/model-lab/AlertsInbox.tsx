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
  PULSE_DAYS,
  applyFilter,
  byDay,
  dayLabel,
  dayOf,
  pulse,
  shiftDay,
  shortDay,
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
import SourceCard, { sourceColor } from './alerts/SourceCard'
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
  /** The inbox is not served yet (404): the page says so and the sources show as what is watched. */
  notOpen?: boolean
  /** The filter the address asked for (`?show=unread`). */
  initialFilter?: InboxFilter
  /** The source the address asked for (`?source=thesis:{id}`), as a `sourceKey`. */
  initialSource?: string | null
}

/** "Today", "Yesterday" or the day, then the time: an alert carries its own date, so no day groups. */
function When({ alert, todayDay }: { alert: AlertItem; todayDay: string }) {
  const day = dayOf(alert.at)
  const time = timeOf(alert.at)
  if (!day || !time) return <span className={styles.time}><MissingValue reason="No time" subject="Time" /></span>
  return (
    <time dateTime={alert.at} className={styles.time}>
      {dayLabel(day, todayDay)} {time}
    </time>
  )
}

/**
 * One alert. Unread it is a card; read it is one line of the list. Its source is
 * not written again: a thesis shows as its mark in the family hue and the word
 * "Thesis", with the sentence kept for assistive technology, and pointing at the
 * alert lights the source's row above.
 */
function AlertRow({ alert, color, todayDay, pending, onRead, onPoint }: { alert: AlertItem; color: string; todayDay: string; pending: boolean; onRead: (event: MouseEvent<HTMLButtonElement>) => void; onPoint: (key: string | null) => void }) {
  const titleId = useId()
  const counts = alert.before && alert.after ? { before: alert.before, after: alert.after } : alert.after ? { before: null, after: alert.after } : null
  const why = shortWhy(alert.why)
  const key = sourceKey(alert.kind, alert.sourceId)
  const point = { onMouseEnter: () => onPoint(key), onMouseLeave: () => onPoint(null), onFocus: () => onPoint(key), onBlur: () => onPoint(null) }
  const title = (
    <h3 id={titleId} className={styles.title}>
      <span className="sr-only">{alert.read ? '' : 'Unread, '}{toneLabel(alert.tone)}: </span>
      {alert.title}
    </h3>
  )
  const reason = why.text ? (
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
  ) : null
  const from = (
    <p className={styles.from}>
      <span aria-hidden="true" className={styles.fromMark} data-kind={alert.kind}>{alert.kind === 'panel' ? <SourceIcon kind="panel" /> : null}</span>
      {alert.kind === 'panel' ? (
        <span><span className="sr-only">Panel </span>{alert.source}</span>
      ) : (
        <span>Thesis<span className="sr-only">: {alert.source}</span></span>
      )}
      <span className={styles.rule}>{alert.rule}</span>
    </p>
  )
  const dots = counts ? <CountDots before={counts.before} after={counts.after} noun="models agree" /> : null
  const open = (
    <Link href={alertHref(alert)} className={cn(buttonClass({ variant: 'ghost', size: 'sm' }), 'gap-1.5 !px-2 text-[var(--text)]')}>
      {alert.kind === 'panel' ? 'Open panel' : 'Open thesis'}
      <ArrowRight aria-hidden="true" className="h-3.5 w-3.5" />
    </Link>
  )
  if (alert.read) {
    return (
      <li className={styles.item} data-kind={alert.kind} data-alert-id={alert.id} style={{ ['--mark' as string]: color }} {...point}>
        <article aria-labelledby={titleId} className={styles.row}>
          <span className={styles.rowWhen}>
            <When alert={alert} todayDay={todayDay} />
            <ToneMark tone={alert.tone} size="sm" />
          </span>
          <div className={styles.rowMain}>
            {title}
            {reason}
          </div>
          {from}
          <span className={styles.count}>{dots}</span>
          <div className={styles.actions}>{open}</div>
        </article>
      </li>
    )
  }
  return (
    <li className={styles.item} data-unread="" data-kind={alert.kind} data-alert-id={alert.id} style={{ ['--mark' as string]: color }} {...point}>
      <article aria-labelledby={titleId} className={styles.card}>
        <div className={styles.cardTop}>
          <span aria-hidden="true"><ToneMark tone={alert.tone} /></span>
          <span aria-hidden="true">{toneLabel(alert.tone)}</span>
          <When alert={alert} todayDay={todayDay} />
          <span aria-hidden="true" className={styles.unreadDot} />
        </div>
        {title}
        {dots}
        {reason}
        {from}
        <div className={styles.actions}>
          {open}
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
  // The source of the alert pointed at: its row above lights.
  const [lit, setLit] = useState<string | null>(null)
  // After a row is marked read its button goes: focus moves to the next row.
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
  // How many of each tone, in the contract's words, counted over what the board counts.
  const tones = TONE_ORDER.map((tone) => ({ tone, count: recent.filter((a) => a.tone === tone).length }))

  useEffect(() => {
    if (!focusAfter) return
    setFocusAfter(null)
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
  }

  function clearSource() {
    setSource(null)
    timelineRef.current?.focus()
  }

  const empty = stateCopy(notOpen ? 'alerts.unpublished' : 'alerts.empty')
  const none = stateCopy('alerts.filtered')
  const failure = stateCopy('alerts.mark-read.failed')

  const quiet = notOpen || alerts.length === 0
  const colors = new Map(sources.map((s) => [s.key, sourceColor(s)]))
  const list = older ? shown : shownRecent
  const sorted = byDay(list).flatMap((g) => g.items)
  const unreadShown = sorted.filter((a) => !a.read)
  const readShown = sorted.filter((a) => a.read)
  const order = [...unreadShown, ...readShown].map((a) => a.id)
  const rowOf = (a: AlertItem) => (
    <AlertRow
      key={a.id}
      alert={a}
      color={colors.get(sourceKey(a.kind, a.sourceId)) ?? 'var(--text-small)'}
      todayDay={todayDay}
      pending={pending === 'all' || (Array.isArray(pending) && pending.includes(a.id))}
      onRead={(event) => void mark([a.id], event.currentTarget)}
      onPoint={setLit}
    />
  )

  return (
    <div className="space-y-4 sm:space-y-5">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
        <h1 ref={titleRef} tabIndex={-1} className="text-[20px] font-medium leading-none text-content-primary focus:outline-none sm:text-[22px]">Alerts</h1>
        {alerts.length > 0 ? (
          <>
            <button
              type="button"
              className={cn(buttonClass({ variant: 'primary', size: 'sm' }), 'gap-1.5')}
              onClick={(event) => { if (pending === null) void mark('all', event.currentTarget) }}
              disabled={unread === 0}
              aria-disabled={pending !== null || undefined}
            >
              <Check aria-hidden="true" className="h-3.5 w-3.5" />
              Mark all read
            </button>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 sm:ml-auto">
              <SegmentedControl options={FILTERS} optionDetails={FILTER_LABELS} value={filter} onChange={(next) => { setFilter(next); setOlder(false) }} ariaLabel="Show" analyticsId="model-lab-alerts-filter" />
              <span className="font-mono text-[12px] text-content-muted">Times in UTC</span>
            </div>
          </>
        ) : null}
      </div>

      {notOpen ? (
        <PromptPanel
          surface="inline"
          status={empty.status}
          statusLabel={empty.statusLabel}
          title={empty.title}
          description={empty.description}
          actions={<Link href={labHref.home()} className={buttonClass({ variant: 'secondary', size: 'md' })}>{empty.primary}</Link>}
        />
      ) : null}

      {sources.length > 0 ? (
        quiet ? (
          <section aria-labelledby="alerts-sources">
            <h2 id="alerts-sources" className={styles.listHead}>Watching <span>{sources.length}</span></h2>
            <ul className={styles.watching}>
              {sources.map((s) => (
                <li key={s.key}>
                  <SourceCard source={s} quiet days={[]} active={false} onToggle={() => undefined} />
                </li>
              ))}
            </ul>
          </section>
        ) : (
          <section aria-labelledby="alerts-sources" className={styles.board}>
            <h2 id="alerts-sources" className="sr-only">Sources</h2>
            <div className={styles.boardHead}>
              <dl className="flex items-end gap-7">
                <div className="flex flex-col-reverse">
                  <dt className={cn('mt-1 text-[12px]', unread ? 'text-[var(--accent)]' : 'text-content-muted')}>Unread</dt>
                  <dd className={cn('font-mono text-[2rem] leading-none tabular-nums', unread ? 'text-[var(--accent)]' : 'text-content-primary')}>{unread}</dd>
                </div>
                <div className="flex flex-col-reverse">
                  <dt className="mt-1 text-[12px] text-content-muted">Last 30 days shown</dt>
                  <dd className="font-mono text-[2rem] leading-none tabular-nums text-content-primary">{recent.length}</dd>
                </div>
              </dl>
              <div className="grid gap-3">
                <p className={styles.toneLegend} data-tone-legend="">
                  {tones.map(({ tone, count }, index) => (
                    <span key={tone} className={styles.toneLegendItem}>
                      {index > 0 ? <span aria-hidden="true" className={styles.toneLegendDot}>·</span> : null}
                      <span aria-hidden="true"><ToneMark tone={tone} size="sm" /></span>
                      <span className="font-mono tabular-nums">{count}</span> {toneLabel(tone)}
                    </span>
                  ))}
                </p>
                <div aria-hidden="true" className={styles.axis}>
                  <span>{shortDay(shiftDay(todayDay, -(PULSE_DAYS - 1)))}</span>
                  <span>{shortDay(shiftDay(todayDay, -Math.floor(PULSE_DAYS / 2)))}</span>
                  <span>Today</span>
                </div>
              </div>
              <p className={styles.standsHead}>Where it stands</p>
            </div>
            <ul className={styles.sources}>
              {sources.map((s) => (
                <li key={s.key}>
                  <SourceCard
                    source={s}
                    days={pulse(recent.filter((a) => sourceKey(a.kind, a.sourceId) === s.key), todayDay)}
                    active={source === s.key}
                    lit={lit === s.key}
                    onToggle={() => toggleSource(s.key)}
                  />
                </li>
              ))}
            </ul>
          </section>
        )
      ) : null}

      {notOpen ? null : (
        <section ref={timelineRef} tabIndex={-1} aria-label="Alerts" className={cn(styles.timelineWrap, 'scroll-mt-24 focus:outline-none')}>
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
              {activeSource ? (
                <div>
                  <button type="button" className={styles.activeSource} onClick={clearSource} aria-label={`Remove filter: ${activeSource.name}`}>
                    <SourceIcon kind={activeSource.kind} />
                    <span>{activeSource.kind === 'panel' ? activeSource.name : 'One thesis'}</span>
                    <X aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
                  </button>
                </div>
              ) : null}
              {order.length === 0 ? (
                <PromptPanel
                  surface="inline"
                  status={none.status}
                  statusLabel={none.statusLabel}
                  title={none.title}
                  actions={<Button variant="secondary" onClick={() => { setFilter('all'); setSource(null) }}>{none.primary}</Button>}
                />
              ) : null}
              {unreadShown.length > 0 ? (
                <section aria-labelledby="alerts-unread">
                  <h2 id="alerts-unread" className={styles.listHead} data-unread="">Unread <span>{unreadShown.length}</span></h2>
                  <ol className={styles.cards}>{unreadShown.map(rowOf)}</ol>
                </section>
              ) : null}
              {readShown.length > 0 ? (
                <section aria-labelledby="alerts-read">
                  <h2 id="alerts-read" className={styles.listHead}>Read <span>{readShown.length}</span></h2>
                  <ol className={styles.rows}>{readShown.map(rowOf)}</ol>
                </section>
              ) : null}
              {hidden > 0 && !older ? (
                <div>
                  <Button variant="secondary" size="sm" onClick={() => setOlder(true)}>Show {hidden} older</Button>
                </div>
              ) : null}
            </>
          )}
        </section>
      )}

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
