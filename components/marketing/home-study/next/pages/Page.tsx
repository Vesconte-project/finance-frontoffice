import type { ReactNode } from 'react'
import HeroSearch from '../../HeroSearch'
import HomeFooter from '../../HomeFooter'
import HomeStudyShell from '../../HomeStudyShell'
import styles from '../../one/HomeOne.module.css'
import PastFirst from '../../one/PastFirst'
import opening from '../../open/HomeOpen.module.css'
import own from './Page.module.css'

/** What the pages ask of the parts of the site they stand on: word for word that of one/HomeOne.tsx, whose note says why. */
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

/** The first screen as it was approved, over the living network, and the sections that follow it. */
export default function Page({ children }: { children: ReactNode }) {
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
      <div className={`${styles.sections} ${own.page}`} contentEditable={false}>{children}</div>
    </HomeStudyShell>
  )
}
