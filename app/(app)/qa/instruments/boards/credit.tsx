import { Suspense } from 'react'
import ViewControls from '@/components/charts/ViewControls'
import CreditCompanies from '@/components/instruments/bonds/CreditCompanies'
import CreditOverview from '@/components/instruments/bonds/CreditOverview'
import CreditRefinancing from '@/components/instruments/bonds/CreditRefinancing'
import type { InstrumentBoards } from '@/lib/qa/instruments/board'
import { COMPANIES_TAB, GRADE_VIEW, IDENTITY, OVERVIEW, REFINANCING } from '@/lib/qa/instruments/credit'

/** Corporate bonds, on invented figures. */
const boards: InstrumentBoards = {
  'united-states': {
    identity: IDENTITY,
    control: <ViewControls views={[GRADE_VIEW]} />,
    tabs: {
      overview: () => <Suspense><CreditOverview data={OVERVIEW} gradeView={GRADE_VIEW} /></Suspense>,
      refinancing: () => <Suspense><CreditRefinancing data={REFINANCING} gradeView={GRADE_VIEW} /></Suspense>,
      companies: () => <Suspense><CreditCompanies data={COMPANIES_TAB} gradeView={GRADE_VIEW} /></Suspense>,
    },
  },
}

export default boards
