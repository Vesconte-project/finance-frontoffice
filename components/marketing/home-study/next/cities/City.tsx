import Play from '../../one/manhattan/Play'
import { CITIES } from './all'
import Cities from './Cities'
import type { CityId } from './city'
import styles from './City.module.css'
import Line, { LASTS } from './Line'
import Names from './Names'
import Plate from './Plate'
import Sources from './Sources'
import Words from './Words'

/**
 * The head offices of one city on its measured ground: the companies this site has a page for, with sales above $5 billion.
 * The relief stands; the lines run and the names come along the shore, those in gold last. `at` is the server's moment, for
 * the time in the city. With `others` the reader can go from this city to the other three, and the page keeps its height;
 * without them the hour is in the title and one company's line goes on to its amount, last of all, for a page that shows the
 * cities one after another. `sky` draws the city in that theme
 * whatever the reader's is (`data-theme-preview` in app/globals.css gives the section the theme's colours).
 */
export default function City({ city, at, others = true, sky }: { city: CityId; at: Date; others?: boolean; sky?: 'light' | 'dark' }) {
  const id = `next-city-${city}`
  const shown = CITIES[city]
  // The names that run along a picture all stand in its lower half: they wait until that is in view.
  const start = shown.along === 'x' ? 0.4 : 0.8
  return (
    <Play className={styles.section} aria-labelledby={id} data-theme-preview={sky} start={start} lasts={others ? 1200 : LASTS}>
      {others ? <Cities first={city} at={at.getTime()} id={id} /> : (
        <>
          <div className={styles.sea}>
            <Plate city={city} />
            <Words city={shown} at={at.getTime()} id={id} hour />
            <Names city={shown} cut="desk" />
            <Names city={shown} cut="phone" />
            <Line city={shown} />
          </div>
          <Sources city={city} />
        </>
      )}
    </Play>
  )
}
