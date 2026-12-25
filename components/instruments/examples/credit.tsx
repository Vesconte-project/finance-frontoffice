import { Suspense } from 'react'
import CreditCompanies from '@/components/instruments/bonds/CreditCompanies'
import CreditOverview from '@/components/instruments/bonds/CreditOverview'
import CreditRefinancing from '@/components/instruments/bonds/CreditRefinancing'
import type { InstrumentContents } from '@/lib/instruments/page'
import { exampleSource } from '@/components/instruments/examples/source'
import { COMPANIES_TAB, CREDIT_CHOICES, GRADE_VIEW, IDENTITY, OVERVIEW, REFINANCING } from '@/lib/instruments/examples/credit'

/** Corporate bonds, on invented figures. */
const pages: InstrumentContents = {
  'united-states': {
    identity: IDENTITY, choices: CREDIT_CHOICES,
    tabs: {
      overview: () => <Suspense><CreditOverview data={OVERVIEW} gradeView={GRADE_VIEW} /></Suspense>,
      refinancing: () => <Suspense><CreditRefinancing data={REFINANCING} gradeView={GRADE_VIEW} /></Suspense>,
      companies: () => <Suspense><CreditCompanies data={COMPANIES_TAB} gradeView={GRADE_VIEW} /></Suspense>,
    },
  },
}

export default exampleSource('credit', pages)
