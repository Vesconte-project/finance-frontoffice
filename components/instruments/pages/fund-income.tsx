import { Income } from '@/components/instruments/tabs/fund'
import type { FundTab } from '@/lib/instruments/fund'
import { fundAbout, fundIncome, moneyAsked } from '@/lib/instruments/fund-source'
import type { TabView } from '@/lib/instruments/page'

export default async function FundIncome({ code, page, traded, line, view }: FundTab & { view: TabView }) {
  return <Income code={code} page={page} about={fundAbout(code, line)} income={moneyAsked(view.currency, traded).then((asked) => fundIncome(code, asked))} />
}
