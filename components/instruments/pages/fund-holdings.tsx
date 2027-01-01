import { Holdings } from '@/components/instruments/tabs/fund'
import { mapAnswer } from '@/lib/instruments/answer'
import type { FundTab } from '@/lib/instruments/fund'
import { fromList, fundMembers, fundOverlap, fundThrough } from '@/lib/instruments/fund-source'

export default async function FundHoldings({ code, page }: FundTab) {
  return (
    <Holdings
      code={code} page={page}
      // Each is null for a fund whose list is not held.
      holdings={fundMembers(code).then((answer) => mapAnswer(answer, (members) => members?.holdings ?? null))}
      through={fromList(code, fundThrough(code))}
      overlap={fromList(code, fundOverlap(code).then((answer) => mapAnswer(answer, (overlap) => ({ overlap }))))}
    />
  )
}
