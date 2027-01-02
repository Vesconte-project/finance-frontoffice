import type { Metadata } from 'next'
import TrackEventOnMount from '@/components/analytics/TrackEventOnMount'
import FaqPage from '@/components/marketing/FaqPage'
import { assistantReleased } from '@/lib/assistant/released'
import { faqGroups, faqPageJsonLd } from '@/lib/faq-content'
import { brandedTitle } from '@/lib/page-title'

// The AI question follows the released features, which change with no build of the site.
export const dynamic = 'force-dynamic'

const TITLE = 'FAQ'
const DESCRIPTION = 'Clear answers about Vesconte signals, market data, features, accounts, and plans.'

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: '/faq' },
  openGraph: {
    type: 'website',
    url: '/faq',
    title: brandedTitle(TITLE),
    description: DESCRIPTION,
  },
}

export default async function Faq() {
  const groups = faqGroups(await assistantReleased())
  return (
    <>
      <TrackEventOnMount eventName="view_faq" />
      {/*
        Serialised from the same groups the accordion renders, so the
        answers shown to a reader and the answers published to search engines cannot
        drift apart. Never author this twice.
      */}
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: faqPageJsonLd(groups) }} />
      <FaqPage groups={groups} />
    </>
  )
}
