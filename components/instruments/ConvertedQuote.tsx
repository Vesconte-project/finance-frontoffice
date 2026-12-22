'use client'

import BandQuote from '@/components/instruments/BandQuote'
import { useDisplayCurrencyParam } from '@/hooks/useDisplayCurrency'
import type { InstrumentIdentity } from '@/lib/instruments/view'

/** The band's quote in the reader's currency, for an identity that carries it. Usage: through `InstrumentBand`. */
export default function ConvertedQuote({ identity }: { identity: InstrumentIdentity }) {
  const own = useDisplayCurrencyParam()
  const chosen = own && identity.converted ? identity.converted[own] : undefined
  return <BandQuote identity={chosen ? { ...identity, ...chosen } : identity} />
}
