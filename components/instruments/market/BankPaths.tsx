'use client'

import { useState } from 'react'
import ExpectedPath from '@/components/charts/ExpectedPath'
import { ChoiceControl, ChoiceRow } from '@/components/instruments/Choice'
import InstrumentPanel from '@/components/instruments/InstrumentPanel'
import type { CurrencyRates } from '@/lib/instruments/currency'

/** A tab's main chart: a central bank's rate and what was expected of it. The date looked back from stays when the bank changes. */
export default function BankPaths({ banks }: { banks: CurrencyRates['banks'] }) {
  const [key, setKey] = useState(banks[0].key)
  const [edition, setEdition] = useState(banks[0].path.earlier?.at(-10)?.key ?? '')
  const bank = banks.find((item) => item.key === key) ?? banks[0]
  const controls = (place: 'head' | 'foot') => (
    <ChoiceRow place={place}>
      <ChoiceControl listed label="Central bank" options={banks.map((item) => ({ key: item.key, label: item.name }))} value={bank.key} onChange={setKey} analyticsId="instrument_panel_choice" />
    </ChoiceRow>
  )
  return (
    <InstrumentPanel title="Expected and actual" meta="Policy rate" actions={controls('head')}>
      <ExpectedPath key={bank.key} ariaLabel={`${bank.name}: policy rate and what markets expected`} data={bank.path} unit={{ kind: 'percent', decimals: 2 }} stepped edition={edition} onEdition={setEdition} />
      {controls('foot')}
    </InstrumentPanel>
  )
}
