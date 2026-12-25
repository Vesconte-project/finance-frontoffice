import Credit from '../../../one/Credit'
import SourcesLink from '../../../next/sources/SourcesLink'
import Head from '../Head'
import styles from './Day.module.css'
import Evening from './Evening'

const WORDS = { title: 'See today’s calls', text: 'One answer per company, daily.', href: '/lab/models', button: 'See models' }

function City({ theme, alt }: { theme: 'light' | 'dark'; alt: string }) {
  const file = '/home-study/next-city-new-york'
  return (
    <>
      <picture>
        <source media="(max-width: 599px)" srcSet={`${file}-phone-${theme}.avif`} />
        <source media="(max-width: 1199px)" srcSet={`${file}-tab-${theme}.avif`} />
        <img src={`${file}-desk-${theme}.avif`} alt={alt} loading="lazy" decoding="async" />
      </picture>
      <picture>
        <source media="(max-width: 1199px)" srcSet={`${file}-tab-lines-${theme}.svg`} />
        <img className={styles.lines} src={`${file}-desk-lines-${theme}.svg`} alt="" loading="lazy" decoding="async" />
      </picture>
    </>
  )
}

/** The answers of a day, where the evening comes over Manhattan. */
export default function Manhattan() {
  return (
    <Evening
      id="front-a-signals"
      heads={{
        Yesterday: <><div className={styles.above}><Head {...WORDS} /></div><div className={styles.beside}><Head {...WORDS} copy /></div></>,
        Today: <div className={styles.beside}><Head {...WORDS} id="front-a-signals" /></div>,
      }}
      plates={{ Yesterday: <City theme="light" alt="Manhattan from above, by day and by night" />, Today: <City theme="dark" alt="" /> }}
      credit={<Credit>Manhattan. Data: City of New York, USGS, Census Bureau. <SourcesLink id="new-york" of="Manhattan" /></Credit>}
    />
  )
}
