import Link from 'next/link'
import Play from '../../one/manhattan/Play'
import Reading from '../../one/manhattan/Reading'
import { CITIES } from '../cities/all'
import type { CityId } from '../cities/city'
import city from '../cities/City.module.css'
import Clock from '../cities/Clock'
import Line, { Arrives, LASTS } from '../cities/Line'
import Names from '../cities/Names'
import Plate from '../cities/Plate'
import Sources from '../cities/Sources'
import styles from './Hour.module.css'

/**
 * One city of the day: its part of next/cities as it stands there, with fewer words. The title says the hour and the city,
 * and one company's line goes on to its amount. The first city also says by what rule the four follow each other, once.
 * `sky` draws the city in that theme whatever the reader's is.
 */
export default function Hour({ id, at, first, sky }: { id: CityId; at: Date; first: boolean; sky?: 'light' | 'dark' }) {
  const shown = CITIES[id], title = `next-city-${id}`
  const { symbol, name, says } = shown.desk.find((place) => place.symbol === shown.number.symbol)!
  const [amount, what] = says.split(' in ')
  return (
    // The names that run along a picture all stand in its lower half: they wait until that is in view.
    <Play className={city.section} aria-labelledby={title} data-theme-preview={sky} start={shown.along === 'x' ? 0.4 : 0.8} lasts={LASTS}>
      <div className={city.sea}>
        <Plate city={id} />
        <div className={`${city.title} ${city.hour}`} data-words={shown.words}>
          <h2 id={title}><Clock at={at.getTime()} zone={shown.zone} /> in&nbsp;{shown.name}</h2>
          <Reading className={`${city.reading} ${first ? '' : styles.one}`}>
            {first && 'Four cities, as the day reaches them.'}
            <span className={city.great}><span className={city.blue}>In blue</span><span className={city.gold}>In gold</span>, the {shown.profits} largest profits.</span>
          </Reading>
          <p className={city.number}>
            <strong>{amount}<Arrives city={shown} /></strong>{' '}
            <span><Link href={`/stocks/${symbol}`} prefetch={false}>{name}</Link>{name.endsWith('s') ? '’' : '’s'} {what}</span>
          </p>
        </div>
        <Names city={shown} cut="desk" />
        <Names city={shown} cut="phone" />
        <Line city={shown} />
      </div>
      <Sources city={id} />
    </Play>
  )
}
