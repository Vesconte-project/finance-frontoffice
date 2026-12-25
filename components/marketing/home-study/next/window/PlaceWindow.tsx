import type { CSSProperties } from 'react'
import BrowserWindow from '../../window/BrowserWindow'
import type { PlaceId } from '../atlas/week'
import { PAGES } from './pages'
import styles from './PlaceWindow.module.css'

/** The page as it was photographed, in its own pixels: cut where its bars stand, or under the words of the amount. */
const WIDTH = 264
const BARS = 314.25
const WORDS = 238

/** The section a window stands in: everything in it can place itself by the window (PlaceWindow.module.css). */
export const room = styles.room
/** Its caption: beside a window that hangs under the plate, and otherwise under it, ending before the line. */
export const caption = styles.caption

/** What that section says about its window. */
export const about = (place: PlaceId) => ({ '--ends': PAGES[place].ends }) as CSSProperties

/**
 * A company's own page here, in a window on the sheet of its place. The place's line ends in it, at the amount of the
 * last year, and what leads on down the page starts under that year's bar: the sheet draws both. The whole window is one
 * link to that page.
 */
export default function PlaceWindow({ place }: { place: PlaceId }) {
  const { file, symbol, alt, short } = PAGES[place]
  const cuts = [['', 318, short ? WORDS : BARS, styles.wide], ['-phone', 348, BARS, styles.phone]] as const
  return (
    <div className={styles.stand}>
      {cuts.map(([cut, width, height, on]) => (
        <BrowserWindow
          key={cut}
          className={`${styles.window} ${on}`}
          fit="shrink"
          address={`/stocks/${symbol}`}
          href={`/stocks/${symbol}`}
          light={`/home-study/next-window-${file}${cut}-light.webp`}
          dark={`/home-study/next-window-${file}${cut}-dark.webp`}
          width={width}
          height={Math.round((height * width) / WIDTH)}
          alt={alt}
        />
      ))}
    </div>
  )
}
