import type { CSSProperties } from 'react'
import BrowserWindow from '../../window/BrowserWindow'
import { PLACES, type PlaceId } from '../atlas/week'
import { PAGES, type Marks } from './pages'
import styles from './PlaceWindow.module.css'

/** The three pictures: how wide the page was, where it is cut, on the feet of its bars, and how wide it is shown. */
const CUTS = [
  { cut: '', page: 264, foot: 314.25, width: 318, on: styles.wide },
  { cut: '-middle', page: 420, foot: 290, width: 718, on: styles.middle },
  { cut: '-phone', page: 264, foot: 314.25, width: 348, on: styles.phone },
] as const

/** The section a window stands in: everything in it can place itself by the window (PlaceWindow.module.css). */
export const room = styles.room
/** Its caption, which ends before the line. */
export const caption = styles.caption
/** What stands under that section and goes on with its line: it can measure the window too. */
export const measures = styles.measures

const marks = (name: string, { ends, amount, bar: [from, to, top] }: Marks) => ({
  [`--${name}-ends`]: ends,
  [`--${name}-amount`]: amount,
  [`--${name}-bar`]: (from + to) / 2,
  [`--${name}-broad`]: to - from,
  [`--${name}-top`]: top,
})

/** What both say about the window. */
export const about = (place: PlaceId) => {
  const { spread: [west, east], narrow, middle } = PAGES[place]
  return { '--west': west, '--east': east, ...marks('narrow', narrow), ...marks('middle', middle) } as CSSProperties
}

/**
 * A company's own page here, in a window on the sheet of its place, under the company's name. The place's line ends in
 * it, at the amount of the last year, and what leads on down the page starts under that year's bar: the sheet draws both.
 * The whole window is one link to that page. While the line is on its way the amount and the bar are covered.
 */
export default function PlaceWindow({ place }: { place: PlaceId }) {
  const { file, symbol, alt } = PAGES[place]
  const { company } = PLACES.find(({ id }) => id === place)!
  return (
    <div className={styles.stand}>
      <p className={styles.name}>{company}</p>
      {CUTS.map(({ cut, page, foot, width, on }) => (
        <BrowserWindow
          key={cut}
          className={`${styles.window} ${on}`}
          fit="shrink"
          address={`/stocks/${symbol}`}
          href={`/stocks/${symbol}`}
          light={`/home-study/next-window-${file}${cut}-light.webp`}
          dark={`/home-study/next-window-${file}${cut}-dark.webp`}
          width={width}
          height={Math.round((foot * width) / page)}
          alt={alt}
        />
      ))}
      <i className={`${styles.cover} ${styles.amount}`} aria-hidden="true" />
      <i className={`${styles.cover} ${styles.last}`} aria-hidden="true" />
    </div>
  )
}
