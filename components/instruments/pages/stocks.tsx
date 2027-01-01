import company from '@/components/instruments/pages/company'
import fund from '@/components/instruments/pages/fund'
import type { InstrumentSource } from '@/lib/instruments/page'

/** What a ticker names: a fund with a page of its own, or else a company. Which of the two comes from what the server remembers of the search list. */
const source: InstrumentSource = {
  kind: 'company',
  async find(ticker) {
    const found = await fund.find(ticker)
    return found ? { ...found, code: fund.code } : company.find(ticker)
  },
}

export default source
