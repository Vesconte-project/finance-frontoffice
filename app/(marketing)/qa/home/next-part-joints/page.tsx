import type { Metadata } from 'next'
import HeroSearch from '@/components/marketing/home-study/HeroSearch'
import HomeFooter from '@/components/marketing/home-study/HomeFooter'
import HomeStudyShell from '@/components/marketing/home-study/HomeStudyShell'
import { placeFrom } from '@/components/marketing/home-study/next/atlas/week'
import Sheet from '@/components/marketing/home-study/next/atlas/Sheet'
import City from '@/components/marketing/home-study/next/cities'
import { DAY } from '@/components/marketing/home-study/next/cities/hour'
import Into from '@/components/marketing/home-study/next/joints/Into'
import Signed from '@/components/marketing/home-study/next/joints/Signed'
import { CHECKED } from '@/components/marketing/home-study/next/pages/figures'
import Apple from '@/components/marketing/home-study/one/apple/Apple'
import Close from '@/components/marketing/home-study/one/close/Close'
import PastFirst from '@/components/marketing/home-study/one/PastFirst'
import page from '@/components/marketing/home-study/one/HomeOne.module.css'
import opening from '@/components/marketing/home-study/open/HomeOpen.module.css'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = {
  title: 'Home study: next, the joints',
  robots: { index: false, follow: false },
}

/** As in one/HomeOne.tsx: the bar leaves with the first screen, and a covered field is not painted. */
const SITE = `
@property --story-progress { syntax: '*'; inherits: false; }
html[data-one-past].chrome-scroll-down .site-header:not(:focus-within) { transform: translateY(-100%); }
html { scroll-padding-top: 80px; }
html[data-one-past='covered'] #hc-bg { visibility: hidden; }
`

/** `?at=2027-03-09T10:00Z` shows another day, `?place=bagdad-mine` or `?city=tokyo` another first section than Apple's. */
export default async function Page({ searchParams }: { searchParams: Promise<{ at?: string; place?: string; city?: string }> }) {
  const { at, place, city } = await searchParams
  const sheet = placeFrom(place)
  const town = DAY.find((id) => id === city)
  const moment = at && !Number.isNaN(Date.parse(at)) ? new Date(at) : new Date()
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
        {sheet
          ? <Into><Sheet place={sheet} /></Into>
          : town
            ? <Into><City city={town} at={moment} /></Into>
            : <Into stays={{ symbol: 'AAPL', company: 'Apple' }}><Apple /></Into>}
        <Close />
        <Signed day={CHECKED} />
      </div>
    </HomeStudyShell>
  )
}
