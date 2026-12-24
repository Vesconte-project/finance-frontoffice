import BrowserWindow from '../../window/BrowserWindow'
import Credit from '../Credit'
import Play from './Play'
import styles from './Proof.module.css'

/** The company's own copy; its printed page 52 is sheet 58 of the file. */
const FILING = 'https://s206.q4cdn.com/795948973/files/doc_financials/2025/ar/10-K-without-Exhibits.pdf#page=58'
const PAGE = 'Pfizer Inc. on Vesconte: revenue of $62.58 billion in sales last year.'
const PAPER = 'The top of Pfizer’s statement of operations, page 52 of its annual report: total revenues of $62,579 million in 2025.'

/** Pfizer's page and the report behind it, side by side, cut across the foot. One line runs under the same number on both. */
export default function Proof() {
  return (
    <Play className={styles.section} aria-labelledby="one-proof" start={0.88} lasts={900}>
      <h2 id="one-proof" className="sr-only">Pfizer’s page and its report</h2>
      <div className={styles.ground}>
        <BrowserWindow
          className={styles.page}
          fit="shrink"
          address="/stocks/PFE/fundamentals"
          href="/stocks/PFE/fundamentals"
          light="/home-study/one-manhattan-page-light.webp"
          dark="/home-study/one-manhattan-page-dark.webp"
          width={346}
          height={322}
          alt={PAGE}
        />
        <a className={styles.paper} href={FILING}>
          {(['light', 'dark'] as const).map((theme) => (
            <picture key={theme} className={styles[theme]}>
              <source media="(max-width: 959px)" srcSet={`/home-study/one-manhattan-paper-phone-${theme}.svg`} width={350} height={377} />
              <img src={`/home-study/one-manhattan-paper-${theme}.svg`} width={780} height={461} alt={PAPER} loading="lazy" />
            </picture>
          ))}
        </a>
        <span className={styles.line} aria-hidden="true" data-start><i /><i /><i /><i /></span>
      </div>
      <Credit>Pfizer’s sales in 2025, on its page here and in its annual report, <a href={FILING}>Form 10-K, page 52</a>, filed February 26, 2026.</Credit>
    </Play>
  )
}
