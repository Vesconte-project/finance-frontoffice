'use client'

import { useState } from 'react'
import ExpectedPath from '@/components/charts/ExpectedPath'
import RangeColumns from '@/components/charts/RangeColumns'
import { ChoiceControl } from '@/components/instruments/Choice'
import InstrumentPanel from '@/components/instruments/InstrumentPanel'
import PanelPair from '@/components/instruments/PanelPair'
import styles from '@/components/instruments/economy/Forecasts.module.css'
import ResearchChapter from '@/components/stocks/research/ResearchChapter'
import type { RangeColumn } from '@/lib/instruments/charts-time'
import {
  assumedTitle, assumedWords, choicesOf, CORRECTED, FOLLOWED, followedBefore, followedWords, groupsOf, LONGER, mainOf, measureOf, newestOf, NO_MIDDLE, olderEditions, olderTargets, openOn, openPath, OUTER, passedWords, pathsOf, saidTo, stillAhead, TARGET, whoseAre,
  unknownIn, type Forecast, type InstrumentForecasts, type Said, type Target,
} from '@/lib/instruments/forecasts'
import { formatInstrumentDate } from '@/lib/instruments/format'

/**
 * What was expected of a figure, from one shape for every page and every forecaster (`lib/instruments/forecasts.ts`): what
 * the newest edition says, how the figure of one target moved from edition to edition, and past editions over what followed.
 */

const words = (forecast: Forecast) => ({ middle: forecast.middle, inner: forecast.inner, outer: OUTER, met: FOLLOWED, none: NO_MIDDLE })
const columnOf = (key: string, label: string, { middle, inner, outer, corrected }: Said): RangeColumn => ({ key, label, middle, inner, outer, ...(corrected ? { note: CORRECTED } : {}) })

/** Every target the newest edition has, after the figure that followed the one before, and the longer run apart. */
function Newest({ forecast, ahead = false }: { forecast: Forecast; /** Only the targets whose value is still to come, though the time they are of may have ended. */ ahead?: boolean }) {
  const { edition, targets: all, longer } = newestOf(forecast), targets = ahead ? stillAhead(forecast) : all, before = targets.length ? followedBefore(forecast, targets[0].target.period) : null
  return (
    <RangeColumns
      ariaLabel={`${measureOf(forecast)}: edition of ${formatInstrumentDate(edition)}`}
      unit={forecast.unit}
      drawnUnit={forecast.drawnUnit}
      head={TARGET[forecast.every]}
      words={words(forecast)}
      columns={[
        ...(before ? [{ key: before.period, label: formatInstrumentDate(before.period), middle: null, inner: null, outer: null, met: before.followed!.value }] : []),
        ...targets.map(({ target, said }) => columnOf(target.period, formatInstrumentDate(target.period), said)),
        ...(longer ? [{ ...columnOf('longer', LONGER, longer), apart: true as const }] : []),
      ]}
    />
  )
}

/** One target through all the editions that had it, against what followed. */
function Editions({ forecast, target, on }: { forecast: Forecast; target: Target; on: string | null }) {
  return (
    <>
      <RangeColumns
        key={target.period}
        ariaLabel={`${measureOf(forecast)}: ${saidTo(forecast).toLowerCase()} for ${formatInstrumentDate(target.period)}, by edition`}
        unit={forecast.unit}
        drawnUnit={forecast.drawnUnit}
        head="Edition"
        words={words(forecast)}
        columns={target.said.map((said) => columnOf(said.edition, formatInstrumentDate(said.edition), said))}
        across={target.followed?.value}
      />
      <p className={styles.said}>{[followedWords(target, forecast, on), assumedTitle(forecast), olderTargets(forecast)].filter(Boolean).join(' ')}</p>
    </>
  )
}

/** The target a history shows: the reader's, or the one it opens on. */
function useTarget(forecast: Forecast) {
  const [period, setPeriod] = useState<string | null>(null), target = forecast.targets.find((one) => one.period === period) ?? openOn(forecast)
  const choice = <ChoiceControl label={TARGET[forecast.every]} listed options={[...forecast.targets].reverse().map((one) => ({ key: one.period, label: formatInstrumentDate(one.period) }))} value={target.period} onChange={setPeriod} />
  return { target, choice }
}
/** One of the forecasts a block has. */
function useForecast(forecasts: readonly Forecast[], label: string) {
  const [key, setKey] = useState(forecasts[0].key), forecast = forecasts.find((one) => one.key === key) ?? forecasts[0]
  return { forecast, choice: <ChoiceControl label={label} listed options={choicesOf(forecasts)} value={forecast.key} onChange={setKey} /> }
}

const whose = (forecast: Forecast) => { const by = whoseAre(forecast); return [by && `${by}.`, forecast.credit].filter(Boolean).join(' ') }
/** What a figure that is no plain forecast is, under the newest edition. */
const notes = (forecast: Forecast) => assumedWords(forecast) ?? forecast.asked
const Nothing = ({ on }: { on: string | null }) => <p className={styles.none}>None of these forecasts was known on {formatInstrumentDate(on ?? '')}.</p>

/* ---------- The tab of an indicator ---------- */

/** All its forecasts, a chapter for each forecaster. */
export function Forecasts({ came: { forecasts, on } }: { came: InstrumentForecasts }) {
  if (!forecasts.length) return <InstrumentPanel title="Forecasts"><Nothing on={on} /></InstrumentPanel>
  return groupsOf(forecasts).map((group, index) => <By key={group.key} id={`forecasts-${index + 1}`} group={group} on={on} />)
}
function By({ id, group, on }: { id: string; group: ReturnType<typeof groupsOf>[number]; on: string | null }) {
  const { forecast, choice } = useForecast(group.forecasts, 'Measure')
  return (
    <ResearchChapter id={id} label={group.title ?? 'Forecasts'} lead={<div className={styles.under}><p className={styles.whose}>{group.credit}</p>{choice}</div>}>
      <Both key={forecast.key} forecast={forecast} on={on} />
    </ResearchChapter>
  )
}
function Both({ forecast, on }: { forecast: Forecast; on: string | null }) {
  const { target, choice } = useTarget(forecast)
  return (
    <PanelPair inside>
      <InstrumentPanel title={`${saidTo(forecast)} in ${formatInstrumentDate(newestOf(forecast).edition)}`} meta={measureOf(forecast)} note={notes(forecast)}><Newest forecast={forecast} /></InstrumentPanel>
      <InstrumentPanel title={`${saidTo(forecast)} over time`} meta={measureOf(forecast)} actions={choice}><Editions forecast={forecast} target={target} on={on} /></InstrumentPanel>
    </PanelPair>
  )
}

/* ---------- The rate path of a central bank ---------- */

export function PathNow({ came }: { came: InstrumentForecasts }) {
  return came.forecasts.length ? <Now forecasts={mainOf(came)} /> : <InstrumentPanel title="Expected rate path"><Nothing on={came.on} /></InstrumentPanel>
}
function Now({ forecasts }: { forecasts: readonly Forecast[] }) {
  const { forecast, choice } = useForecast(forecasts, 'Forecast'), note = [notes(forecast), passedWords(forecast)].filter(Boolean).join(' ')
  return (
    <InstrumentPanel title={`${saidTo(forecast)} rate path`} meta={`${measureOf(forecast)}, edition of ${formatInstrumentDate(newestOf(forecast).edition)}`} actions={choice}>
      <p className={styles.whose}>{whose(forecast)}</p>
      <Newest key={forecast.key} forecast={forecast} ahead />
      {note ? <p className={styles.said}>{note}</p> : null}
    </InstrumentPanel>
  )
}

export function PathHistory({ came }: { came: InstrumentForecasts }) {
  const forecasts = mainOf(came)
  return forecasts.length ? <History forecasts={forecasts} on={came.on} /> : <InstrumentPanel title="Expected rate history"><Nothing on={came.on} /></InstrumentPanel>
}
function History({ forecasts, on }: { forecasts: readonly Forecast[]; on: string | null }) {
  const { forecast, choice } = useForecast(forecasts, 'Forecast'), { target, choice: targets } = useTarget(forecast)
  return (
    <InstrumentPanel title={`${saidTo(forecast)} rate history`} meta={measureOf(forecast)} actions={<>{choice}{targets}</>}>
      <Editions forecast={forecast} target={target} on={on} />
    </InstrumentPanel>
  )
}

export function PathsPast({ came }: { came: InstrumentForecasts }) {
  const forecasts = mainOf(came)
  return forecasts.length ? <Past forecasts={forecasts} /> : <InstrumentPanel title="Past paths"><Nothing on={came.on} /></InstrumentPanel>
}
function Past({ forecasts: all }: { forecasts: readonly Forecast[] }) {
  // An edition with one target has no path.
  const some = all.filter((forecast) => pathsOf(forecast).some(({ points }) => points.length > 1)), forecasts = some.length ? some : all
  const { forecast, choice } = useForecast(forecasts, 'Forecast'), paths = pathsOf(forecast), newest = paths[paths.length - 1]
  const line = (label: string) => ({ edition, points }: (typeof paths)[number]) => ({ key: edition, label, asOf: edition, points, after: followedBefore(forecast, points[0].date)?.period ?? null })
  const followed = forecast.targets.flatMap(({ period, followed: came }) => (came ? [{ date: period, value: came.value }] : []))
  const why = followed.length ? null : [...forecast.targets].reverse().find(({ missing }) => missing !== 'not_ended')
  const under = [why ? followedWords(why, forecast, null) : null, assumedTitle(forecast), olderEditions(forecast)].filter(Boolean).join(' ')
  return (
    <InstrumentPanel title="Past paths" meta={measureOf(forecast)} actions={choice}>
      <ExpectedPath
        key={forecast.key}
        ariaLabel={`Past paths: ${measureOf(forecast)}`}
        unit={forecast.unit}
        drawnUnit={forecast.drawnUnit}
        stepped={forecast.every === 'day'}
        data={{ actual: { label: FOLLOWED, points: followed, unknown: unknownIn(forecast) }, expected: newest ? [line('Newest edition')(newest)] : [], earlier: paths.slice(0, -1).map(line('Edition')) }}
        editionLabel="Edition"
        ahead={saidTo(forecast)}
        defaultEdition={openPath(forecast)}
      />
      {under ? <p className={styles.said}>{under}</p> : null}
    </InstrumentPanel>
  )
}
