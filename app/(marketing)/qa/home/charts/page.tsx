import type { Metadata } from 'next'
import HomeCharts from '@/components/marketing/home-study/charts/HomeCharts'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = {
  title: 'Home study: charts',
  robots: { index: false, follow: false },
}

export default function Page() {
  return <HomeCharts />
}
