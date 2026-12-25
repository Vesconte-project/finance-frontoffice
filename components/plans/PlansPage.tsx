import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import HouseSky from '@/components/account/house/HouseSky'
import { SiteHeader, sharedHeaderSpacerClass } from '@/components/marketing/site-chrome'
import Compare from './Compare'
import CompareTable from './CompareTable'
import PlanPanel from './PlanPanel'
import { PlansReader, ReaderNote } from './PlansReader'
import styles from './PlansPage.module.css'
import { PAGE_TITLE, PLAN_BOXES, READ_FAQ, type ReaderPlan } from './words'

/**
 * The plans: a large title on the account page's living network, three solid panels, one table.
 * Without `plan` the page learns in the browser who reads it (useReaderPlan); a sample gives one.
 */
export default function PlansPage({ plan }: Readonly<{ plan?: ReaderPlan }>) {
  return (
    <PlansReader plan={plan} className={styles.stage}>
      <div className={styles.sky}><HouseSky /></div>
      <SiteHeader activeHref="/pricing" />
      {/* The header's own words are on the sky too: the network's lines pass behind them, its nodes do not. */}
      <div className={sharedHeaderSpacerClass} aria-hidden="true" data-on-sky="" />
      <div className={styles.page}>
        <header className={styles.opening}>
          <h1 className={styles.title} data-on-sky="">{PAGE_TITLE}</h1>
          <ReaderNote className={styles.note} />
        </header>
        <div className={styles.boxes} data-panels="">
          {PLAN_BOXES.map((box) => <PlanPanel key={box.id} box={box} />)}
        </div>
        <Compare><CompareTable /></Compare>
        <Link href="/faq" className={styles.faq}>
          <span>{READ_FAQ}</span>
          <ArrowRight size={16} strokeWidth={1.75} aria-hidden="true" />
        </Link>
      </div>
    </PlansReader>
  )
}
