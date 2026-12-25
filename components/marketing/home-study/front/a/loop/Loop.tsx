import Credit from '../../../one/Credit'
import railway from '../../../next/atlas/drawn/up.json'
import { osm } from '../../../next/sources/links'
import SourcesLink from '../../../next/sources/SourcesLink'
import themed from '../../../one/apple/Themed.module.css'
import Head from '../Head'
import styles from './Loop.module.css'
import Report from './Report'

/** Its report, where a railway goes round over itself and on. */
export default function Loop() {
  return (
    <Report
      id="front-a-test"
      head={<div className={styles.head}><Head id="front-a-test" title="Read its report" text="Tested on days it never saw." /></div>}
      plate={(['light', 'dark'] as const).map((theme) => (
        <picture key={theme} className={themed[theme]}>
          <source media="(max-width: 1199px)" srcSet={`/home-study/next-atlas-up-tablet-${theme}.avif`} />
          <img src={`/home-study/next-atlas-up-desk-${theme}.avif`} alt="The Tehachapi Loop from above, a railway that turns round a hill and passes over itself" loading="lazy" decoding="async" />
        </picture>
      ))}
      ways={[
        { cut: 'desk', box: '-960 0 1920 832', d: railway.desk.above[0] },
        { cut: 'narrow', box: '-320 0 640 462', d: `${railway.narrow.above[0]}L-172 322` },
      ]}
      credit={<Credit>The Tehachapi Loop, California. Data: USGS, {osm}. <SourcesLink id="tehachapi-loop" of="Tehachapi Loop" /></Credit>}
    />
  )
}
