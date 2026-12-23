'use client'

import { CURRENCIES } from './money-data'
import { useMoney } from './MoneyChoice'
import WordChoice from './WordChoice'

const OPTIONS = CURRENCIES.map(({ code, plural }) => ({ value: code, label: plural }))

/** The page's currency, as a word of whichever sentence it stands in. */
export default function CurrencyWord({ after }: { after?: string }) {
  const { currency, choose } = useMoney()
  return <WordChoice name="Currency" value={currency} options={OPTIONS} onChange={(next) => choose({ currency: next })} tone="own" after={after} />
}
