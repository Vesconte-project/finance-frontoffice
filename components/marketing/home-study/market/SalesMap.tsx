import Link from 'next/link'
import { formatFullDay, formatMonth } from '@/lib/format-date'
import { billions, MAPS, YEAR_ENDS, type DrawingName, type Tile } from './sales-map'
import styles from './SalesMap.module.css'

/** Three grounds are enough, since every sector is named: no two that touch share one. */
const GROUNDS: Record<string, 'blue' | 'teal' | 'slate'> = {
  'Shops and consumer': 'blue',
  'Technology': 'teal',
  'Media and telecoms': 'slate',
  'Health': 'teal',
  'Finance': 'slate',
  'Industry': 'blue',
  'Energy': 'teal',
}

function CompanyTile({ tile: { company: { name, ticker, sales, end }, box, label } }: { tile: Tile }) {
  // Whole pixels down, so tiles side by side end on the same line.
  const top = Math.round(box.y), height = Math.round(box.y + box.height) - top
  return (
    <Link
      prefetch={false}
      href={`/stocks/${ticker}`}
      className={styles.tile}
      style={{ left: `${box.x.toFixed(3)}%`, top, width: `calc(${box.width.toFixed(3)}% - var(--gap))`, height: `calc(${height}px - var(--gap))` }}
      aria-label={`${name}, ${billions(sales)} in sales, fiscal year ended ${formatFullDay(end)}`}
    >
      {label ? (
        <>
          <span className={styles.name} style={{ fontSize: label.name, whiteSpace: label.lines === 1 ? 'nowrap' : undefined }}>{label.text}</span>
          <span className={styles.figure} style={{ fontSize: label.figure }}>{billions(sales)}</span>
        </>
      ) : null}
    </Link>
  )
}

function Drawing({ name, className }: { name: DrawingName; className: string }) {
  return (
    <div className={className}>
      <div className={styles.sheet}>
        {MAPS[name].map((sector) => (
          <section key={sector.name} data-ground={GROUNDS[sector.name]} aria-label={sector.name}>
            <h2 style={{ left: `${sector.box.x.toFixed(3)}%`, top: Math.round(sector.box.y) }}>{sector.name}</h2>
            {sector.tiles.map((tile) => <CompanyTile key={tile.company.ticker} tile={tile} />)}
          </section>
        ))}
      </div>
    </div>
  )
}

/** Large companies by sales, each tile the way into its page. */
export default function SalesMap() {
  return (
    <figure className={styles.map} data-field-obstacle>
      <figcaption>
        <span>Area is sales in the last fiscal year, ended {formatMonth(YEAR_ENDS.first)} to {formatMonth(YEAR_ENDS.last)}, as filed with the SEC.</span>
      </figcaption>
      <Drawing name="wide" className={styles.wide} />
      <Drawing name="medium" className={styles.medium} />
      <Drawing name="phone" className={styles.phone} />
    </figure>
  )
}
