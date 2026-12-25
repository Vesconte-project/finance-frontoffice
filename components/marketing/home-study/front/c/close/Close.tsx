import type { CSSProperties } from 'react'
import EndSearch from '../../../coast/EndSearch'
import Play from '../../../one/manhattan/Play'
import edge from '../edge.module.css'
import Caption from '../Caption'
import styles from './Close.module.css'

const COAST = 'An old sea chart of Spain, Portugal and the north of Africa. The names of the ports are written along the shores.'

/** The files of one/close, in the inks of each theme: white and gold on ink, or ink and blue on paper. */
const THEMES = { light: 'front-c-close', dark: 'one-close' }

type Layer = readonly [file: string, x: number, y: number, width: number, height: number]

/** The chart in layers, as in one/close: first the coast, then the names by stretches of shore, in the order of a voyage. In the units of the frame. */
const LAYERS: Readonly<Record<'desk' | 'phone', readonly Layer[]>> = {
  desk: [['coast', 72, 4, 836, 852], ['1', 210, 0, 420, 278], ['2', 14, 197, 203, 381], ['3', 119, 559, 393, 149], ['4', 486, 274, 193, 367], ['5', 631, 28, 275, 518], ['6', 270, 611, 637, 245]],
  phone: [['coast', 73, 14, 317, 545], ['1', 213, 32, 177, 84], ['2', 14, 34, 206, 386], ['3', 121, 401, 263, 151]],
}

/** The chart of one theme. CSS alone picks one: the other is display: none and lazy, so it stays on the server. */
function Chart({ theme }: { theme: keyof typeof THEMES }) {
  const file = (name: string, type: string) => `/home-study/${THEMES[theme]}-${name}${theme === 'light' ? '-light' : ''}.${type}`
  return (
    <div className={styles[theme]} role="img" aria-label={COAST}>
      <picture className={styles.lines}>
        <source media="(max-width: 599px)" srcSet={file('lines-phone', 'svg')} width={560} height={824} />
        <source media="(max-width: 959px), (max-width: 1159px) and (orientation: portrait)" srcSet={file('lines-tablet', 'svg')} width={908} height={1256} />
        <img src={file('lines', 'svg')} width={2000} height={856} alt="" loading="lazy" />
      </picture>
      {(['desk', 'phone'] as const).map((frame) => (
        <div key={frame} className={`${styles.ink} ${styles[frame]}`}>
          {LAYERS[frame].map(([name, x, y, width, height], at) => (
            // eslint-disable-next-line @next/next/no-img-element -- already the exact file for the size shown
            <img key={name} src={file(`${frame}-${name}`, 'webp')} width={width} height={height} alt="" loading="lazy" decoding="async" className={at ? styles.names : undefined} style={{ '--x': x, '--y': y, '--w': width, '--at': `${(at - 1) * 140}ms` } as CSSProperties} />
          ))}
        </div>
      ))}
    </div>
  )
}

/** The page ends on the chart its drawings come from, in the reader's light, with the search in open sea. */
export default function Close() {
  return (
    <Play className={styles.section} aria-labelledby="front-c-close" lasts={900}>
      <div className={styles.sea}>
        {/* First, so that the title is read before the picture. */}
        <div className={`${edge.edge} ${styles.words}`}>
          <h2 id="front-c-close">Look up another&nbsp;company</h2>
          <div className={styles.search}><EndSearch placeholder="Search a company" /></div>
        </div>
        <Chart theme="light" />
        <Chart theme="dark" />
      </div>
      <Caption place="Spain and Portugal, from an atlas of about 1535" data={<>University of Pennsylvania, LJS&nbsp;28</>} short={<>Spain, about 1535. Data: Penn, LJS&nbsp;28</>} id="chart" of="the chart" />
    </Play>
  )
}
