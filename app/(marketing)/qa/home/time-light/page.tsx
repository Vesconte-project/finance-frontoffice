import type { Metadata } from 'next'
import HeroSearch from '@/components/marketing/home-study/HeroSearch'
import HomeFooter from '@/components/marketing/home-study/HomeFooter'
import HomeStudyShell from '@/components/marketing/home-study/HomeStudyShell'
import LitApple from '@/components/marketing/home-study/time/light/LitApple'
import opening from '@/components/marketing/home-study/open/HomeOpen.module.css'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = {
  title: 'Home study: the light of now',
  robots: { index: false, follow: false },
}

/** `?at=2026-12-24T09:00-08:00` shows another moment than now. */
export default async function Page({ searchParams }: { searchParams: Promise<{ at?: string }> }) {
  const { at } = await searchParams
  const moment = at ? Date.parse(at.replace(' ', '+')) : NaN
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
      {/* With one section only and motion off, the field never follows the page, and the first screen would lie over it. */}
      <style>{'@media (prefers-reduced-motion: reduce) { .marketing-home [data-field-story]:not([data-field-story-live]) { padding-top: 100svh; } }'}</style>
      <LitApple at={Number.isNaN(moment) ? undefined : moment} />
    </HomeStudyShell>
  )
}
