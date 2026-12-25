import Credit from '../../../one/Credit'
import { osm } from '../../../next/sources/links'
import SourcesLink from '../../../next/sources/SourcesLink'
import themed from '../../../one/apple/Themed.module.css'
import scene from '../Scene.module.css'
import styles from './Roof.module.css'

const FILE = '/home-study/next-atlas-uhr'

/** A place alone, without a word on it. */
export default function Roof() {
  return (
    <section className={scene.scene} aria-label="The Swatch roof">
      <div className={styles.place}>
        {(['light', 'dark'] as const).map((theme) => (
          <picture key={theme} className={themed[theme]}>
            <source media="(max-width: 599px)" srcSet={`${FILE}-phone-${theme}.avif`} />
            <source media="(max-width: 959px)" srcSet={`${FILE}-tablet-${theme}.avif`} />
            <img src={`${FILE}-desk-${theme}.avif`} alt="The head office of Swatch from above, a long bent roof of small scales among trees and houses" loading="lazy" decoding="async" />
          </picture>
        ))}
      </div>
      <Credit>Head office of Swatch, Biel. Data: swisstopo, {osm}. <SourcesLink id="swatch-roof" of="Swatch roof" /></Credit>
    </section>
  )
}
