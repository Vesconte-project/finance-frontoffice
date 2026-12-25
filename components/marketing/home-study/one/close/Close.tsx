import type { ReactNode } from 'react'
import EndSearch from '../../coast/EndSearch'
import Credit from '../Credit'
import Play from '../manhattan/Play'
import styles from './Close.module.css'

const COAST = 'An old sea chart: Spain and Portugal, the Balearic Islands and the north of Africa, with the names of the ports written along the shores.'

/**
 * The chart in layers: first the coast, then the names, by stretches of shore in the order of a voyage from Bordeaux round
 * to Provence, and Africa last. No name is cut between two. Measured in the units of the frame.
 */
const LAYERS = {
  desk: [
    { file: 'desk-coast', x: 72, y: 4, width: 836, height: 852 },
    { file: 'desk-1', x: 210, y: 0, width: 420, height: 278 },
    { file: 'desk-2', x: 14, y: 197, width: 203, height: 381 },
    { file: 'desk-3', x: 119, y: 559, width: 393, height: 149 },
    { file: 'desk-4', x: 486, y: 274, width: 193, height: 367 },
    { file: 'desk-5', x: 631, y: 28, width: 275, height: 518 },
    { file: 'desk-6', x: 270, y: 611, width: 637, height: 245 },
  ],
  phone: [
    { file: 'phone-coast', x: 73, y: 14, width: 317, height: 545 },
    { file: 'phone-1', x: 213, y: 32, width: 177, height: 84 },
    { file: 'phone-2', x: 14, y: 34, width: 206, height: 386 },
    { file: 'phone-3', x: 121, y: 401, width: 263, height: 151 },
  ],
}

function Ink({ frame, className }: { frame: keyof typeof LAYERS; className: string }) {
  return (
    <div className={`${styles.ink} ${className}`} role="img" aria-label={COAST}>
      {LAYERS[frame].map(({ file, x, y, width, height }, at) => (
        // eslint-disable-next-line @next/next/no-img-element -- already the exact file for the size shown
        <img key={file} src={`/home-study/one-close-${file}.webp`} width={width} height={height} alt="" loading="lazy" decoding="async" className={at ? styles.names : undefined} style={{ '--x': x, '--y': y, '--w': width, '--at': `${(at - 1) * 140}ms` } as React.CSSProperties} />
      ))}
    </div>
  )
}

/** The page ends on the chart its drawings come from, with the search in open sea. Dark in both themes. `credit`: another caption than its own. */
export default function Close({ credit }: { credit?: ReactNode }) {
  return (
    <Play className={styles.section} aria-labelledby="one-close" lasts={900}>
      <div className={styles.sea}>
        {/* First, so that the title is read before the picture. */}
        <div className={styles.words}>
          <h2 id="one-close">Look up another&nbsp;company</h2>
          <div className={styles.search}><EndSearch placeholder="Search a company" /></div>
        </div>
        <picture className={styles.lines}>
          <source media="(max-width: 599px)" srcSet="/home-study/one-close-lines-phone.svg" width={560} height={824} />
          <source media="(max-width: 959px)" srcSet="/home-study/one-close-lines-tablet.svg" width={908} height={1256} />
          <img src="/home-study/one-close-lines.svg" width={2000} height={856} alt="" loading="lazy" />
        </picture>
        <Ink frame="desk" className={styles.desk} />
        <Ink frame="phone" className={styles.phone} />
      </div>
      {credit ? (
        <Credit>{credit}</Credit>
      ) : (
        <Credit short={<>Spain and Portugal, redrawn from an atlas of about 1535, two centuries after our namesake, Pietro Vesconte. Penn, LJS&nbsp;28.</>}>
          Spain, Portugal and the western Mediterranean, redrawn from a portolan atlas made in Venice about 1535, two centuries after our namesake, Pietro Vesconte. University of Pennsylvania, LJS&nbsp;28.
        </Credit>
      )}
    </Play>
  )
}
