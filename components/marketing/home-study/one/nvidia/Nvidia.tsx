import BrowserWindow from '../../window/BrowserWindow'
import Credit from '../Credit'
import SeamLine from './SeamLine'
import Themed from './Themed'
import styles from './Nvidia.module.css'

/**
 * What stands left of the seam. `laser` is a survey of heights and echoes from the air, and no photograph: the light on
 * its slopes and its colours are ours, and so is the net of triangles and skylights on it, the same as right of the seam.
 * It is in the public domain, and the roof lines on every version but `county` are drawn from it. `county` is the
 * county's photograph, which has no written licence, with the lines traced on it. `drawn` is our own solid drawing.
 */
const PHOTOGRAPH: Photograph = 'laser'

type Photograph = keyof typeof MADE
const ROOF = 'the Voyager building from straight above, a pale roof of triangles'
const SURVEYED = {
  lines: 'lines',
  long: 'Nvidia’s Voyager building, drawn from a laser survey of April 14, 2020, north to the right. Data: U.S. Geological Survey. Streets:',
  short: 'Nvidia’s roof, drawn from U.S. Geological Survey laser data, April 2020. Streets:',
}
const MADE = {
  laser: { ...SURVEYED, plate: 'laser', net: true, alt: `A laser survey of ${ROOF} and small dark skylights. A seam in the roof is where the survey stops.` },
  county: {
    lines: 'county-lines',
    plate: 'photo',
    net: false,
    alt: `A photograph of ${ROOF}. A seam in the roof is where the photograph stops.`,
    long: 'Nvidia’s Voyager building, Santa Clara, California, late 2022, north to the right. Photograph: County of Santa Clara. Lines:',
    short: 'Nvidia, Santa Clara, late 2022. Photograph: County of Santa Clara. Lines:',
  },
  drawn: { ...SURVEYED, plate: null, net: false, alt: `A drawing of ${ROOF} on dark ground. A seam in the roof is where the solid drawing stops.` },
}

/** Nvidia's own copy of the report the number comes from, open at its page. */
const REPORT = 'https://s201.q4cdn.com/141608511/files/doc_financials/2026/q4/10K-NVDA.pdf#page=55'

const OSM = 'https://www.openstreetmap.org/copyright'

const DRAWING = 'The rest of the roof in fine lines: its triangles, its skylights and the streets around it.'

/**
 * A seam in the roof of Nvidia's Voyager building divides the picture: on one side the roof is solid, on the other it is
 * drawn. A second line leaves the seam along a row of the roof and ends at the number on our page of the company: what it paid
 * its shareholders, with the year on the page itself.
 */
export default function Nvidia({ photograph = PHOTOGRAPH }: { photograph?: Photograph }) {
  const { plate, net, lines, alt, long, short } = MADE[photograph]
  return (
    <section className={styles.section} aria-labelledby="one-nvidia">
      <h2 id="one-nvidia" className="sr-only">Nvidia’s dividends</h2>
      <SeamLine className={styles.plan}>
        <Themed name={lines} type="svg" width={3060} height={1510} alt={DRAWING} className={`${styles.wide} ${styles.onWide}`} />
        <Themed name={`${lines}-tall`} type="svg" width={1960} height={2340} alt={DRAWING} className={`${styles.tall} ${styles.onTall}`} />
        <div className={styles.solid} data-solid>
          {plate ? (
            <>
              <Themed name={plate} width={1830} height={1510} alt={alt} className={`${styles.photo} ${styles.onWide}`} />
              <Themed name={`${plate}-tall`} width={1480} height={1830} alt={alt} className={`${styles.photoTall} ${styles.onTablet}`} />
              <Themed name={`${plate}-phone`} width={1080} height={1250} alt={alt} className={`${styles.photoPhone} ${styles.onPhone}`} />
              {net ? (
                <>
                  <Themed name="net" type="svg" width={3060} height={1510} className={`${styles.wide} ${styles.onWide}`} />
                  <Themed name="net-tall" type="svg" width={1960} height={2340} className={`${styles.tall} ${styles.onTall}`} />
                </>
              ) : null}
            </>
          ) : (
            <>
              <Themed name="solid" type="svg" width={3060} height={1510} alt={alt} className={`${styles.wide} ${styles.onWide}`} />
              <Themed name="solid-tall" type="svg" width={1960} height={2340} alt={alt} className={`${styles.tall} ${styles.onTall}`} />
            </>
          )}
        </div>
        {([['', 412, 264, styles.onWindow], ['-phone', 346, 264, styles.onPhone]] as const).map(([cut, width, height, on]) => (
          <BrowserWindow
            key={cut}
            className={`${styles.window} ${on}`}
            fit="shrink"
            address="/stocks/NVDA/fundamentals"
            href="/stocks/NVDA/fundamentals#dividends"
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
        short={<>{short} <a href={OSM}>©&nbsp;OpenStreetMap</a>. <a href={REPORT}>Form 10-K, page 55</a>.</>}
      >
        {long} <a href={OSM}>©&nbsp;OpenStreetMap</a>. Dividends: year to January 25, 2026, <a className={styles.unbroken} href={REPORT}>Form 10-K, page 55</a>.
      </Credit>
    </section>
  )
}
