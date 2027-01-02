import InstrumentPage from '@/components/instruments/InstrumentPage'
import SourceLines from '@/components/instruments/SourceLines'
import { ForecastsTab } from '@/components/instruments/tabs/macro'
import { inHand } from '@/lib/instruments/events-source'
import { instrumentForecasts } from '@/lib/instruments/forecasts-source'
import type { MacroTab } from '@/lib/instruments/indicator'

export default async function MacroExpected({ id, name, here, on }: MacroTab) {
  const forecasts = instrumentForecasts(id, on)
  return <InstrumentPage lead={<ForecastsTab name={name} page={here} forecasts={forecasts} here={await inHand(forecasts)} />} foot={<SourceLines answers={[forecasts]} />} />
}
