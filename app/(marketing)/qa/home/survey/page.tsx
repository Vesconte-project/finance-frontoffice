import type { Metadata } from 'next'
import HomeSurvey from '@/components/marketing/home-study/survey/HomeSurvey'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = {
  title: 'Home study: survey',
  robots: { index: false, follow: false },
}

export default function Page() {
  return <HomeSurvey />
}
