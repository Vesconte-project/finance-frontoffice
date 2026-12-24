import type { Metadata } from 'next'
import HeroSearch from '@/components/marketing/home-study/HeroSearch'
import HomeFooter from '@/components/marketing/home-study/HomeFooter'
import HomeStudyShell from '@/components/marketing/home-study/HomeStudyShell'
import City from '@/components/marketing/home-study/next/cities'
import { DAY, citiesFrom, cityOfTheHour, momentOf } from '@/components/marketing/home-study/next/cities/hour'
import opening from '@/components/marketing/home-study/open/HomeOpen.module.css'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = {
  title: 'Home study: next, the city of the hour',
  robots: { index: false, follow: false },
}

/** `?at=2027-03-09T10:00Z` sets the moment, `?city=tokyo` the city; `?all` shows the four one after another, as on the page of the day. */
export default async function Page({ searchParams }: { searchParams: Promise<{ at?: string; city?: string; all?: string }> }) {
  const query = await searchParams
  const at = momentOf(query.at)
  const city = DAY.find((id) => id === query.city) ?? cityOfTheHour(at)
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
      {query.all === undefined ? <City city={city} at={at} /> : citiesFrom(at).map((id) => <City key={id} city={id} at={at} others={false} />)}
    </HomeStudyShell>
  )
}
