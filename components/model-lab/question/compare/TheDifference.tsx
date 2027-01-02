import MissingValue from '@/components/ui/MissingValue'
import type { Loaded } from '@/lib/model-lab/context'
import type { Side } from '@/lib/model-lab/question/compare'
import type { Compared, RowIs } from '@/lib/model-lab/question/types'
import { COMPARE, comparedLuck, comparedRange, comparedText, NO_DIFFERENCE_WORDS, noDifferenceText, UNAVAILABLE_WORDS } from '@/lib/model-lab/question/words'
import ComparingAgain from './ComparingAgain'

type Props = Readonly<{ apart: Promise<Loaded<Compared>>; names: readonly [string, string]; sides: readonly [Side, Side]; rowIs: RowIs }>

/** How far apart the two answers are, as the server counted it: the site makes no sum. */
export default async function TheDifference({ apart: coming, names, sides, rowIs }: Props) {
  const apart = await coming
  const said = apart.ok ? comparedText(apart.data, names, rowIs) : null
  const statement = apart.ok ? apart.data.statement : null
  const line = !apart.ok ? noDifferenceText(apart.error) : apart.data.state === 'counting' ? COMPARE.counting : apart.data.why ? NO_DIFFERENCE_WORDS[apart.data.why] : COMPARE.failed
  return (
    <>
      {said ? <><p className="text-body text-content-primary">{said.says}</p>{said.on ? <p className="text-body-sm text-content-secondary">{said.on}</p> : null}</> : <p className="text-body-sm text-content-secondary">{line}</p>}
      {apart.ok && apart.data.state === 'counting' ? <ComparingAgain a={sides[0]} b={sides[1]} /> : null}
      {said && statement ? (
        <dl>
          {([[COMPARE.luck, comparedLuck(statement)], [COMPARE.range, comparedRange(statement, names)]] as const).map(([name, says]) => (
            <div key={name} className="grid gap-x-6 gap-y-1 border-t border-[var(--line-soft)] py-3 text-body-sm sm:grid-cols-[10rem_1fr]">
              <dt className="text-content-muted">{name}</dt>
              <dd className="min-w-0 text-content-primary">{says ?? <MissingValue variant="label" reason={UNAVAILABLE_WORDS.too_few_for_luck} />}</dd>
            </div>
          ))}
        </dl>
      ) : null}
    </>
  )
}
