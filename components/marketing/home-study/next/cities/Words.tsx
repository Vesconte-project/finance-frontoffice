import Link from 'next/link'
import Reading from '../../one/manhattan/Reading'
import type { City } from './city'
import styles from './City.module.css'
import Clock from './Clock'
import { Arrives } from './Line'

/** How many of the names have room on this drawing: a narrow one says that they are not all. */
function Count({ city, where }: { city: City; where: React.ReactNode }) {
  return <span className={styles.few}>{city.phone.length} of the {city.desk.length} companies to look&nbsp;up {where}.</span>
}

/**
 * The title, the time in the city, and what the names are. While the reader rests on a name, the last says that company's
 * sales. With `hour`, for the page where the cities follow each other round the day, the time is in the title and one
 * company's amount stands under it, where that company's line ends (Line.tsx).
 */
export default function Words({ city, at, id, hour }: { city: City; at: number; id: string; hour?: boolean }) {
  const profits = <span className={styles.great}><span className={styles.blue}>In blue</span><span className={styles.gold}>In gold</span>, the {city.profits} largest profits.</span>
  if (hour) {
    const { symbol, name, says } = city.desk.find((place) => place.symbol === city.number.symbol)!
    const [amount, what] = says.split(' in ')
    const where = city.title.replace('Head offices ', '')
    return (
      <div className={`${styles.title} ${styles.hour}`} data-words={city.words}>
        <h2 id={id}><Clock at={at} zone={city.zone} /> in&nbsp;{city.name}</h2>
        <Reading className={styles.reading}>
          <span className={styles.wide}>{city.desk.length} companies to look&nbsp;up {where}.</span>
          <Count city={city} where={where} />{' '}
          {profits}
        </Reading>
        <p className={styles.number}>
          <strong>{amount}<Arrives city={city} /></strong>{' '}
          <span><Link href={`/stocks/${symbol}`} prefetch={false}>{name}</Link>{name.endsWith('s') ? '’' : '’s'} {what}</span>
        </p>
      </div>
    )
  }
  return (
    <div className={styles.title} data-words={city.words}>
      <h2 id={id}>{city.title}</h2>
      <p className={styles.time}><Clock at={at} zone={city.zone} /> in {city.name}</p>
      <Reading className={styles.reading}>
        <span className={styles.wide}>{city.desk.length} companies to look up here, each&nbsp;with sales above $5&nbsp;billion.</span>
        <Count city={city} where="here" />{' '}
        {profits}
      </Reading>
    </div>
  )
}
