'use client'

import { use, type ReactNode } from 'react'
import Answered from '@/components/instruments/Answered'
import { BreakEven, Implied, Maturities, PriceChange, ShadeChoice, YieldCurve, YieldField } from '@/components/instruments/bonds/CurveBlocks'
import type { Answer } from '@/lib/instruments/answer'
import type { CurveKind } from '@/lib/instruments/bonds'
import { fieldOpens, snapshotsOf, type CurveHistory, type CurveNow } from '@/lib/instruments/rates'
import { stateCopy } from '@/lib/state-copy'
import styles from './Yields.module.css'
import type { At, Now, Waiting } from '@/components/instruments/blocks/yield-tabs'

/** The curve is drawn all the same, so the state is a line under it and takes no place of its own. */
const PAST_FAILED = stateCopy('instrument.past.failed')

type History = { history: Promise<Answer<CurveHistory | null>> }

export function CurveBlock({ now, history, real, ...at }: Omit<Now, 'first'> & History & { real: Promise<Answer<CurveHistory | null>> }) {
  return <Answered answer={now} ticker={at.name} {...at} name="Yield curve" limit="instrument" minHeight="38rem">{(data) => <Curve data={data} history={history} real={real} name={at.name} />}</Answered>
}

/** The curve waits for its past dates too: a slider that came later would move the page. Without them it has the last close alone. */
function Curve({ data, history, real, name }: { data: CurveNow; real: Promise<Answer<CurveHistory | null>>; name: string } & History) {
  const months = { nominal: use(history), real: use(real) }
  const kinds = data.kinds.map(({ key, label, terms, now, past }): CurveKind => { const came = months[key]; return { key, label, terms, past, history: came.state === 'ready' && came.data ? snapshotsOf(came.data, now) : [{ date: now.date, values: now.values }] } })
  return <YieldCurve kinds={kinds} of={name} note={data.kinds.some(({ key }) => months[key].state !== 'ready') ? `${PAST_FAILED.title}. ${PAST_FAILED.description}` : undefined} />
}

export function FieldActions({ history, ...at }: At & History) {
  return <Answered answer={history} ticker={at.name} {...at} first={history} limit="instrument" around={() => null}>{(came) => (came ? <ShadeChoice measures={came.field.measures} /> : null)}</Answered>
}

export function FieldBlock({ history, waiting, ...at }: At & History & Waiting) {
  return (
    <Answered answer={history} ticker={at.name} {...at} name="Yield history" limit="instrument" minHeight="24rem">
      {(came) => {
        if (!came) return waiting
        const { terms, months, values, field } = came, curves = field.dates.map((date) => { const place = months.indexOf(date.slice(0, 7)); return { date, values: Object.fromEntries(terms.map(({ key }) => [key, values[key][place]])) } })
        return <YieldField field={{ ...field, curves, opens: fieldOpens(field.dates) }} terms={terms} />
      }}
    </Answered>
  )
}

export function BreakEvenBlock({ now, waiting, ...at }: Now & Waiting) {
  return <Answered answer={now} ticker={at.name} {...at} name="Break-even yield rise" limit="instrument" minHeight="20rem">{({ cushion }) => (cushion ? <BreakEven cushion={cushion} /> : waiting)}</Answered>
}

export function PriceBlock({ now, waiting, ...at }: Now & Waiting) {
  return <Answered answer={now} ticker={at.name} {...at} name="Bond price change" limit="instrument" minHeight="20rem">{({ fall }) => (fall ? <PriceChange fall={fall} /> : waiting)}</Answered>
}

export function ImpliedBlock({ now, waiting, ...at }: Now & Waiting) {
  const said = { ...at, ticker: at.name, name: 'Implied 1-year rates', limit: 'instrument', minHeight: 'var(--implied-room)', around: (inside: ReactNode) => <div className={styles.impliedRoom}>{inside}</div> } as const
  return <Answered answer={now} {...said}>{({ implied }) => <Answered answer={implied} {...said}>{(came) => (came ? <Implied {...came} /> : waiting)}</Answered>}</Answered>
}

export function MaturitiesBlock({ now, ...at }: Now) {
  return <Answered answer={now} ticker={at.name} {...at} name="All maturities" limit="instrument" minHeight="24rem">{({ rows, late, kinds }) => <Maturities rows={rows} late={late} of={at.name} date={kinds[0].now.date} />}</Answered>
}
