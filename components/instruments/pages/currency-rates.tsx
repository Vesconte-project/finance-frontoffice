import { BeingBuiltTab, whole } from '@/components/instruments/BeingBuiltPage'
import SourceLines from '@/components/instruments/SourceLines'
import { AfterInflationBlock, DebtChapter, PolicyRatesBlock, YieldsBlock } from '@/components/instruments/tabs/currency'
import { FUNDAMENTALS_MEASURES as MEASURES } from '@/components/stocks/fundamentals/measures'
import { BEING_BUILT } from '@/lib/instruments/being-built'
import { besideOf, type CurrencyTab } from '@/lib/instruments/currencies'
import { companiesOf } from '@/lib/instruments/dependence-source'
import { moneyWords } from '@/lib/instruments/money-words'
import { ratesOfTwo } from '@/lib/instruments/two-places-source'

async function drawn({ id, name, code, money, page }: CurrencyTab) {
  const answer = ratesOfTwo(code, besideOf(code, money)), companies = companiesOf(id)
  // The rates decide when the tab is drawn. What companies owe is last on it: with them when it came first, else after.
  const owed = Promise.race([companies, answer.then(() => null)]), came = await answer
  const at = { name, page, came }
  return (
    <BeingBuiltTab
      tab={BEING_BUILT.currency.rates} name={name}
      real={{
        lead: { blocks: { 'Policy rates': (waiting) => <PolicyRatesBlock {...at} waiting={waiting} /> } },
        pays: { measure: MEASURES.revenue, blocks: { 'Yields in both currencies': (waiting) => <YieldsBlock {...at} first={answer} waiting={waiting} /> } },
        'after-inflation': { measure: MEASURES.revenue, blocks: { 'Policy rate after inflation': (waiting) => <AfterInflationBlock {...at} first={answer} waiting={waiting} /> } },
      }}
      foot={<><DebtChapter answer={companies} here={await owed} money={code ? moneyWords(code) : undefined} /><SourceLines answers={[answer]}>The gaps are our calculation.</SourceLines></>}
    />
  )
}

export default async function CurrencyRates(tab: CurrencyTab) { return whole(drawn(tab)) }
