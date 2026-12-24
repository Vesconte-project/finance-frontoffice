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

/** The site's bar is not this page's own: going down it leaves with the first screen, going up it is back; on paper it prints once. */
const BAR = `
html[data-one-past].chrome-scroll-down .site-header:not(:focus-within) { transform: translateY(-100%); }
@media print { .marketing-home .site-header { position: static; transform: none; } }
`

/** The homepage as one page: the first screen as it is, then companies seen from above, charted, and read in their own reports. */
export default function HomeOne({ order }: { order: keyof typeof ORDERS }) {
  return (
    <HomeStudyShell
      footer={<HomeFooter />}
      hero={
        <div className={opening.first}>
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
      <style>{BAR}</style>
      <PastFirst />
      {/* The field answers every click in the window that is not on a control, even under a section that covers it.
          `contenteditable` is one of the marks it leaves alone, and `false` is what these are anyway. */}
      <div className={styles.sections} contentEditable={false}>
        {ORDERS[order].map((Section, at) => <Section key={at} />)}
      </div>
    </HomeStudyShell>
  )
}
