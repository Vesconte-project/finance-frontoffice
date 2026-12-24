import type { Metadata } from 'next'
import HeroSearch from '@/components/marketing/home-study/HeroSearch'
import HomeFooter from '@/components/marketing/home-study/HomeFooter'
import HomeStudyShell from '@/components/marketing/home-study/HomeStudyShell'
import Nvidia from '@/components/marketing/home-study/one/nvidia/Nvidia'
import opening from '@/components/marketing/home-study/open/HomeOpen.module.css'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = {
  title: 'Home study: one, nvidia',
  robots: { index: false, follow: false },
}

/** `?photograph=laser`, `county` or `drawn` shows one version whatever the constant in Nvidia.tsx says. */
export default async function Page({ searchParams }: { searchParams: Promise<{ photograph?: string }> }) {
  const { photograph } = await searchParams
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
      <Nvidia photograph={photograph === 'laser' || photograph === 'county' || photograph === 'drawn' ? photograph : undefined} />
    </HomeStudyShell>
  )
}
