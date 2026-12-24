import type { Metadata } from 'next'
import HeroSearch from '@/components/marketing/home-study/HeroSearch'
import HomeFooter from '@/components/marketing/home-study/HomeFooter'
import HomeStudyShell from '@/components/marketing/home-study/HomeStudyShell'
import Places from '@/components/marketing/home-study/next/atlas/Places'
import Sheet from '@/components/marketing/home-study/next/atlas/Sheet'
import { placeFrom, placeOfTheWeek } from '@/components/marketing/home-study/next/atlas/week'
import PastFirst from '@/components/marketing/home-study/one/PastFirst'
import page from '@/components/marketing/home-study/one/HomeOne.module.css'
import opening from '@/components/marketing/home-study/open/HomeOpen.module.css'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = {
  title: 'Home study: next, the atlas',
  robots: { index: false, follow: false },
}

/** As in one/HomeOne.tsx: the bar leaves with the first screen, and a covered field is not painted. */
const SITE = `
@property --story-progress { syntax: '*'; inherits: false; }
html[data-one-past].chrome-scroll-down .site-header:not(:focus-within) { transform: translateY(-100%); }
html { scroll-padding-top: 80px; }
html[data-one-past='covered'] #hc-bg { visibility: hidden; }
`

/** `?at=2027-03-09T10:00Z` shows another day, `?place=bagdad-mine` one place. */
export default async function Page({ searchParams }: { searchParams: Promise<{ at?: string; place?: string }> }) {
  const { at, place } = await searchParams
  const moment = at && !Number.isNaN(Date.parse(at)) ? new Date(at) : new Date()
  const open = placeFrom(place) ?? placeOfTheWeek(moment)
  return (
    <HomeStudyShell
      footer={<HomeFooter />}
      hero={
        <div className={`${opening.first} ${page.first}`}>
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
      <div className={page.sections} contentEditable={false}>
        <Sheet place={open} />
        <Places open={open} at={moment} />
      </div>
    </HomeStudyShell>
  )
}
