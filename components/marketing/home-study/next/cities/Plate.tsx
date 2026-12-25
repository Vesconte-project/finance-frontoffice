import type { CityId } from './city'
import styles from './City.module.css'
import type { Sky } from './sky'

/** The relief and the ruled lines over its water, with a file for each theme and each of three cuts. On paper it is always the widest (City.module.css). CSS alone picks the theme: the other is display: none and lazy, so it stays on the server. With `sky` it is that one, also while the next city, which may have the other, comes over it. */
export default function Plate({ city, sky, className }: { city: CityId; sky?: Sky; className?: string }) {
  const file = `/home-study/next-city-${city}`
  return (
    <div className={className ? `${styles.plates} ${className}` : styles.plates} data-city={city} data-theme-preview={sky} aria-hidden="true">
      {(['light', 'dark'] as const).map((theme) => (
        <div key={theme} className={styles[theme]}>
          <picture>
            <source media="screen and (max-width: 480px)" srcSet={`${file}-phone-${theme}.avif`} />
            <source media="screen and (max-width: 1023px)" srcSet={`${file}-tab-${theme}.avif`} />
            <img className={styles.plate} src={`${file}-desk-${theme}.avif`} width={1920} height={856} alt="" loading="lazy" decoding="async" />
          </picture>
          <picture>
            <source media="screen and (max-width: 1023px)" srcSet={`${file}-tab-lines-${theme}.svg`} />
            <img className={styles.lines} src={`${file}-desk-lines-${theme}.svg`} width={1920} height={856} alt="" loading="lazy" decoding="async" />
          </picture>
        </div>
      ))}
    </div>
  )
}
