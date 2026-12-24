import { APPLE_YEARS } from '../../apple-accounts'
import Credit from '../Credit'
import styles from './Apple.module.css'
import Pen from './Pen'
import Themed from './Themed'

/** The photograph on the plate. `naip` is in the public domain and needs nobody's leave; `county` is finer and waits for the county's word. */
const PHOTOGRAPH: Photograph = 'county'

type Photograph = keyof typeof TAKEN
const TAKEN = {
  county: { when: 'winter 2021–22', whose: 'County of Santa Clara' },
  naip: { when: 'May 29, 2024', whose: 'USDA NAIP' },
}
const OSM = 'https://www.openstreetmap.org/copyright'

/** Apple's own copy of the report the figures come from. The page numbered 32 is the 35th of the file. */
const REPORT = 'https://s2.q4cdn.com/470004039/files/doc_earnings/2026/q4/filing/10K-Q4-2026-as-filed.pdf#page=35'

/**
 * Apple Park, cut level through the centre of the ring: the photograph above the line, the survey below it.
 * Along the drawn half of the building Apple's sales are written the way ports are written on a sea chart, at right
 * angles to the shore and never upside down, in the order of the years. The last year is the level line itself.
 *
 * Everything is placed in the plan's own units, counted from the middle of the page. The files were cut to the same
 * numbers, with the drawing left out under each figure, so a change here needs the files made again. `foot` is where
 * the page cuts them: they go on for a little under it.
 */
type Plan = { left: number; width: number; height: number; foot: number; level: number; radius: number; first: number; step: number; from: number; tick: number; gap: number }

const DESK: Plan = { left: -960, width: 1920, height: 856, foot: 832, level: 372, radius: 330, first: 176, step: 9.75, from: 2009, tick: 9, gap: 15 }
const PHONE: Plan = { left: -320, width: 640, height: 502, foot: 502, level: 188, radius: 150, first: 134, step: 88 / 9, from: 2016, tick: 6, gap: 10 }

const BEFORE = APPLE_YEARS.slice(0, -1)
const LAST = APPLE_YEARS.at(-1)!
const GREAT = `$${(LAST.sales / 1000).toFixed(2)}B`
const WHAT = 'Apple’s sales, year to September 26, 2026'
/** Where it breaks when it takes two lines. */
const AT = WHAT.indexOf(' September')

/** Three figures, as the company's page writes its chart: $42.9B, $416B. */
const billions = (millions: number) => `$${millions < 100_000 ? (millions / 1000).toFixed(1) : Math.round(millions / 1000)}B`

/** `--at`: the place of a year in the order of the motion, from 0 to 1. */
function Shore({ level, radius, first, step, from, tick, gap }: Plan) {
  const years = BEFORE.filter(({ fiscalYear }) => fiscalYear >= from)
  return years.map(({ fiscalYear, sales }, at) => {
    const angle = first - at * step
    const side = angle > 90 ? -1 : 1
    return (
      <g key={fiscalYear} className={styles.port} style={{ '--at': (at / (years.length - 1)).toFixed(3) } as React.CSSProperties} transform={`translate(0 ${level}) rotate(${(side < 0 ? angle - 180 : angle).toFixed(2)})`}>
        <line x1={side * (radius + 2)} x2={side * (radius + tick)} />
        <text x={side * (radius + gap)} dy=".35em" textAnchor={side < 0 ? 'end' : 'start'}>
          <tspan className={styles.year}>{fiscalYear}</tspan> {billions(sales)}
        </text>
      </g>
    )
  })
}

function Half({ plan, photograph, cut, lines, narrow, className, children }: { plan: Plan; photograph: Photograph; cut: string; lines: string; narrow?: string; className: string; children?: React.ReactNode }) {
  const { left, width, height, foot, level } = plan
  const name = `one-apple-${photograph}`
  const south = { width, height: height - level }
  return (
    <div className={`${styles.plan} ${className}`} data-plan>
      <Themed file={`${name}-${cut}`} narrow={narrow && `${name}-${narrow}`} width={width} height={level} className={styles.photograph} alt="The northern half of Apple Park from straight above: half of a perfect ring, with its garden inside and streets beyond the trees." />
      <Themed file={lines} narrow={narrow && `one-apple-lines-${narrow}`} type="svg" {...south} className={styles.drawing} alt="The southern half of the same ring, drawn in fine lines: walls, paths, streets and roofs." />
      {/* The same half as a photograph. It is fetched only when the section is going to move, and is gone when it has. */}
      <div className={styles.south} aria-hidden="true">
        <div><Themed file={`${name}-${cut}-south`} narrow={narrow && `${name}-${narrow}-south`} {...south} className={styles.photograph} /></div>
      </div>
      <svg className={styles.figures} viewBox={`${left} 0 ${width} ${foot}`} role="group" aria-label="Apple’s sales by fiscal year">
        <Shore {...plan} />
      </svg>
      {/* On a low screen the plan shrinks and this one stays with the column's edge. */}
      {children ? <svg className={`${styles.figures} ${styles.edge}`} viewBox={`${left} 0 ${width} ${foot}`}>{children}</svg> : null}
    </div>
  )
}

const PAGES = [['', 612, 167.05], ['-middle', 372, 181.25], ['-phone', 233, 181.25]] as const

/**
 * A company's place is seen, then drawn. One line runs from the place to its number and on to the row it was filed in.
 * On a wide screen the number and that row are seen together, so the one caption stands under the plate and the page
 * is cut by the end of the section; on a narrow one the caption comes last.
 */
export default function Apple({ photograph = PHOTOGRAPH }: { photograph?: Photograph }) {
  const { when, whose } = TAKEN[photograph]
  const credit = (
    <>
      Apple Park, Cupertino, {when}. Photograph: {whose}. Lines: <a href={OSM}>©&nbsp;OpenStreetMap contributors</a>.
      {' '}Sales: annual reports, <span className={styles.wide}>2009</span><span className={styles.close}>2016</span> to 2026. Report: <a href={REPORT}>Form&nbsp;10-K, page&nbsp;32</a>, filed November 3, 2026.
    </>
  )
  return (
    <Pen className={styles.section} aria-labelledby="one-apple">
      <h2 id="one-apple" className="sr-only">Apple’s sales, from the place to the report</h2>
      <div className={styles.run}>
        <Half plan={DESK} photograph={photograph} cut="desk" lines="one-apple-lines" className={styles.desk}>
          <g className={styles.last}>
            <text x="345" y={DESK.level + 66}><tspan className={styles.year}>{LAST.fiscalYear}</tspan></text>
            <text className={styles.great} x="393" y={DESK.level + 66} textLength="271">{GREAT}</text>
            <text className={`${styles.what} ${styles.inOne}`} x="396" y={DESK.level + 94} textLength="268">{WHAT}</text>
            <text className={`${styles.what} ${styles.inTwo}`} y={DESK.level + 94} textAnchor="end">
              <tspan x="664">{WHAT.slice(0, AT)}</tspan><tspan x="664" dy="23">{WHAT.slice(AT)}</tspan>
            </text>
          </g>
        </Half>
        <Half plan={PHONE} photograph={photograph} cut="tablet" narrow="phone" lines="one-apple-lines-tablet" className={styles.phone} />
        <p className={`${styles.last} ${styles.under}`}>
          <span className={styles.year}>{LAST.fiscalYear}</span>
          <strong>{GREAT}</strong>
          {WHAT}
        </p>
        <Credit className={styles.above}>{credit}</Credit>
        <a className={styles.paper} href={REPORT}>
          {PAGES.map(([cut, width, height]) => (
            // eslint-disable-next-line @next/next/no-img-element -- a vector file, shown as it is
            <img key={cut} src={`/home-study/one-apple-page${cut}.svg`} width={width} height={height} loading="lazy" alt="The top of page 32 of Apple’s annual report, as filed. Total net sales: 478,834 million dollars for the year ended September 26, 2026." />
          ))}
        </a>
        <div className={styles.line} aria-hidden="true" data-line>
          <span className={styles.level}><i /></span>
          <i className={styles.down} data-stroke="down" />
          <i className={styles.back} data-stroke="back" />
          <i className={styles.mark} data-stroke="mark" />
        </div>
      </div>
      <Credit
        className={styles.below}
        short={<>Apple Park, {when}. Photograph: {whose}. Lines: <a href={OSM}>©&nbsp;OpenStreetMap</a>. Sales: <a href={REPORT}>Forms 10-K, 2016 to 2026</a>.</>}
      >
        {credit}
      </Credit>
    </Pen>
  )
}
