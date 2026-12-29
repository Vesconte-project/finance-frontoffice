import { useMemo, useRef, type CSSProperties } from 'react'
import { COMPANY } from '@/components/companies/glide'
import type { Size } from '@/components/companies/useSize'
import Skeleton from '@/components/ui/Skeleton'
import type { Catalogue } from '@/lib/companies/catalogue'
import { valueOf } from '@/lib/companies/contract'
import { FIGURE_WORDS } from '@/lib/companies/figures'
import { stemsOf, type Meets, type Stem } from '@/lib/watched/branch'
import { crowdHeight, isFlat } from '@/lib/watched/columns'
import { isPlain, type WatchedCompany } from '@/lib/watched/order'
import type { WatchView } from '@/lib/watched/view'
import { LISTED_IN, MISSING_HEADING, PRICE_YEAR, SECTOR, YOUR_COMPANIES } from '@/lib/watched/words'
import { useColumns } from './columns'
import type { WatchState } from './board'
import Crowds from './Crowds'
import Heading, { OrderChoice } from './Heading'
import { Removed } from './Removal'
import Row from './Row'
import { useWatch, type FiguresHere } from './shared'
import Stems from './Stems'
import { Keys } from './WatchLead'
import styles from './List.module.css'

/** What stands in the list, from the top: a company, the heading of those that miss a figure, or what was just removed. */
type Line = { is: 'company'; one: WatchedCompany } | { is: 'heading' } | { is: 'removed' }

function linesIn({ rows, missing }: WatchView, undone: WatchState['undone']): Line[] {
  const [first, last] = [rows, missing].map((group) => group.map((one): Line => ({ is: 'company', one }))) as [Line[], Line[]]
  if (undone?.what === 'company') {
    // The group it stood in may be gone with it.
    const group = undone.missing && last.length > 0 ? last : first
    group.splice(undone.missing && last.length === 0 ? first.length : undone.index, 0, { is: 'removed' })
  }
  return missing.length > 0 ? [...first, { is: 'heading' }, ...last] : first
}

const meets = (line: Line, key: WatchView['figures'][number]['key']): Meets =>
  line.is !== 'company' ? 'nothing' : line.one.company && valueOf(line.one.company, key) !== null ? 'value' : 'missing'

/** The crowds of the figures shown, and under them the reader's companies: from the middle of each crowd a line falls to every value. */
export default function List({ state, view, chosen, size, catalogue, places, read }: {
  state: WatchState
  view: WatchView
  /** How many figures stand over the list. */
  chosen: number
  size: Size
  catalogue: Catalogue | null
  places: readonly number[]
  read: FiguresHere
}) {
  const { pointed, isHeld } = useWatch()
  const partsRef = useRef<HTMLDivElement>(null)
  const { figures } = view
  const isAlone = state.saved.length === 1
  const isShown = chosen > 0
  /** No company has its place before the figures come, and no price is asked for one it would leave. */
  const isWaiting = read === 'loading' && !isAlone && !isPlain(view.order)
  /** The columns after the price. */
  const others = isShown ? figures.map(({ key }) => FIGURE_WORDS[key].name) : read === 'failed' ? [] : [SECTOR, LISTED_IN]
  const height = crowdHeight(size, { figures: chosen, companies: state.saved.length, open: state.open !== null })
  const columns = useColumns({ catalogue: isShown ? catalogue : null, partsRef, figures, places, alone: isAlone, height })
  const lines = useMemo(() => linesIn(view, state.undone), [state.undone, view])
  const stems = useMemo(() => figures.map(({ key }) => stemsOf(lines.map((line) => meets(line, key)))), [figures, lines])
  const stemsAt = (index: number): Stem[] => stems.map((stem) => stem[index]!)
  const orderChoice = isAlone && !isShown ? null : <OrderChoice state={state} view={view} read={read} />
  const priceOver = size === 'phone' ? <p className={styles.priceOver} aria-hidden="true"><span>{PRICE_YEAR}</span></p> : null
  return (
    <>
      {size === 'desk' ? null : (
        <div className={styles.slot}>
          {orderChoice}
          {isShown && size === 'phone' ? <Keys alone={isAlone} size={size} middle /> : null}
          {isShown ? null : priceOver}
        </div>
      )}
      <Heading state={state} view={view} chosen={chosen} size={size} order={size === 'desk' ? orderChoice : null} read={read} />
      <div data-list="">
        {isShown ? (
          <Crowds ref={partsRef} state={state} view={view} columns={columns} height={height} places={places} size={size} catalogue={catalogue}>
            {priceOver}
          </Crowds>
        ) : null}
        <div
          role="table"
          aria-label={YOUR_COMPANIES}
          aria-busy={isWaiting || undefined}
          className={styles.rows}
          onPointerOver={(event) => {
            if (event.pointerType !== 'touch' && !isHeld()) pointed.set(placeAt(event.target))
          }}
          onPointerLeave={() => pointed.set(null)}
          onFocus={(event) => {
            if (event.target.matches(':focus-visible')) pointed.set(placeAt(event.target))
          }}
          onBlur={() => pointed.set(null)}
        >
          <div role="rowgroup" className="sr-only">
            <div role="row">
              {['Company', PRICE_YEAR, ...others].map((name) => (
                <span key={name} role="columnheader">{name}</span>
              ))}
            </div>
          </div>
          {isWaiting ? state.saved.map(({ ticker }) => <Waiting key={ticker} />) : lines.map((line, index) => {
            const company = line.is === 'company' ? line.one : null
            const falling = columns && !isFlat(size, chosen)
              ? <Stems columns={columns} stems={stemsAt(index)} shape={size} company={company?.company ?? null} open={company !== null && company.ticker === state.open} />
              : null
            if (line.is === 'company') {
              return (
                <Row
                  key={line.one.ticker}
                  one={line.one}
                  view={view}
                  state={state}
                  columns={columns}
                  chosen={chosen}
                  size={size}
                  turn={index}
                  read={read}
                >
                  {falling}
                </Row>
              )
            }
            return (
              <div key={line.is} role="rowgroup" className={line.is === 'heading' ? styles.gap : styles.gone} style={{ '--turn': index } as CSSProperties}>
                {falling}
                <div role="row">
                  <div role="cell" aria-colspan={2 + others.length}>
                    {line.is === 'heading' ? <h2>{MISSING_HEADING}</h2> : <Removed undone={state.undone as Extract<WatchState['undone'], { what: 'company' }>} moving={state.moving} />}
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </>
  )
}

/** The room of a company whose place is not known yet. */
const Waiting = () => (
  <div className={styles.item} aria-hidden="true">
    <div className={styles.row} data-row="">
      <div className={styles.id}><Skeleton className="my-[3px] h-4 w-32 max-w-full" /></div>
    </div>
  </div>
)

function placeAt(target: EventTarget | null): number | null {
  const row = target instanceof Element ? target.closest(`[${COMPANY}]`) : null
  return row ? Number(row.getAttribute('data-place')) : null
}
