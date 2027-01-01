import Link from 'next/link'
import type { City } from './city'
import styles from './City.module.css'
import Clock from './Clock'
import { Arrives } from './Line'
import Reading from './Reading'
import { greatOf } from './words'
import { companyHref } from '@/lib/instruments/href'

/** The city, what its names in gold are, and one company's amount, where that company's line ends (Line.tsx). `hour`: the title begins with the hour there. */
export default function Words({ city, at, id, hour }: { city: City; at: number; id: string; hour?: boolean }) {
  const great = greatOf(city)
  const { symbol, name, says, waits } = city.desk.find((place) => place.symbol === city.number.symbol)!
  const [amount, what] = says.split(' in ')
  return (
    <div className={styles.title} data-words={city.words}>
      <h2 id={id}>{hour ? <><Clock at={at} zone={city.zone} /> in&nbsp;{city.name}</> : city.name}</h2>
      <Reading className={styles.reading}>
        {great ? <><span className={styles.blue}>In blue</span><span className={styles.gold}>In gold</span>, {great}</> : null}
      </Reading>
      <p className={styles.number}>
        <strong>{amount}<Arrives city={city} /></strong>{' '}
        <span>{waits ? name : <Link href={companyHref(symbol)} prefetch={false}>{name}</Link>}{name.endsWith('s') ? '’' : '’s'} {what}</span>
      </p>
    </div>
  )
}
