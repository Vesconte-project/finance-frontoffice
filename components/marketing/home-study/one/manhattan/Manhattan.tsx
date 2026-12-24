import Link from 'next/link'
import Credit from '../Credit'
import { DESK, PHONE, type ChartData, type ChartName } from './chart-data'
import styles from './Manhattan.module.css'
import Play from './Play'
import Reading from './Reading'

/** When each name comes, in milliseconds: in order down the coast, and the twelve in gold after all the others. */
const comesAt = ({ y, great, symbol }: ChartName, { names }: ChartData) => {
  if (!great) return Math.round(120 + (y / 800) * 480)
  return 720 + 22 * names.filter((name) => name.great).sort((a, b) => a.y - b.y).findIndex((name) => name.symbol === symbol)
}

/** `row`: the pitch of the names, so that no two targets lie over each other. */
function Chart({ chart, row, className }: { chart: ChartData; row: number; className: string }) {
  const { drawing, width, height, bleed } = chart
  const viewBox = `${-bleed} 0 ${width + 2 * bleed} ${height}`
  return (
    <div className={`${styles.chart} ${className}`}>
      {/* What never moves is a picture of its own, so it is painted once. */}
      <svg className={styles.water} viewBox={viewBox} fill="none" aria-hidden="true">
        <use className={styles.half} href={`${drawing}#half`} />
        <use className={styles.quarter} href={`${drawing}#quarter`} />
        <use className={styles.opposite} href={`${drawing}#opposite`} />
      </svg>
      {/* The land covers the ruled lines: they stop at the shore. */}
      <svg viewBox={viewBox} fill="none" aria-hidden="true">
        <use className={styles.land} href={`${drawing}#land`} />
      </svg>
      <svg viewBox={viewBox} role="group" aria-label="Chart of Manhattan, each company’s name on the shore and tied to its head office">
        {chart.names.map((company) => {
          const { symbol, name, says, x, y, width: long, shore, office, west, great } = company
          const line = `${name}, ${says}`
          return (
            <Link key={symbol} href={`/stocks/${symbol}`} prefetch={false} className={styles.company} aria-label={line} data-says={line} data-great={great ? '' : undefined} style={{ '--at': `${comesAt(company, chart)}ms` } as React.CSSProperties}>
              <rect className={styles.hit} x={(west ? x - long : x) - 6} y={y - row / 2} width={long + 12} height={row} rx="2" />
              <path className={styles.tie} pathLength="1" d={`M${shore}L${office}`} />
              <path className={styles.office} d={`M${office[0] - 3} ${office[1]}h6m-3-3v6`} />
              <text className={styles.name} x={x} y={y} dy=".34em" textAnchor={west ? 'end' : 'start'}>{name}</text>
            </Link>
          )
        })}
      </svg>
      <svg className={styles.shore} viewBox={viewBox} fill="none" aria-hidden="true">
        <use href={`${drawing}#west`} />
        <use href={`${drawing}#east`} />
      </svg>
    </div>
  )
}

/** The head offices of Manhattan, those of the larger companies this site has a page for, charted as an old chart shows ports: the names stand along the shore. It ends by itself; Proof is another section. */
export default function Manhattan() {
  return (
    <Play className={styles.section} aria-labelledby="one-manhattan" lasts={1200}>
      <div className={styles.sea}>
        {/* First, so that the title is read before the names it is about. */}
        <div className={styles.title}>
          <h2 id="one-manhattan">Head offices in&nbsp;Manhattan</h2>
          <Reading className={styles.reading}>
            <span className={styles.wide}>{DESK.names.length} companies to look up here, each&nbsp;with sales above $5&nbsp;billion.</span>
            <span className={styles.few}>{PHONE.names.length} companies to look up here.</span>{' '}
            <span className={styles.great}><span className={styles.light}>In blue</span><span className={styles.dark}>In gold</span>, the twelve largest profits.</span>
          </Reading>
        </div>
        <Chart chart={DESK} row={30} className={styles.desk} />
        <Chart chart={PHONE} row={27} className={styles.phone} />
      </div>
      <Credit>Shore: US Census Bureau, 2023. Offices, sales and profits: latest annual reports as of December 24, 2026.</Credit>
    </Play>
  )
}
