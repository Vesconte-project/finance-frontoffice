'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type CSSProperties, type ReactNode } from 'react'
import PickDisclosure from '@/components/picks/PickDisclosure'
import RankingPreview from '@/components/picks/RankingPreview'
import RankingsUniverse from '@/components/picks/RankingsUniverse'
import { useScrollRuntime } from '@/components/motion/ScrollRuntime'
import { buttonClass } from '@/components/ui/Button'
import MissingValue from '@/components/ui/MissingValue'
import RetryButton from '@/components/ui/RetryButton'
import SegmentedControl from '@/components/ui/SegmentedControl'
import StatePrompt from '@/components/ui/StatePrompt'
import { MISSING_REASON } from '@/lib/missing-value'
import { brandedTitle } from '@/lib/page-title'
import { PICK_READING_CONTENT, PICK_READING_KEYS, PICK_READING_TO_SLUG, formatSnapshotDate, picksSignInHref, type PickReadingKey } from '@/lib/picks-content'
import { readingFromPath, type BoardRow, type DotLayoutName, type RankingBoardData } from '@/lib/ranking-board'
import { answerRankingPicks } from '@/lib/ranking-pick'
import { readRecentTickers } from '@/lib/recent-tickers'
import CompanyCard, { type CompanyRead } from './CompanyCard'
import RankingDots from './RankingDots'
import { measureIcon, promptMeasures } from './measure-icons'
import { useCompanies } from './useCompanies'
import styles from './RankingBoard.module.css'

/*
 * Three shapes of the page, the same in RankingBoard.module.css:
 * - rail: the dots and the company's card stand beside the list;
 * - phone: the dots are a band over the list, and the card opens under its row;
 * - side (a phone on its side): the dots stay beside the list, the card opens under its row.
 */
const PHONE = '(max-width: 599px), (max-width: 699px) and (min-height: 481px)'
const SIDE = '(min-width: 600px) and (max-height: 480px)'
const WIDE_BAND = '(min-width: 480px)'
type Shape = 'rail' | 'phone' | 'phone-wide' | 'side'

function readShape(): Shape {
  if (window.matchMedia(PHONE).matches) return window.matchMedia(WIDE_BAND).matches ? 'phone-wide' : 'phone'
  return window.matchMedia(SIDE).matches ? 'side' : 'rail'
}

function onShapeChange(onChange: () => void) {
  const queries = [PHONE, SIDE, WIDE_BAND].map((query) => window.matchMedia(query))
  queries.forEach((query) => query.addEventListener('change', onChange))
  return () => queries.forEach((query) => query.removeEventListener('change', onChange))
}

const DOTS: Record<Shape, DotLayoutName> = { rail: 'rail', side: 'rail', phone: 'band', 'phone-wide': 'wideBand' }
const LABELS = Object.fromEntries(PICK_READING_KEYS.map((key) => [key, { label: PICK_READING_CONTENT[key].label }])) as Record<PickReadingKey, { label: string }>

/** A measure's share of the row: its weight, or an equal part when the ranking fixes none. */
function shares(reading: PickReadingKey): number[] {
  return PICK_READING_CONTENT[reading].measures.map((measure) => (measure.weight ? Number.parseFloat(measure.weight) : 100 / 3))
}

function RowParts({ row, reading }: { row: BoardRow; reading: PickReadingKey }) {
  const grow = shares(reading)
  return (
    <span className={styles.parts}>
      {PICK_READING_CONTENT[reading].measures.map((measure, index) => {
        const score = row.parts[index] ?? null
        return (
          // Keyed by place, not by name: a new ranking moves the same bar.
          <span key={index} className={styles.part} data-measure={index + 1} style={{ flexGrow: grow[index] }}>
            <span className={styles.track} aria-hidden="true"><span className={styles.fill} style={{ width: `${score ?? 0}%` }} /></span>
            <span className="sr-only">{measure.label}: </span>
            <span className={styles.value}>{score ?? <MissingValue reason={MISSING_REASON.notScored} subject={measure.label} />}</span>
          </span>
        )
      })}
    </span>
  )
}

/** Where a company outside the named places stands: only its place is known, so no part is drawn. */
function RowPlace({ read, reading }: { read: CompanyRead | undefined; reading: PickReadingKey }) {
  if (read?.status !== 'ok') return <span className={styles.place} />
  const standing = read.company.standings?.[reading]
  if (standing?.status !== 'ranked') {
    return <span className={styles.place}><span>{standing?.status === 'absent' ? standing.reason : MISSING_REASON.notLoaded}</span></span>
  }
  const along = ((standing.position - 1) / Math.max(1, standing.universeSize - 1)) * 100
  return (
    <span className={styles.place}>
      <span className={styles.placeTrack} aria-hidden="true"><span style={{ left: `${along.toFixed(1)}%` }} /></span>
      <span>of {standing.universeSize}</span>
    </span>
  )
}

export default function RankingBoard({
  initial,
  data,
  signedOut,
  weekly,
  emptyAction,
}: {
  initial: PickReadingKey
  data: RankingBoardData
  signedOut: boolean
  /** This week's free sector and how many it lists, when it lists any. */
  weekly: { sector: string; count: number } | null
  emptyAction: ReactNode
}) {
  // The address names the ranking; the switch moves both at once, so rows change without a load.
  // It also wins over `initial`: Back into a switched address restores the page first opened.
  const routed = readingFromPath(usePathname())
  const [reading, setReading] = useState<PickReadingKey>(routed ?? initial)
  const [seenRoute, setSeenRoute] = useState(routed)
  if (routed !== seenRoute) {
    setSeenRoute(routed)
    if (routed) setReading(routed)
  }
  const choose = useCallback((next: PickReadingKey) => {
    if (next === reading) return
    setReading(next)
    if (readingFromPath(window.location.pathname)) window.history.pushState(null, '', `/picks/${PICK_READING_TO_SLUG[next]}`)
  }, [reading])

  const content = PICK_READING_CONTENT[reading]
  const state = data.readings[reading]
  useEffect(() => {
    if (routed === reading) document.title = brandedTitle(`${content.label} ranking`)
  }, [content.label, reading, routed])

  const shape = useSyncExternalStore<Shape | null>(onShapeChange, readShape, () => null)
  const rail = shape === 'rail'
  const listRef = useRef<HTMLOListElement>(null)
  const { runtime, reducedMotion } = useScrollRuntime()
  const { reads, read } = useCompanies()
  const [pointed, setPointed] = useState<number | null>(null)
  const [selected, setSelected] = useState<string | null>(null)
  /** A company the site search asked for: brought into view once its row is drawn. */
  const [wanted, setWanted] = useState<string | null>(null)
  /** The reader chose the company shown, so its card beside the list is announced. */
  const [picked, setPicked] = useState(false)

  const ranked = state.status === 'ranked' ? state : null
  const open = useCallback((symbol: string) => {
    setSelected(symbol)
    void read(symbol)
  }, [read])

  // The site search answers here only while there is a list to answer from.
  const answers = ranked !== null
  useEffect(() => {
    if (!answers) return
    return answerRankingPicks((symbol) => {
      setPicked(true)
      open(symbol)
      setWanted(symbol)
    })
  }, [answers, open])

  // At rest the rail shows the last company this reader looked up, never the first of the list,
  // which would read as "buy this one". Nothing looked up, or it cannot be read: only the dots.
  const rested = useRef(false)
  useEffect(() => {
    if (!answers || !rail || rested.current) return
    rested.current = true
    const last = readRecentTickers().find((id) => !id.includes(':'))
    if (!last) return
    void read(last).then((result) => {
      if (result?.status === 'ok') setSelected((current) => current ?? last)
    })
  }, [answers, rail, read])

  const row = ranked && selected ? ranked.rows.findIndex((item) => item.symbol === selected) : -1
  const card: CompanyRead | undefined = selected ? reads[selected] : undefined
  const standing = card?.status === 'ok' ? card.company.standings?.[reading] : undefined
  const place = row >= 0 ? row + 1 : standing?.status === 'ranked' ? standing.position : null
  const selectedName = (row >= 0 ? ranked?.rows[row]?.name : null) ?? (card?.status === 'ok' ? card.company.name : null)

  // Bring the wanted row into view with its card, once, then hand it the focus.
  const drawn = row >= 0 || card !== undefined
  useEffect(() => {
    if (!wanted || !drawn) return
    const frame = requestAnimationFrame(() => {
      const item = listRef.current?.querySelector<HTMLElement>(`[data-ranking-row="${CSS.escape(wanted)}"]`)
      if (!item) return
      const box = item.getBoundingClientRect()
      const room = Math.max(88, (window.innerHeight - box.height) * (rail ? 0.55 : 0.4))
      runtime.scrollTo(Math.max(0, box.top + window.scrollY - room), { smooth: !reducedMotion })
      item.querySelector('button')?.focus({ preventScroll: true })
      setWanted(null)
    })
    return () => cancelAnimationFrame(frame)
  }, [drawn, rail, reducedMotion, runtime, wanted])

  const pickRow = (symbol: string) => {
    setWanted(null)
    setPicked(true)
    if (!rail && selected === symbol) setSelected(null)
    else open(symbol)
  }

  const cardFor = (inline: boolean) => (selected && card ? (
    <CompanyCard symbol={selected} name={selectedName ?? null} read={card} reading={reading} inline={inline} onRetry={() => void read(selected)} />
  ) : null)

  const drawRow = (item: { symbol: string; name: string | null; score: number | null }, index: number | null, middle: ReactNode, rank: ReactNode) => {
    const current = item.symbol === selected
    return (
      <li
        key={item.symbol}
        className={styles.item}
        data-ranking-row={item.symbol}
        data-selected={current ? '' : undefined}
        style={{ '--i': index ?? 0 } as CSSProperties}
        onPointerEnter={index === null ? undefined : () => setPointed(index)}
      >
        <div className={styles.row}>
          <span className={styles.rank}>{rank}</span>
          <button
            type="button"
            className={styles.identity}
            onClick={() => pickRow(item.symbol)}
            {...(rail ? { 'aria-pressed': current } : { 'aria-expanded': current })}
            data-analytics-id="picks_row"
          >
            <span className={styles.ticker}>{item.symbol}</span>
            <span className={styles.name}>{item.name}</span>
          </button>
          {middle}
          <span className={styles.score}>{item.score === null ? null : <><span className="sr-only">Score </span>{item.score}</>}</span>
        </div>
        {current && !rail && shape ? <div className={styles.opened}><div>{cardFor(true)}</div></div> : null}
      </li>
    )
  }

  const count = data.universe[reading] ?? 0
  const asOf = formatSnapshotDate(ranked?.asOf ?? data.asOf)
  const locked = state.status === 'locked'
  const dots = (ranked || locked) && count > 0 ? (
    <RankingDots
      counts={Object.values(data.universe)}
      count={count}
      layout={shape ? DOTS[shape] : null}
      mark={ranked && selected && place && place <= count ? { name: selectedName ?? selected, place } : null}
      pointed={ranked ? pointed : null}
      locked={locked}
      asOf={asOf}
    />
  ) : null

  // Without the counts there are no dots, and the card still needs its place beside the list.
  const beside = dots !== null || (ranked !== null && rail)

  let body: ReactNode
  if (locked) {
    body = (
      <div className={styles.locked} data-picks-pro-only="">
        <StatePrompt
          id={signedOut ? 'picks.pro-only.signed-out' : 'picks.pro-only'}
          params={{ list: content.label, sector: weekly?.sector, count: weekly?.count }}
          headingLevel="h2"
          preview={<RankingPreview seed={reading} />}
          measures={promptMeasures(reading)}
          offerLink={{ href: '/picks/weekly', analyticsId: 'picks_locked_weekly' }}
          actions={(copy) => (
            <>
              <Link href="/pricing" data-analytics-id="picks_locked_pricing" className={buttonClass({ variant: 'primary', size: 'md' })}>
                {copy.primary}
              </Link>
              {copy.secondary ? (
                <Link href={picksSignInHref(reading)} data-analytics-id="picks_locked_sign_in" className={buttonClass({ variant: 'ghost', size: 'md' })}>
                  {copy.secondary}
                </Link>
              ) : null}
            </>
          )}
        />
      </div>
    )
  } else if (state.status === 'failed') {
    body = (
      <div data-analytics-id={`picks_unavailable:${reading}`}>
        <StatePrompt
          id="picks.failed"
          params={{ list: content.label }}
          headingLevel="h2"
          actions={(copy) => (
            <RetryButton feedback={false} variant="primary" size="sm" analyticsId="picks_unavailable_retry">
              {copy.primary}
            </RetryButton>
          )}
        />
      </div>
    )
  } else if (state.status === 'empty') {
    body = (
      <div data-picks-empty="">
        <StatePrompt id="picks.empty" headingLevel="h2" actions={() => emptyAction} />
      </div>
    )
  } else {
    const outside = selected && card && row < 0 ? { symbol: selected, name: selectedName, score: null } : null
    body = (
      <>
        <div className={styles.head}>
          <span className={styles.headParts}>
            {content.measures.map((measure, index) => {
              const Icon = measureIcon(measure.key)
              return (
                <span key={index} className={styles.headPart} data-measure={index + 1} style={{ flexGrow: shares(reading)[index] }}>
                  <Icon className={styles.headIcon} strokeWidth={1.7} aria-hidden="true" />
                  <span className={styles.headName}>{measure.short}</span>
                  <span className={styles.headBrief} aria-hidden="true">{measure.brief ?? measure.short}</span>
                  {measure.weight ? <span className={styles.headWeight}>{measure.weight}</span> : null}
                </span>
              )
            })}
          </span>
          <span className={styles.headScore}>Score</span>
        </div>
        <ol ref={listRef} className={styles.list} aria-label={`${content.label} ranking`} data-ranking-list="" onPointerLeave={() => setPointed(null)}>
          {state.rows.map((item, index) => drawRow(item, index, <RowParts row={item} reading={reading} />, String(index + 1).padStart(2, '0')))}
          {outside ? (
            <>
              <li className={styles.gap} aria-hidden="true"><span /><span /><span /></li>
              {drawRow(outside, null, <RowPlace read={card} reading={reading} />, place)}
            </>
          ) : null}
        </ol>
      </>
    )
  }

  return (
    <div className={styles.stage} data-ranking-board={reading} data-state={state.status}>
      <RankingsUniverse seed={PICK_READING_CONTENT.longTerm.label} signals={false} />
      {/* The sky turns around the site's own mark, over the header. */}
      <span className={styles.anchor} data-rankings-anchor="" aria-hidden="true" />
      <span className={styles.band} data-rankings-band="" aria-hidden="true" />
      <div className={styles.page}>
        <h1 className="sr-only">{content.label} ranking</h1>
        <div className={styles.bar}>
          <SegmentedControl
            options={PICK_READING_KEYS}
            optionDetails={LABELS}
            value={reading}
            onChange={choose}
            ariaLabel="Rankings"
            analyticsId="picks_ranking"
            className={styles.switch}
          />
          {asOf ? <p className={styles.date}>{asOf}</p> : null}
        </div>
        <div className={styles.columns} data-with-dots={beside ? '' : undefined}>
          <div className={styles.main}>{body}</div>
          {beside ? (
            <aside className={styles.aside} aria-label={`${content.label} ranking at a glance`}>
              {ranked ? <div className={styles.card}>{dots}{rail ? cardFor(false) : null}</div> : dots}
              {ranked && rail ? (
                <p className="sr-only" role="status">
                  {picked && selected && card?.status === 'ok' ? `${selectedName ?? selected} is open after the list.` : null}
                </p>
              ) : null}
            </aside>
          ) : null}
        </div>
        <PickDisclosure asOfLabel={asOf} reading={reading} filters={ranked?.filters} />
      </div>
    </div>
  )
}
