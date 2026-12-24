import Link from 'next/link'
import type { CSSProperties } from 'react'
import Play from '../../one/manhattan/Play'
import Door from './Door'
import small from './drawn/small.json'
import { BP, UP } from './plans'
import styles from './Places.module.css'
import { placeOfTheWeek, PLACES, type PlaceId } from './week'

/**
 * The open sheet's line. `to`: the point of the small drawing it runs into. `narrow`: where it comes down on a narrow
 * screen, in the plan's units from the middle; on a wide one, and here without a number, that is the column's right edge.
 */
const LINES: Partial<Record<PlaceId, { to: [number, number]; narrow?: number }>> = {
  // Apple's ends in its report.
  'tehachapi-loop': { to: [19.2, 1], narrow: UP.narrow.exit[0] },
  'bagdad-mine': { to: [58.7, 7] },
  'swatch-roof': { to: [5.6, 1] },
  'rotterdam-refinery': { to: [11.5, 1], narrow: BP.narrow.chain[BP.narrow.chain.length - 1][0] },
}

/** Milliseconds: the longest sheet, which the row waits for (Places.module.css), and then the row's own line. */
const LASTS = 4000

function Small({ place }: { place: PlaceId }) {
  const { box: [width, height], d } = small[place]
  return (
    <svg className={styles.small} viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="xMinYMid" fill="none" aria-hidden="true">
      <path d={d} vectorEffect="non-scaling-stroke" />
    </svg>
  )
}

/**
 * The five places as small line drawings, in the order they take their weeks. The line of the open sheet comes down into
 * the row, past its title, and goes on as its own drawing; each of the others opens its sheet in the same room, and under
 * each is its company. The page that shows it reads
 * `?place=` with `placeFrom` (week.ts) and gives the answer to `Sheet` and to `open`.
 */
export default function Places({ open, at }: { open: PlaceId; at: Date }) {
  const line = LINES[open]
  const now = placeOfTheWeek(at)
  const [width] = small[open].box
  const where = line && {
    '--here': PLACES.findIndex(({ id }) => id === open),
    '--wide': width,
    '--to-x': line.to[0],
    '--to-y': line.to[1] - 50,
    '--from': line.narrow ?? 0,
  }
  return (
    <Play className={styles.section} aria-labelledby="atlas-places" lasts={LASTS} start={0.92}>
      <div key={open} className={styles.row} data-line={line && (line.narrow === undefined ? 'right' : 'left')} style={where as CSSProperties}>
        <h2 id="atlas-places">One place a week</h2>
        <ul>
          {PLACES.map(({ id, name, symbol, company }) => {
            const says = <><Small place={id} /><span className={styles.name}>{name}</span></>
            return (
              <li key={id}>
                {id === open
                  ? <span className={`${styles.place} ${styles.open}`} aria-current="true">{says}</span>
                  : <Door place={id} className={styles.place}>{says}</Door>}
                <Link className={styles.company} href={`/stocks/${symbol}`} prefetch={false}>{company}</Link>
                {id === now ? <span className={styles.week}>This week</span> : null}
              </li>
            )
          })}
        </ul>
        {line ? <span className={styles.line} aria-hidden="true"><i className={styles.drop} /><i className={styles.along} /><i className={styles.down} /></span> : null}
      </div>
    </Play>
  )
}
