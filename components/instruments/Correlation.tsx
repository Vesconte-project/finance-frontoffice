'use client'

import { lazy, Suspense, useState, type SyntheticEvent, type CSSProperties, type ReactNode } from 'react'
import Link from 'next/link'
import ChartTable, { openedBefore } from '@/components/charts/ChartTable'
import fold from '@/components/charts/ChartTable.module.css'
import { ChoiceControl, ChoiceRow } from '@/components/instruments/Choice'
import { BeingBuiltBadge } from '@/components/ui/BeingBuilt'
import LoadingPulse from '@/components/ui/LoadingPulse'
import { gapName } from '@/lib/instruments/format'
import { absentWords, directionWords, endLabels, halfWords, joinedStretches, linkValue, listWords, luckOf, luckShare, moveWords, rangePlace, rangeWords, stepsApart, yearsOf, type Factor, type Fifth, type Fifths, type Links, type OwnMoves, type RangedLink, type Stretch } from '@/lib/instruments/links'
import styles from './Correlation.module.css'

/** Fetched when a reader first opens it. */
const CorrelationThrough = lazy(() => import('@/components/instruments/CorrelationThrough'))
const SHORT: Readonly<Record<string, string>> = { '1Y': '1y', '3Y': '3y', '10Y': '10y' }
const SCALE = [[-1, 'Always opposite'], [-0.5, null], [0, 'No link'], [0.5, null], [1, 'Always together']] as const
const UNMEASURED = 'Not measured'
const css = (values: Readonly<Record<`--${string}`, string | number>>) => values as CSSProperties
/** Where a link is on the line, from always opposite to always together. */
const at = (value: number) => `${(value + 1) * 50}%`
/** One text on a wide block and a shorter one on a narrow block. */
const Either = ({ wide, narrow }: { wide: ReactNode; narrow: ReactNode }) => <><span className={styles.wide}>{wide}</span><span className={styles.narrow}>{narrow}</span></>

/** How far some moves go over and under 0, in percent. */
const reach = (sides: readonly (Fifths | null)[]) => {
  const all = sides.flatMap((one) => (one ? [one.worst, one.best] : [])).flatMap(({ average, low, high }) => [average, low, high])
  return { up: Math.max(0, ...all), down: Math.max(0, ...all.map((value) => -value)) }
}
type Reach = ReturnType<typeof reach>
/** The CSS px of one percent: the main asset, which moves the most, fits in the first height, and each other in the second. */
const pxPerPercent = (own: Reach, others: Reach) => Math.min(13, 130 / Math.max(1, own.up + own.down), 110 / Math.max(1, others.up + others.down))

/**
 * What a fund, an index or a coin moved with, in the period the reader chooses: what each did in the worst and the best weeks of the main
 * asset, the link with its range over 1, 3 and 10 years and over each earlier ten years, and how often luck does as much.
 * Hollow and dashed: the range is on both sides of 0. Bars have one scale, whatever the period.
 *
 * Under it, closed: the link of one row through time or its weeks (`CorrelationThrough`), and every number.
 *
 * Usage: `<Correlation {...links} page={page} />` in an `InstrumentPanel` whose title or note says what the weekly moves count.
 */
export default function Correlation({ own, windows, moves, factors, address, page, limit }: Links & { /** The address the reader is at. */ page: string; /** What the reader's limit counts. */ limit?: 'company' | 'instrument' }) {
  const [span, setSpan] = useState((windows[1] ?? windows[0]).key)
  const period = windows.find(({ key }) => key === span)!, main = moves[span]
  const size = (one: Factor) => Math.abs(one.windows[span]?.link.value ?? -1)
  // One that the period does not cover keeps its place, at the end.
  const rows = [...factors].sort((a, b) => Number(Boolean(b.windows[span])) - Number(Boolean(a.windows[span])) || size(b) - size(a))
  const ownReach = reach(Object.values(moves).map((one) => one.moves)), otherReach = reach(factors.flatMap((one) => Object.values(one.windows).map((window) => window.moves)))
  const said = listWords(rows.flatMap((one) => one.windows[span]?.link ?? []))
  return (
    <div className={styles.root} data-correlation="" style={css({ '--unit': `${pxPerPercent(ownReach, otherReach)}px` })}>
      <ChoiceRow><ChoiceControl options={windows} value={span} onChange={setSpan} label="Period" analyticsId="fund_link_window" /></ChoiceRow>
      <div className={styles.body}>
        <div className={styles.main}>
          <div className={styles.name}><strong>{own}</strong>{main ? <small>{main.weeks.toLocaleString('en-US')} weeks</small> : null}</div>
          <Bars own={own} main={main} moves={main?.moves ?? null} reach={ownReach} />
          <div className={styles.scale} aria-hidden="true">
            <div className={styles.linkKeys}><LinkKeys /></div>
            <div className={styles.axis}>{SCALE.map(([value, words]) => <span key={value} data-end={value === -1 ? 'low' : value === 1 ? 'high' : undefined} data-half={words ? undefined : ''} style={css({ '--at': at(value) })}>{words ? <b>{words}</b> : null}<span>{value === 0 ? 0 : linkValue(value).replace(/\.?0+$/, '')}</span></span>)}</div>
          </div>
          <div className={styles.head} aria-hidden="true">{period.label}</div>
          <div className={styles.head} aria-hidden="true">By luck alone</div>
        </div>
        <ul className={styles.rows}>{rows.map((one) => <Row key={one.key} factor={one} own={own} main={main} windows={windows} span={span} reach={otherReach} />)}</ul>
      </div>
      <div className={styles.key}>
        <p><svg className={styles.barKey} width="26" height="18" aria-hidden="true"><rect width="14" height="18" rx="2" /><path d="M21 1V17M18 1h6M18 17h6" /></svg>Average move, and the middle half of those weeks</p>
        <div className={styles.linkKeys}><LinkKeys /></div>
        {said ? <p className={styles.words}><span><Either wide="By luck alone" narrow="Luck" />: {said.luck}</span> <span>{said.ranges}</span></p> : null}
      </div>
      <Through {...{ own, windows, factors: rows, address, span, page, limit }} />
      <ChartTable caption={`Correlation of ${own}`} label="Exact figures" head={HEAD(own)} rows={() => figures({ own, windows, moves, factors: rows, address })} />
    </div>
  )
}

/** Closed until it is asked for, and then kept with what was chosen in it. Closing it leaves the focus on its name. */
function Through(props: Parameters<typeof CorrelationThrough>[0]) {
  const [asked, setAsked] = useState(false)
  const turned = ({ currentTarget: root }: SyntheticEvent<HTMLDetailsElement>) => {
    if (root.open) setAsked(true)
    else if (root.contains(document.activeElement) || document.activeElement === document.body) root.querySelector('summary')?.focus({ preventScroll: true })
  }
  return (
    <details ref={openedBefore(setAsked)} className={fold.root} onToggle={turned}>
      <summary className={fold.summary} data-analytics-id="fund_link_through">Through time</summary>
      {asked ? <Suspense fallback={<div className={styles.coming}><LoadingPulse label="Loading the link through time" /></div>}><CorrelationThrough {...props} /></Suspense> : null}
    </details>
  )
}

function LinkKeys() {
  return (
    <>
      <p><span className={styles.swatch}><Mark chosen link={{ low: -0.94, value: 0, high: 0.94 }} acrossZero={false} /></span>Link and its range</p>
      <p><span className={styles.swatch}><Mark chosen link={{ low: -0.94, value: 0.2, high: 0.94 }} acrossZero /></span>Range on both sides of 0</p>
      <p><span className={styles.swatch} data-past=""><i className={styles.join} style={css({ '--from': at(-0.84), '--to': at(0.84) })} />{[-0.84, 0, 0.84].map((value) => <i key={value} className={styles.past} style={css({ '--at': at(value) })} />)}</span><Either wide="Each earlier 10 years" narrow="Past: each earlier 10 years" /></p>
    </>
  )
}

/** A link and where it lies. Hollow where that is on both sides of 0. */
function Mark({ link: { low, value, high }, acrossZero, chosen }: { link: { low: number | null; value: number; high: number | null }; acrossZero: boolean | null; chosen: boolean }) {
  const look = { 'data-open': acrossZero || undefined, 'data-chosen': chosen || undefined }
  return <>{low === null || high === null ? null : <i className={styles.range} {...look} style={css({ '--from': at(low), '--to': at(high) })} />}<i className={styles.dot} {...look} style={css({ '--at': at(value) })} /></>
}

function Row({ factor, own, main, windows, span, reach: far }: { factor: Factor; own: string; main: OwnMoves | undefined; windows: Links['windows']; span: string; reach: Reach }) {
  const { name, code, href, standIn } = factor, chosen = factor.windows[span], way = chosen && directionWords(chosen), range = chosen && rangeWords(chosen.link)
  return (
    <li className={styles.row}>
      <div className={styles.name} data-stood-in={standIn ? '' : undefined}><Link prefetch={false} href={href}>{name}</Link><small>{code}{standIn ? `; ${standIn.name} before ${standIn.before}` : ''}</small></div>
      {chosen ? <Bars own={own} main={main} moves={chosen.moves} reach={far} /> : <div className={styles.unbuilt}>{UNMEASURED}</div>}
      <Lanes factor={factor} windows={windows} span={span} />
      <div className={styles.value}>{chosen ? <><strong>{linkValue(chosen.link.value)}</strong>{way ? <span>{way}</span> : null}</> : <span>{UNMEASURED}</span>}</div>
      <div className={styles.luck}>{chosen ? <Either wide={<><span className="sr-only">By luck alone: </span>{luckShare(chosen.link)}</>} narrow={range ? `${range}, luck ${luckShare(chosen.link).toLowerCase()}` : 'Range and luck not measured'} /> : null}</div>
    </li>
  )
}

const SIDES = [['worst', 'worst'], ['best', 'best']] as const
/** The average move in the worst and in the best weeks of the main asset, each beside the middle half of those weeks. */
function Bars({ own, main, moves, reach: { up, down } }: { own: string; main: OwnMoves | undefined; moves: Fifths | null; reach: Reach }) {
  if (!moves) return <div className={styles.unbuilt}>{main?.unmeasured ? UNMEASURED : <BeingBuiltBadge />}</div>
  const itself = main?.moves === moves, weeks = (side: Fifth, word: string) => `${side.weeks.toLocaleString('en-US')} ${word} weeks`
  return (
    <div className={styles.bars} data-own={itself || undefined} role="img" aria-label={SIDES.map(([key, word]) => `${own}’s ${weeks(moves[key], word)}: ${moveWords(moves[key].average)} on average, middle half ${halfWords(moves[key])}`).join('. ')} style={css({ '--up': up, '--down': down })}>
      {SIDES.map(([key, word]) => {
        const side = moves[key], { average, low, high } = side
        return (
          <div key={key} className={styles.side}>
            {itself ? <span className={styles.caption}><span className={styles.wide}>{own}’s</span> <span>{weeks(side, word)}</span></span> : null}
            <span className={styles.field}>
              <i className={styles.bar} data-under={average < 0 || undefined} style={css({ '--size': Math.abs(average) })} />
              <i className={styles.half} style={css({ '--low': low, '--high': high })} />
            </span>
            <span className={styles.move}>{moveWords(average)}</span>
          </div>
        )
      })}
    </div>
  )
}

const said = (one: RangedLink) => [linkValue(one.link.value), directionWords(one)?.toLowerCase(), rangeWords(one.link) ? `range ${rangeWords(one.link)}` : null].filter(Boolean).join(', ')
/** The link in each period, and in each earlier ten years, on one line from always opposite to always together. */
function Lanes({ factor, windows, span }: { factor: Factor; windows: Links['windows']; span: string }) {
  const { earlier } = factor, absent = absentWords(factor)
  const read = [...windows.map(({ key, label }) => `${label}: ${factor.windows[key] ? said(factor.windows[key]) : absent}`), `Earlier 10 years: ${earlier.length ? earlier.map((one) => `${one.firstYear} to ${one.lastYear} ${said(one)}`).join('; ') : absent}`]
  return (
    <div className={styles.lanes} role="img" aria-label={read.join('. ')}>
      <div className={styles.grid}>{SCALE.map(([value]) => <i key={value} data-zero={value === 0 || undefined} style={css({ '--at': at(value) })} />)}</div>
      {windows.map(({ key, label }) => {
        const one = factor.windows[key], chosen = key === span, place = one && chosen ? rangePlace(one.link) : null, { low, high } = one?.link ?? { low: null, high: null }
        return (
          <div key={key} className={styles.lane} data-chosen={chosen || undefined}>
            <span className={styles.lead}><Either wide={label} narrow={SHORT[key] ?? label} /></span>
            <span className={styles.line}>
              {one ? <Mark {...one} chosen={chosen} /> : <span className={styles.absent}>{absent}</span>}
              {place && low !== null && high !== null ? (
                <>
                  {place === 'after' ? null : <span className={styles.end} data-side="low" style={css({ '--at': at(low) })}>{place === 'before' ? `${linkValue(low)} to ${linkValue(high)}` : linkValue(low)}</span>}
                  {place === 'before' ? null : <span className={styles.end} data-side="high" style={css({ '--at': at(high) })}>{place === 'after' ? `${linkValue(low)} to ${linkValue(high)}` : linkValue(high)}</span>}
                </>
              ) : null}
            </span>
          </div>
        )
      })}
      <Earlier earlier={earlier} absent={absent} />
    </div>
  )
}

/** Of the line, which is 2 long: a dot and the space round it, on a wide block and on a narrow one. */
const APART = { wide: 0.062, narrow: 0.125 } as const
const Dated = ({ stretch }: { stretch: Stretch }) => <><b>{linkValue(stretch.link.value)}</b> <span className={styles.wide}>in </span>{yearsOf(stretch)}</>
function Earlier({ earlier, absent }: { earlier: readonly Stretch[]; absent: string }) {
  const values = earlier.map(({ link }) => link.value), wide = stepsApart(values, APART.wide), narrow = stepsApart(values, APART.narrow), ends = endLabels(earlier), tall = (steps: readonly number[]) => Math.max(0, ...steps.map(Math.abs))
  return (
    <div className={styles.lane} data-earlier="" style={css({ '--steps': tall(wide), '--steps-narrow': tall(narrow) })}>
      <span className={styles.lead}><Either wide={'Earlier 10\u00a0years'} narrow="Past" /></span>
      <span className={styles.line}>
        {earlier.length ? null : <span className={styles.absent}>{absent}</span>}
        {joinedStretches(earlier).map(({ key, from, to }) => <i key={key} className={styles.join} style={css({ '--from': at(from), '--to': at(to) })} />)}
        {earlier.map((one, index) => <i key={one.firstYear} className={styles.past} data-open={one.acrossZero || undefined} style={css({ '--at': at(one.link.value), '--step': wide[index], '--step-narrow': narrow[index] })} />)}
        {ends.map(({ stretch, end, under }) => (under ? null : <span key={end} className={styles.end} data-side={end} data-dated="" style={css({ '--at': at(stretch.link.value) })}><Dated stretch={stretch} /></span>))}
      </span>
      {ends.length ? <span className={styles.under} data-wide={ends.some(({ under }) => under) || undefined}>{ends.map(({ stretch, end, under }) => <span key={end} data-side={end} data-under={under || undefined}><Dated stretch={stretch} /></span>)}</span> : null}
    </div>
  )
}

const HEAD = (own: string) => ['', 'Period', 'Rank correlation (Spearman)', 'Range', 'Luck, of 100 lists', 'Lists of 100 whose ranges hold', 'Compared', 'Weeks', 'Separate ones', `${own}’s worst fifth`, 'Middle half, worst', `${own}’s best fifth`, 'Middle half, best', 'Weeks in each fifth', 'Dates', 'Measured with']
/** Every number of the block: the main asset by period, then each other by period and by earlier ten years. */
function figures({ own, windows, moves, factors }: Links) {
  const linked = ({ link }: RangedLink) => [linkValue(link.value), rangeWords(link) ?? UNMEASURED, link.luck === null ? UNMEASURED : luckOf(link.luck), link.right ?? UNMEASURED, link.compared ?? UNMEASURED, link.rows, link.cases ?? UNMEASURED]
  const moved = (key: string, one: Fifths | null) => (one ? [moveWords(one.worst.average), halfWords(one.worst), moveWords(one.best.average), halfWords(one.best), `${one.worst.weeks} and ${one.best.weeks}`] : Array<string>(5).fill(moves[key]?.unmeasured ? UNMEASURED : 'Being built'))
  const none = (count: number) => Array<null>(count).fill(null), dates = (one: { from: string | null; to: string | null } | undefined) => (one?.from && one.to ? gapName({ from: one.from, to: one.to }) : null)
  return [
    ...windows.flatMap(({ key, label }) => { const one = moves[key]; return one ? [{ key: `own-${key}`, cells: [own, label, ...none(5), one.weeks, null, ...moved(key, one.moves), dates(one), null] }] : [] }),
    ...factors.flatMap((factor) => [
      ...windows.map(({ key, label }) => { const one = factor.windows[key]; return { key: `${factor.key}-${key}`, cells: [factor.name, label, ...(one ? [...linked(one), ...moved(key, one.moves), null] : [absentWords(factor), ...none(12)]), factor.code] } }),
      ...factor.earlier.map((one) => ({ key: `${factor.key}-${one.firstYear}`, cells: [factor.name, yearsOf(one), ...linked(one), ...none(5), dates(one), one.standIn && factor.standIn ? `${factor.standIn.name} before ${factor.standIn.before}, ${factor.standIn.basis}` : factor.code] })),
    ]),
  ]
}
