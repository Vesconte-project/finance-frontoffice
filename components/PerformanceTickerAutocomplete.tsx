'use client'

import TickerSearchCombobox from '@/components/search/TickerSearchCombobox'
import { companyHref } from '@/lib/instruments/href'

type PerformanceTickerAutocompleteProps = {
  initialTicker: string
}

export default function PerformanceTickerAutocomplete({
  initialTicker,
}: PerformanceTickerAutocompleteProps) {
  return (
    <TickerSearchCombobox
      initialValue={initialTicker}
      label="Ticker"
      placeholder="Search tracked tickers (AAPL, MSFT, SPY...)"
      routeForTicker={(symbol) => `${companyHref(symbol)}#signals`}
      submitLabel="Load"
      variant="panel"
    />
  )
}
