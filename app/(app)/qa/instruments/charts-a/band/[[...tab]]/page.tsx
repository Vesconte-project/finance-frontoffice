import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import styles from '@/app/(app)/qa/instruments/Boards.module.css'
import InstrumentFrame from '@/components/instruments/InstrumentFrame'
import InstrumentPanel from '@/components/instruments/InstrumentPanel'
import { instrumentTabs } from '@/lib/instruments/kinds'
import { COUNTRY_VIEWS, VIEW_IDENTITY } from '@/lib/qa/instruments/charts-a'
import { stateGalleryEnabled } from '@/lib/qa/state-gallery'
import { viewValue } from '@/lib/view-params'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Charts: page-wide choices',
  robots: { index: false, follow: false },
}

/** The page-wide choices in a real band, with what the page reads of them. */
export default async function ViewControlsBoard({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  if (!stateGalleryEnabled()) notFound()
  const asked = await searchParams
  const [, beside, known] = COUNTRY_VIEWS
  return (
    <>
      <InstrumentFrame identity={VIEW_IDENTITY} basePath="/qa/instruments/charts-a/band" choices={Object.fromEntries(instrumentTabs(VIEW_IDENTITY.kind, VIEW_IDENTITY.without).map(({ key }) => [key, COUNTRY_VIEWS]))}>
        <InstrumentPanel title="What the page reads">
          <p data-read="">{[asked.currency ?? 'JPY', viewValue(beside, asked.beside), viewValue(known, asked.known)].join(', ')}</p>
        </InstrumentPanel>
      </InstrumentFrame>
      <p className={styles.example}>Example data</p>
    </>
  )
}
