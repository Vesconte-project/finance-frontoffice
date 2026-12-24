import BrowserWindow from '../../window/BrowserWindow'
import Credit from '../Credit'
import SeamLine from './SeamLine'
import Themed from './Themed'
import styles from './Nvidia.module.css'

/**
 * The left of the seam: the county's photograph, or the same roof as our own solid drawing. The photograph has no
 * written licence, so this one word takes it off the page, its credit included.
 */
const PHOTOGRAPH = true

/** Nvidia's own copy of the report the number comes from, open at its page. */
const REPORT = 'https://s201.q4cdn.com/141608511/files/doc_financials/2026/q4/10K-NVDA.pdf#page=55'

const OSM = 'https://www.openstreetmap.org/copyright'

const DRAWING = 'The rest of the roof in fine lines: its triangles, every skylight, and the streets around it.'

/**
 * A seam in the roof of Nvidia's Voyager building divides the picture: on one side the roof is solid, on the other it is
 * drawn. A second line leaves the seam along a row of the roof and ends at the number on our page of the company: what it paid
 * its shareholders, with the year on the page itself.
 */
export default function Nvidia({ photograph = PHOTOGRAPH }: { photograph?: boolean }) {
  const roof = photograph
    ? 'The Voyager building from straight above, a pale roof of triangles. A seam in the roof is where the photograph stops.'
    : 'The Voyager building from straight above, a pale roof of triangles on dark ground. A seam in the roof is where the solid drawing stops.'
  return (
    <section className={styles.section} aria-labelledby="one-nvidia">
      <h2 id="one-nvidia" className="sr-only">Nvidia’s dividends</h2>
      <SeamLine className={styles.plan}>
        <Themed name="lines" type="svg" width={3060} height={1510} alt={DRAWING} className={`${styles.wide} ${styles.onWide}`} />
        <Themed name="lines-tall" type="svg" width={1960} height={2340} alt={DRAWING} className={`${styles.tall} ${styles.onTall}`} />
        <div className={styles.solid} data-solid>
          {photograph ? (
            <>
              <Themed name="photo" width={1830} height={1510} alt={roof} className={`${styles.photo} ${styles.onWide}`} />
              <Themed name="photo-tall" width={1480} height={1830} alt={roof} className={`${styles.photoTall} ${styles.onTablet}`} />
              <Themed name="photo-phone" width={1080} height={1250} alt={roof} className={`${styles.photoPhone} ${styles.onPhone}`} />
            </>
          ) : (
            <>
              <Themed name="solid" type="svg" width={3060} height={1510} alt={roof} className={`${styles.wide} ${styles.onWide}`} />
              <Themed name="solid-tall" type="svg" width={1960} height={2340} alt={roof} className={`${styles.tall} ${styles.onTall}`} />
            </>
          )}
        </div>
        {([['', 412, 264, styles.onWindow], ['-phone', 346, 264, styles.onPhone]] as const).map(([cut, width, height, on]) => (
          <BrowserWindow
            key={cut}
            className={`${styles.window} ${on}`}
            fit="shrink"
            address="/stocks/NVDA/fundamentals"
            href="/stocks/NVDA/fundamentals"
            light={`/home-study/one-nvidia-window${cut}-light.webp`}
            dark={`/home-study/one-nvidia-window${cut}-dark.webp`}
            width={width}
            height={height}
            alt="NVIDIA Corporation’s page on Vesconte: total dividends paid, $974 million in fiscal 2026."
          />
        ))}
        {/* After the window, which brightens them. The second copy of the seam is only there while it moves. */}
        {(['seam', 'slide'] as const).map((name) => (
          <span key={name} className={`${styles.seam} ${styles[name]}`} {...{ [`data-${name}`]: '' }} aria-hidden="true">
            <svg viewBox="0 0 .579835 1" preserveAspectRatio="none"><path d="M.579835 0L0 1" /></svg>
          </span>
        ))}
        <span className={styles.roof} data-roof aria-hidden="true" />
        <span className={styles.drop} data-drop aria-hidden="true" />
        <span className={styles.row} data-row aria-hidden="true" />
      </SeamLine>
      <Credit
        short={<>Nvidia, Santa Clara, {photograph ? 'late 2022. Photograph: County of Santa Clara. ' : 'California. '}Lines: <a href={OSM}>©&nbsp;OpenStreetMap</a>. Dividends: <a href={REPORT}>Form 10-K, page 55</a>.</>}
      >
        Nvidia’s Voyager building, Santa Clara, California, {photograph ? 'late 2022' : 'traced from an aerial photograph of late 2022'}, north to the right.
        {photograph ? ' Photograph: County of Santa Clara.' : null} Lines: <a href={OSM}>©&nbsp;OpenStreetMap contributors</a>. Dividends: year ended January 25, 2026, <a className={styles.unbroken} href={REPORT}>Form 10-K, page 55</a>.
      </Credit>
    </section>
  )
}
