import { Exposure } from '@/components/instruments/tabs/fund'
import { mapAnswer } from '@/lib/instruments/answer'
import type { FundTab } from '@/lib/instruments/fund'
import { fundAbout, fundMembers, fundMoves, moneyAsked } from '@/lib/instruments/fund-source'
import { hadPart } from '@/lib/instruments/listed-funds'
import type { TabView } from '@/lib/instruments/page'

export default async function FundExposure({ code, page, traded, line, view }: FundTab & { view: TabView }) {
  return (
    <Exposure
      code={code} page={page}
      // What the fund is known not to have is neither asked for nor given a place.
      river={hadPart(code, 'spread') === false ? null : fundMembers(code).then((answer) => mapAnswer(answer, (members) => members?.river ?? null))}
      about={fundAbout(code, line)}
      hasList={hadPart(code, 'list') ? Promise.resolve(true) : fundMembers(code).then((answer) => answer.state !== 'ready' || answer.data !== null)}
      moves={hadPart(code, 'moves') === false ? null : moneyAsked(view.currency, traded).then((asked) => fundMoves(code, asked, traded))}
    />
  )
}
