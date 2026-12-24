import type { ReactNode } from 'react'
import Link from 'next/link'
import { ChevronDown, Minus } from 'lucide-react'
import FigureIcon from '@/components/companies/FigureIcon'
import { hue } from '@/components/companies/FigureTile'
import { LEG } from '@/components/companies/glide'
import type { Size } from '@/components/companies/useSize'
import SegmentedControl from '@/components/ui/SegmentedControl'
import { FIGURE_WORDS, figureSentence } from '@/lib/companies/figures'
import type { FigureKey } from '@/lib/companies/contract'
import { writeShare } from '@/lib/companies/format'
import { shareOf, type Direction } from '@/lib/companies/order'
import { directionFirst } from '@/lib/companies/words'
import type { WatchedFigure } from '@/lib/watched/figures'
import type { WatchView } from '@/lib/watched/view'
import { alsoCounts, BUILD_RANKING, LISTED_IN, NOT_COUNTED, ORDER_NAME, PRICE_YEAR, SECTOR } from '@/lib/watched/words'
import type { WatchState } from './board'
import { useWatch, type FiguresHere } from './shared'
import styles from './List.module.css'

type Listed = { state: WatchState; view: WatchView }

/** What each column is. It stays on screen while the list is read. */
export default function Heading({ state, view, chosen, size, order, read }: Listed & {
  chosen: number
  size: Size
  /** On a computer the order of the list stands beside the names of the columns. */
  order: ReactNode
  read: FiguresHere
}) {
  return (
    <div className={styles.heading} data-list-heading="">
      <div className={styles.names}>
        {order}
        {chosen > 0 ? (
          <>
            <span className={styles.stuckPrice} aria-hidden="true">{PRICE_YEAR}</span>
            <div className={styles.parts}>
              {view.figures.map((figure) => <ColumnName key={figure.key} figure={figure} state={state} view={view} size={size} />)}
            </div>
          </>
        ) : (
          <>
            <span className={styles.priceHead} aria-hidden="true">{PRICE_YEAR}</span>
            {read === 'failed' ? null : [SECTOR, LISTED_IN].map((name) => <span key={name} className={styles.whatHead} aria-hidden="true">{name}</span>)}
          </>
        )}
      </div>
      {chosen > 0 && size !== 'desk' ? <OwnOrder state={state} view={view} /> : null}
    </div>
  )
}

/** The order of the whole list, and what the reader's ranking counts that is not on it. */
export function OrderChoice({ state, view, read }: Listed & { read: FiguresHere }) {
  const { actions } = useWatch()
  const { ranking } = state
  const { figures, order } = view
  const isShown = read !== 'failed' && figures.length > 0
  const options = isShown && ranking ? (['name', 'added', 'ranking'] as const) : (['name', 'added'] as const)
  const also = order.by === 'ranking' && ranking ? alsoCounts(ranking, figures) : null
  const isPlain = order.by === 'name' || order.by === 'added'
  if (state.saved.length === 1) return null
  return (
    <div className={styles.order}>
      {isShown && (also || !ranking) ? <p className={styles.orderNote}>{also ?? <Link href="/companies" prefetch={false}>{BUILD_RANKING}</Link>}</p> : null}
      <div className={styles.pill} data-at="order">
        <SegmentedControl<'name' | 'added' | 'ranking'>
          ariaLabel="Order"
          options={options}
          optionDetails={ORDER_NAME}
          value={read === 'failed' && !isPlain ? 'name' : order.by === 'figure' ? null : order.by}
          onChange={(by) => actions.orderBy({ by })}
        />
      </div>
    </div>
  )
}

/** The rule of the ranking a figure has while the ranking orders the list. */
const ruleOf = ({ state: { ranking }, view: { order } }: Listed, key: FigureKey) =>
  order.by === 'ranking' ? ranking?.find((rule) => rule.key === key) : undefined

function ColumnName({ figure, state, view, size }: Listed & { figure: WatchedFigure; size: Size }) {
  const { actions, explained, isHeld } = useWatch()
  const { key } = figure
  const { name } = FIGURE_WORDS[key]
  const isDesk = size === 'desk'
  const isAlone = state.saved.length === 1
  const isRanked = view.order.by === 'ranking'
  // While the ranking orders the list its directions and shares are words, and a figure's own order is behind its name.
  const asks = !isDesk || (isRanked && !isAlone)
  const isAsking = state.asking === key
  const choosesHere = isDesk && !isAlone && (!isRanked || isAsking)
  return (
    <div
      className={styles.column}
      style={hue(figure)}
      data-column={key}
      onPointerMove={(event) => {
        if (event.pointerType !== 'touch' && !isHeld()) explained.set(key)
      }}
      onPointerLeave={() => explained.set(null)}
      onFocus={(event) => {
        if (event.target.matches(':focus-visible')) explained.set(key)
      }}
      onBlur={() => explained.set(null)}
    >
      <div className={styles.columnName} {...{ [LEG]: `name:${key}` }}>
        <FigureIcon figure={key} />
        {asks ? (
          <button type="button" className={styles.ask} aria-expanded={isAsking} data-at={`ask:${key}`} onClick={() => actions.ask(key)}>
            <span className="sr-only">{isAlone ? 'About ' : 'Order by '}</span>
            <NameWithSign name={name} />
          </button>
        ) : <b>{name}</b>}
        {isDesk ? (
          <button type="button" className={styles.remove} aria-label={`Remove ${name}`} data-at={`remove:${key}`} data-once="" onClick={() => actions.remove(key)}>
            <Minus aria-hidden="true" />
          </button>
        ) : null}
      </div>
      {isAlone ? null : (
        <div className={styles.columnOrder}>
          {choosesHere ? <DirectionChoice figure={key} view={view} /> : <Said listed={{ state, view }} figure={key} />}
        </div>
      )}
    </div>
  )
}

/** The last word and the sign stay on one line. */
function NameWithSign({ name }: { name: string }) {
  const last = name.lastIndexOf(' ') + 1
  return <span>{name.slice(0, last)}<span className={styles.lastWord}>{name.slice(last)}<ChevronDown aria-hidden="true" /></span></span>
}

/** How a figure orders the list now, in words. */
function Said({ listed, figure }: { listed: Listed; figure: FigureKey }) {
  const { order } = listed.view
  const { ranking } = listed.state
  const rule = ruleOf(listed, figure)
  const direction = rule?.direction ?? (order.by === 'figure' && order.key === figure ? order.direction : null)
  if (!direction) return order.by === 'ranking' ? <span className={styles.said}>{NOT_COUNTED}</span> : null
  return (
    <span className={styles.said}>
      <span>{directionFirst(direction)}</span>
      {rule && ranking ? <span data-share="">{writeShare(shareOf(rule, ranking))}</span> : null}
    </span>
  )
}

const DIRECTIONS = ['high', 'low'] as const satisfies readonly Direction[]

function DirectionChoice({ figure, view: { order }, long = false }: { figure: FigureKey; view: WatchView; long?: boolean }) {
  const { actions } = useWatch()
  const { name } = FIGURE_WORDS[figure]
  return (
    <div className={styles.pill} data-at={`order:${figure}`}>
      <SegmentedControl<Direction>
        ariaLabel={`Order by ${name}`}
        options={DIRECTIONS}
        optionDetails={{
          high: { label: long ? directionFirst('high') : 'Higher' },
          low: { label: long ? directionFirst('low') : 'Lower' },
        }}
        value={order.by === 'figure' && order.key === figure ? order.direction : null}
        onChange={(direction) => actions.orderBy({ by: 'figure', key: figure, direction })}
      />
    </div>
  )
}

/** Below 1200 px: what the figure whose name was pressed is, and its own order. */
function OwnOrder({ state, view }: Listed) {
  const { asking, saved } = state
  const figure = view.figures.find(({ key }) => key === asking)
  if (!figure) return null
  return (
    <div className={styles.own}>
      <p>{figureSentence(figure.key)}</p>
      {saved.length > 1 ? <DirectionChoice figure={figure.key} view={view} long /> : null}
    </div>
  )
}
