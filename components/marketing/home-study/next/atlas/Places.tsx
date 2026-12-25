import Link from 'next/link'
import type { CSSProperties } from 'react'
import { about, measures } from '../window/PlaceWindow'
import Door from './Door'
import small from './drawn/small.json'
import { BP, UP } from './plans'
import styles from './Places.module.css'
import Row from './Row'
import { PLACES, type PlaceId } from './week'

/**
 * The open sheet's line. `to`: the point of the small drawing it runs into. `narrow`: where it leaves the place on a
 * narrow screen, in the plan's units from the middle, when it goes straight down from there; otherwise it comes down at
 * the column's right edge, as on a wide screen. Out of a window it comes from under the last bar.
 */
const LINES: Record<PlaceId, { to: [number, number]; narrow?: number }> = {
  'apple-park': { to: [50, 1] },
  'tehachapi-loop': { to: [19.2, 1], narrow: UP.narrow.exit[0] },
  'bagdad-mine': { to: [58.7, 7] },
  'swatch-roof': { to: [5.6, 1] },
  'rotterdam-refinery': { to: [11.5, 1], narrow: BP.narrow.chain[BP.narrow.chain.length - 1][0] },
}

function Small({ place }: { place: PlaceId }) {
  const { box: [width, height], d } = small[place]
  return (
    <svg className={styles.small} viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="xMinYMid" fill="none" aria-hidden="true">
      <path d={d} vectorEffect="non-scaling-stroke" />
    </svg>
  )
}

/**
 * The five places as small line drawings: the way to the others. The line of the open sheet comes down into the row and
 * goes on as its own drawing; each of the others opens its sheet in the same room, and under each is its company, on a
 * phone alone. No title is seen, and nothing says how the places take turns. The page that shows it reads `?place=` with
 * `placeFrom` (week.ts) and gives the answer to `Sheet` and to `open`, and `window` to both.
 */
export default function Places({ open, window = false }: { open: PlaceId; window?: boolean }) {
  // Without a window Apple's line ends in its report.
  const line = window || open !== 'apple-park' ? LINES[open] : undefined
  const [width] = small[open].box
  const where = line && {
    '--here': PLACES.findIndex(({ id }) => id === open),
    '--wide': width,
    '--to-x': line.to[0],
    '--to-y': line.to[1] - 50,
    '--from': line.narrow ?? 0,
    ...(window ? about(open) : {}),
  }
  return (
    <Row key={open} className={styles.section} aria-labelledby="atlas-places">
      <div
        className={window ? `${styles.row} ${measures}` : styles.row}
        data-line={line && (line.narrow === undefined ? 'right' : 'left')}
        data-window={window || undefined}
        style={where as CSSProperties}
      >
        <h2 id="atlas-places" className="sr-only">Places and their companies</h2>
        <ul>
          {PLACES.map(({ id, name, symbol, company }) => {
            const says = <><Small place={id} /><span className={styles.name}>{name}</span></>
            const [, the, own] = /^(The )?(.*)$/.exec(company)!
            return (
              <li key={id}>
                {id === open
                  ? <span className={`${styles.place} ${styles.open}`} aria-current="true">{says}</span>
                  : <Door place={id} className={styles.place}>{says}</Door>}
                <Link className={styles.company} href={`/stocks/${symbol}`} prefetch={false}>{the ? <span className={styles.the}>{the}</span> : null}{own}</Link>
              </li>
            )
          })}
        </ul>
        {line ? <span className={styles.line} aria-hidden="true"><i className={styles.drop} /><i className={styles.along} /><i className={styles.down} /></span> : null}
      </div>
    </Row>
  )
}
