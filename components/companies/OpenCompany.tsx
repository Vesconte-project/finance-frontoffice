import { useMemo } from 'react'
import MissingValue from '@/components/ui/MissingValue'
import type { Choice, ChosenFigure } from '@/lib/companies/choice'
import { rulesOf } from '@/lib/companies/choice'
import { valueOf, type Company, type Figure, type FigureKey } from '@/lib/companies/contract'
import { FIGURE_WORDS, MISSING_WORD, provenance, whyMissing } from '@/lib/companies/figures'
import { writeFigure, writeShare } from '@/lib/companies/format'
import { neighbours, shareOf, standing, type Order, type Rule } from '@/lib/companies/order'
import { standingWords } from '@/lib/companies/words'
import CloudPlot from './CloudPlot'
import CompanyFacts from './CompanyFacts'
import FigureIcon from './FigureIcon'
import { hue } from './FigureTile'
import { aheadPaint, cardPaint, othersPaint } from './ink'
import { useShared } from './shared'
import styles from './OpenCompany.module.css'

/**
 * A company open under its row. In an order it says why it stands there, figure by figure, in
 * words first; without a position it says why not, and shows every figure it has.
 */
export default function OpenCompany({ company, place, choice, order }: { company: Company; place: number; choice: Choice; order: Order | null }) {
  const index = order ? order.rows.findIndex((row) => row.company === company) : -1
  if (order && index >= 0) return <WhyHere company={company} place={place} choice={choice} order={order} index={index} />
  return (
    <div className={styles.open} data-kind="figures">
      <CompanyFacts company={company}>
        {order ? <WhyNoPosition company={company} counted={choice.counted} /> : null}
      </CompanyFacts>
      <EveryFigure company={company} place={place} />
    </div>
  )
}

function WhyNoPosition({ company, counted }: { company: Company; counted: readonly FigureKey[] }) {
  return (
    <div className={styles.stand}>
      <p>No position</p>
      {counted.filter((key) => valueOf(company, key) === null).map((key) => (
        <p key={key} className={styles.reason}>{whyMissing(key, company.values[key]?.reason ?? 'unavailable')}</p>
      ))}
    </div>
  )
}

function EveryFigure({ company, place }: { company: Company; place: number }) {
  const { catalogue, ink } = useShared()
  const tone = useMemo(() => {
    const paint = cardPaint(ink)
    return () => paint
  }, [ink])
  return (
    <dl className={styles.every}>
      {catalogue.figures.map((figure) => (
        <div key={figure.key}>
          <CloudPlot figure={figure.key} together={catalogue.keys} tone={tone} mark={place} rises scale="none" />
          <dt>{FIGURE_WORDS[figure.key].name}</dt>
          <dd><ValueWithSource company={company} figure={figure} /></dd>
        </div>
      ))}
    </dl>
  )
}

function ValueWithSource({ company, figure }: { company: Company; figure: Figure }) {
  const value = company.values[figure.key]
  if (!value || value.value === null) {
    const reason = value?.reason ?? 'unavailable'
    return (
      <>
        <MissingValue variant="label" reason={MISSING_WORD[reason]} />
        <small>{whyMissing(figure.key, reason)}</small>
      </>
    )
  }
  const { when, who } = provenance(figure.period, value)
  return (
    <>
      {writeFigure(figure.key, value.value)}
      <small>{when}{when && who ? <br /> : null}{who}</small>
    </>
  )
}

function WhyHere({ company, place, choice, order, index }: { company: Company; place: number; choice: Choice; order: Order; index: number }) {
  const { catalogue } = useShared()
  const rules = rulesOf(choice)
  const parts = rules.map((rule) => partOf(rule, rules, standing(catalogue.spreads[rule.key]!, valueOf(company, rule.key)!, rule.direction).number))
  const row = order.rows[index]!
  const sharing = order.rows.filter((other) => other.position === row.position).length
  const stand = (
    <div className={styles.stand}>
      <p>Position {row.position} of {order.rows.length}{sharing > 1 ? <span> · shared by {sharing}</span> : null}</p>
    </div>
  )
  return (
    <div className={styles.open} data-kind="why">
      <CompanyFacts company={company} withMarketCap>{stand}</CompanyFacts>
      <div className={styles.why}>
        {stand}
        <div className={styles.parts}>
          {choice.chosen.map((figure) => {
            const part = parts.find((one) => one.key === figure.key)
            return (
              <div key={figure.key} style={hue(figure)}>
                <p className={styles.whyName}><FigureIcon figure={figure.key} />{FIGURE_WORDS[figure.key].name}</p>
                {part
                  ? <Part company={company} place={place} figure={figure} part={part} alone={rules.length === 1} />
                  : <p className={styles.say}><small>Not counted</small></p>}
              </div>
            )
          })}
        </div>
        {rules.length > 1 ? <Average choice={choice} order={order} index={index} parts={parts} /> : null}
      </div>
    </div>
  )
}

type Part = Rule & { points: number; share: string; product: number }

/** The product is that of the two numbers printed beside it. */
function partOf(rule: Rule, rules: readonly Rule[], number: number): Part {
  const points = Math.round(number * 10) / 10
  const share = writeShare(shareOf(rule, rules))
  return { ...rule, points, share, product: (points * parseFloat(share)) / 100 }
}

function Part({ company, place, figure, part, alone }: { company: Company; place: number; figure: ChosenFigure; part: Part; alone: boolean }) {
  const { catalogue, ink } = useShared()
  const { key, direction } = part
  const value = valueOf(company, key)!
  const { ahead, equal } = standingWords(standing(catalogue.spreads[key]!, value, direction), direction)
  const tone = useMemo(() => {
    const [behind, others] = [aheadPaint(ink, figure.slot), othersPaint(ink)]
    return (index: number) => {
      const other = valueOf(catalogue.companies[index]!, key)
      return other !== null && (direction === 'high' ? other < value : other > value) ? behind : others
    }
  }, [catalogue, direction, figure.slot, ink, key, value])
  const { when, who } = provenance(catalogue.figures.find((one) => one.key === key)!.period, company.values[key]!)
  return (
    <>
      <p className={styles.say}>{ahead}{equal ? <small>{equal}</small> : null}</p>
      <CloudPlot figure={key} tone={tone} mark={place} rises />
      {alone ? null : <p className={styles.term}>{part.points.toFixed(1)} of 100 × {part.share} = <b>{part.product.toFixed(2)}</b></p>}
      <p className={styles.source}>{[when, who].filter(Boolean).join(' · ')}</p>
    </>
  )
}

function Average({ choice, order, index, parts }: { choice: Choice; order: Order; index: number; parts: readonly Part[] }) {
  const { average } = order.rows[index]!
  const { near, decimals } = neighbours(order.rows, index)
  return (
    <div className={styles.average}>
      <p><b>Your average</b><span><b>{average.toFixed(decimals)}</b> of 100</span></p>
      <div className={styles.stack} aria-hidden="true">
        {parts.map(({ key, product }) => (
          <i key={key} style={{ ...hue(choice.chosen.find((figure) => figure.key === key)), width: `${product}%` }} />
        ))}
        <span style={{ left: `${average}%` }} />
      </div>
      <p className={styles.near}>
        {near.map((other) => <span key={other.company.symbol}>Position {other.position}: <b>{other.average.toFixed(decimals)}</b></span>)}
      </p>
    </div>
  )
}
