import Link from 'next/link'
import type { City, Place } from './city'
import styles from './City.module.css'

/** When each name comes, in milliseconds: in order along the shore, and those in gold after all the others. */
function comesAt(names: readonly Place[], along: City['along']) {
  const places = names.map((name) => name[along])
  const from = Math.min(...places)
  const length = Math.max(...places) - from
  const great = names.filter((name) => name.great).sort((a, b) => a[along] - b[along])
  return (name: Place) => (name.great ? 720 + 22 * great.indexOf(name) : Math.round(120 + ((name[along] - from) / length) * 480))
}

const CUTS = {
  desk: { viewBox: '0 0 1440 856', row: 30, square: 5.4 },
  phone: { viewBox: '0 0 390 700', row: 27, square: 4.6 },
}

/** The companies of one city: a square on each office, and a line from it to the name. */
export default function Names({ city, cut }: { city: City; cut: keyof typeof CUTS }) {
  const { viewBox, row, square } = CUTS[cut]
  const names = city[cut]
  const at = comesAt(names, city.along)
  const comes = (name: Place) => ({ '--at': `${at(name)}ms` }) as React.CSSProperties
  const path = ({ tie }: Place) => `M${tie.map((point) => point.join(' ')).join('L')}`
  return (
    <svg className={`${styles.names} ${styles[cut]}`} data-city={city.id} viewBox={viewBox} fill="none" role="group" aria-label={`Map of ${city.name}, each company’s name tied to its head office`}>
      {/* Under every line, so that none cuts another. */}
      <g aria-hidden="true">
        {names.map((name) => <path key={name.symbol} className={styles.cut} data-great={name.great ? '' : undefined} pathLength="1" d={path(name)} style={comes(name)} />)}
      </g>
      {names.map((company) => {
        const { symbol, name, says, x, y, width, tie, end, great, inland, halo, reach = [row / 2, row / 2] } = company
        const [east, south] = tie[tie.length - 1]
        const line = `${name}, ${says}`
        return (
          <Link key={symbol} href={`/stocks/${symbol}`} prefetch={false} className={styles.company} aria-label={line} data-says={line} data-great={great ? '' : undefined} data-inland={inland ? '' : undefined} style={comes(company)}>
            <rect className={styles.hit} x={(end ? x - width : x) - 6} y={y - reach[0]} width={width + 12} height={reach[0] + reach[1]} rx="2" />
            <path className={styles.tie} pathLength="1" d={path(company)} />
            <rect className={styles.office} x={east - square / 2} y={south - square / 2} width={square} height={square} />
            <text className={styles.name} x={x} y={y} dy=".34em" textAnchor={end ? 'end' : 'start'} style={halo ? { strokeWidth: `${halo}px` } : undefined}>{name}</text>
          </Link>
        )
      })}
    </svg>
  )
}
