import { BeingBuiltTab } from '@/components/instruments/BeingBuiltPage'
import SourceLines from '@/components/instruments/SourceLines'
import { RateHistory, RatePath, RatePaths, RateProbabilities } from '@/components/instruments/tabs/central-bank'
import { hasNone } from '@/lib/instruments/answer'
import { BEING_BUILT } from '@/lib/instruments/being-built'
import { inHand } from '@/lib/instruments/events-source'
import { havePath } from '@/lib/instruments/forecasts'
import { instrumentForecasts } from '@/lib/instruments/forecasts-source'
import { rateProbabilities } from '@/lib/instruments/probabilities-source'

export default async function CentralBankPath({ id, name, page, known }: { id: string; name: string; page: string; /** The past day it is read on. */ known: string | null }) {
  const forecasts = instrumentForecasts(id, known), chances = rateProbabilities(id, known), [here, likely] = await Promise.all([inHand(forecasts), inHand(chances)])
  const at = { name, page, forecasts, here }, without = here?.state === 'ready' && !havePath(here.data)
  return (
    <BeingBuiltTab
      tab={BEING_BUILT['central-bank'].path} name={name}
      real={{
        ...(without ? {} : {
          lead: { blocks: { 'Expected rate path': (waiting) => <RatePath {...at} waiting={waiting} /> } },
          before: { blocks: { 'Expected rate history': (waiting) => <RateHistory {...at} waiting={waiting} /> } },
          past: { blocks: { 'Past paths': (waiting) => <RatePaths {...at} waiting={waiting} /> } },
        }),
        ...(hasNone(likely) ? {} : { outcomes: { blocks: { 'Rate probabilities': (waiting) => <RateProbabilities name={name} page={page} first={forecasts} chances={chances} here={likely} waiting={waiting} /> } } }),
      }}
      foot={<SourceLines answers={[...(without ? [] : [forecasts]), chances]} />}
    />
  )
}
