import HeroSearch from '../HeroSearch'
import HomeFooter from '../HomeFooter'
import HomeStudyShell from '../HomeStudyShell'
import opening from '../open/HomeOpen.module.css'
import Apple from './apple/Apple'
import Close from './close/Close'
import styles from './HomeOne.module.css'
import Manhattan from './manhattan/Manhattan'
import Proof from './manhattan/Proof'
import Nvidia from './nvidia/Nvidia'
import PastFirst from './PastFirst'

/** P1 goes from two places to a whole coast of them; P2 goes from one place to the coast, and to the paper behind one of its names. */
const ORDERS = {
  P1: [Apple, Nvidia, Manhattan, Close],
  P2: [Apple, Manhattan, Proof, Close],
}

/**
 * What this page asks of the parts of the site it stands on.
 * The bar: going down it leaves with the first screen, going up it is back, and what the keyboard goes back to comes to
 * rest below it.
 * The field: it writes `--story-progress` on the element around the sections at every frame of a scroll. Nothing reads
 * it, and inherited it would have the style of every element in them worked out again each time. Once the sections cover
 * the field it is not painted.
 * Paper: the bar prints once, the first screen has a sheet of its own, and the footer is not cut.
 */
const SITE = `
@property --story-progress { syntax: '*'; inherits: false; }
html[data-one-past].chrome-scroll-down .site-header:not(:focus-within) { transform: translateY(-100%); }
html { scroll-padding-top: 80px; }
html[data-one-past='covered'] #hc-bg { visibility: hidden; }
@media print {
  .marketing-home .site-header { position: absolute; transform: none; }
  .marketing-home [data-field-story][data-field-story] { padding-top: 0; }
  [data-home-footer] { break-inside: avoid; }
}
`

/** The homepage as one page: the first screen as it is, then companies seen from above, charted, and read in their own reports. */
export default function HomeOne({ order }: { order: keyof typeof ORDERS }) {
  return (
    <HomeStudyShell
      footer={<HomeFooter />}
      hero={
        <div className={`${opening.first} ${styles.first}`}>
          <div className={opening.opening}>
            <div className={opening.room} data-field-obstacle aria-hidden="true" />
            <h1><span>Look up a company</span> <span>before you invest.</span></h1>
            <p className={opening.lede}>What it earns, what it owes and what it pays its shareholders, each number with its source and date.</p>
            <div className={opening.search}><HeroSearch placeholder="Search a company" /></div>
            <p className={opening.reach}>About 650 listed companies, free to read without an account.</p>
          </div>
        </div>
      }
    >
      <style>{SITE}</style>
      <PastFirst />
      {/* The field answers every click in the window that is not on a control, even under a section that covers it.
          `contenteditable` is one of the marks it leaves alone, and `false` is what these are anyway. */}
      <div className={styles.sections} contentEditable={false}>
        {ORDERS[order].map((Section, at) => <Section key={at} />)}
      </div>
    </HomeStudyShell>
  )
}
