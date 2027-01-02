import { Returns } from '@/components/instruments/tabs/fund'
import type { FundTab } from '@/lib/instruments/fund'
import { fundAbout } from '@/lib/instruments/fund-source'

/** What a fund did with its risk. Its returns by year come with their figures. */
export default async function FundReturns({ code, page, line }: FundTab) {
  return <Returns code={code} page={page} about={fundAbout(code, line)} />
}
