import BrowserWindow from '../window/BrowserWindow'
import Themed from './Themed'
import styles from './NvidiaPlan.module.css'

/** Nvidia's own copy of the report the row comes from, open at its page. */
export const REPORT = 'https://s201.q4cdn.com/141608511/files/doc_financials/2026/q4/10K-NVDA.pdf#page=51'
const PHOTOGRAPH = 'Nvidia’s two buildings from straight above, white roofs of triangles. A seam in the roof of the second one is where the photograph stops.'
const DRAWING = 'The rest of the second building, drawn in fine lines: its roof of triangles, every skylight, and the streets beyond.'

/**
 * A seam in the roof of Nvidia's second building cuts the photograph. The same line runs on under the filed revenue and
 * up to the number on our page. With less room than a desktop's, the paper gives way and the line goes straight to our
 * page. Units are counted from the middle of the page; the files were cut to these numbers.
 */
export default function NvidiaPlan() {
  return (
    <div className={styles.plan}>
      <div className={`${styles.ground} ${styles.onDesk}`}>
        <Themed name="survey-nvidia-lines" type="svg" width={1920} height={936} className={styles.drawing} alt={DRAWING} />
        <Themed name="survey-nvidia" width={1070} height={936} className={styles.photograph} alt={PHOTOGRAPH} />
      </div>
      <div className={`${styles.ground} ${styles.onPhone}`}>
        <Themed name="survey-nvidia-phone-lines" type="svg" width={640} height={780} className={styles.drawing} alt={DRAWING} />
        <Themed name="survey-nvidia-phone" width={380} height={600} className={styles.photograph} alt={PHOTOGRAPH} />
      </div>
      <a className={styles.paper} href={REPORT}>
        {/* eslint-disable-next-line @next/next/no-img-element -- a vector file, shown as it is */}
        <img src="/home-study/survey-slip.svg" width={460} height={286} loading="lazy" alt="NVIDIA Corporation, consolidated statements of income, as filed. Revenue: 215,938 million dollars for the year ended January 25, 2026." />
      </a>
      {/* The line runs in under the window, which ends it. */}
      <svg className={`${styles.line} ${styles.onDesk}`} viewBox="-960 0 1920 936" aria-hidden="true">
        <path className={styles.throughPaper} d="M89.76-1L-309.9 690H600" />
        <path className={styles.toWindow} d="M89.76-1L-419.8 880H600" />
      </svg>
      <svg className={`${styles.line} ${styles.onPhone}`} viewBox="-320 0 640 780" aria-hidden="true"><path d="M25.67-1L-169.2 336" /></svg>
      <BrowserWindow
        className={styles.window}
        fit="shrink"
        address="/stocks/NVDA/fundamentals"
        href="/stocks/NVDA/fundamentals"
        light="/home-study/survey-nvidia-window-light.webp"
        dark="/home-study/survey-nvidia-window-dark.webp"
        width={346}
        height={355}
        alt="NVIDIA Corporation’s page on Vesconte: revenue of $215.94 billion in fiscal 2026."
      />
    </div>
  )
}
