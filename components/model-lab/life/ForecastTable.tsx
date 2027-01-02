import type { ReactNode } from 'react'
import MissingValue from '@/components/ui/MissingValue'
import type { Forecast, LineUnit, Place } from '@/lib/model-lab/life/read'
import { againstOf, correctedText, expectedWords, fullDay, HIDDEN_WORDS, LIFE, moment, nameOf, ORIGIN_WORDS, placesFor, placeTime, unitOf, valueText, whyNot } from '@/lib/model-lab/life/words'
import { count } from '@/lib/model-lab/question/numbers'
import { Result } from './Marks'
import styles from './life.module.css'

const signedOf = (place: Place) => place.level !== null
const NumberCell = ({ name, children }: { name: string; children: ReactNode }) => <td className={styles.number}><span className={styles.cardName} aria-hidden="true">{name}</span>{children}</td>

/** What came, or until when it waits. The first value is the one that counts, and a later one stands beside it. */
function Came({ place, forecast, places }: { place: Place; forecast: Forecast; places?: number }) {
  const write = (value: number) => valueText(value, forecast, signedOf(place), places)
  if (forecast.hidden) return <span className={styles.small}>{HIDDEN_WORDS[forecast.hidden]}</span>
  if (place.state === 'waiting') {
    if (!place.expected) return <MissingValue variant="label" reason="Day not known" />
    const { line, stamp } = expectedWords(place.expected)
    return <time dateTime={stamp} className={styles.small}>{line}</time>
  }
  if (place.state === 'stopped') return <><MissingValue variant="label" reason={LIFE.itStopped} />{place.came === null ? null : <small className={styles.small}>Last value {write(place.came)}</small>}</>
  if (place.came === null) return <MissingValue variant="label" reason="Nothing came" />
  return (
    <>
      <span>{write(place.came)}</span>
      {place.known ? <small className={styles.small}><time dateTime={place.known}>{fullDay(place.known)}</time></small> : null}
      {place.corrected && place.corrected.came !== null ? <small className={`${styles.small} ${styles.why}`}>{correctedText(write(place.corrected.came))}</small> : null}
    </>
  )
}

function Against({ place, forecast }: { place: Place; forecast: Forecast }) {
  if (place.state === 'waiting') return <Result mark="waiting" />
  const against = againstOf(place, forecast)
  if (against) return <Result mark={against} />
  return <MissingValue variant="label" reason={forecast.hidden ? (forecast.hidden === 'source_withdrawn' ? LIFE.withdrawn : LIFE.hidden) : LIFE.notCounted} />
}

/** One forecast that speaks of many things: how many, and each of them one step away. */
function Many({ forecast }: { forecast: Forecast }) {
  const more = forecast.how_many - forecast.places.length
  return (
    <details className={styles.things}>
      <summary>{count(forecast.how_many)} things</summary>
      <ul>
        {forecast.places.map((place) => <li key={place.place}><span>{place.thing_name ?? place.thing}</span><span>{place.said === null ? LIFE.withdrawn : valueText(place.said, forecast, signedOf(place))}</span></li>)}
        {more > 0 ? <li>{count(more)} more in the JSON</li> : null}
      </ul>
    </details>
  )
}

function ofMany(forecast: Forecast): ReactNode {
  const against = forecast.places.map((place) => againstOf(place, forecast))
  const counted = against.filter((one) => one !== null).length
  if (counted === 0) return forecast.places.every((place) => place.state === 'waiting') ? <Result mark="waiting" /> : <MissingValue variant="label" reason={LIFE.notCounted} />
  return <span>{count(against.filter((one) => one === 'nearer').length)} of {count(counted)} nearer</span>
}

/** The simplest guess of the forecast that waits, where the model says it: the forecast has its own only with what comes. */
export type Guess = Readonly<{ statement: string; usual: number | null }>

/** Forecasts with their days. `short`: of one model, so its name stands in no row. On a phone each row is a card. */
export default function ForecastTable({ forecasts: given, names, caption, short = false, guess, unit: unitOfModel }: Readonly<{ forecasts: readonly Forecast[]; /** The short name of each question, until a forecast says its own. */ names?: Readonly<Record<string, string>>; caption: string; short?: boolean; guess?: Guess; unit?: LineUnit }>) {
  const forecasts = unitOfModel === undefined ? given : given.map((one) => (one.unit_code === undefined ? { ...one, unit_code: unitOfModel } : one))
  const own = new Map<string, number | undefined>()
  // Every value of one model is written with the same places.
  for (const forecast of forecasts) {
    const unit = unitOf(forecast)
    if (unit === undefined || own.has(forecast.recipe)) continue
    own.set(forecast.recipe, placesFor(forecasts.filter((one) => one.recipe === forecast.recipe).flatMap((one) => one.places.flatMap((place) => [place.said, place.came, place.usual])), unit))
  }
  return (
    <table className={styles.table} data-forecasts="">
      <caption className="sr-only">{caption}</caption>
      <thead>
        <tr><th scope="col">{short ? 'About' : LIFE.about}</th><th scope="col">{LIFE.madeOn}</th><th scope="col" className={styles.number}>{LIFE.forecast}</th><th scope="col" className={styles.number}>{LIFE.came}</th><th scope="col" className={styles.number}>{LIFE.guess}</th><th scope="col" className={styles.after}>{LIFE.against}</th></tr>
      </thead>
      <tbody>
        {forecasts.map((forecast) => {
          const [place] = forecast.places, many = forecast.how_many > 1, places = own.get(forecast.recipe)
          const time = place ? `For ${placeTime(place)}` : ''
          const why = many || !place ? null : whyNot(place, forecast)
          const usual = place?.usual ?? (guess?.statement === forecast.statement ? guess.usual : null)
          const waitsDay = many && place?.state === 'waiting' ? <Came place={place} forecast={forecast} /> : null
          return (
            <tr key={forecast.statement} data-forecast={forecast.statement}>
              <th scope="row">{short ? <>{time}{why ? <span className={styles.small}>{why}</span> : null}</> : <>{nameOf(forecast, names ?? {}, forecast.question_id)}<span className={styles.small}>{[time, forecast.origin === 'ours' ? `Version ${forecast.version}` : ORIGIN_WORDS[forecast.origin]].filter(Boolean).join('. ')}</span></>}</th>
              <td><span className={styles.cardName} aria-hidden="true">{LIFE.madeOn}</span><time dateTime={forecast.sealed_at}>{short ? fullDay(forecast.sealed_at) : moment(forecast.sealed_at)}</time></td>
              <NumberCell name={LIFE.forecast}>{many ? <Many forecast={forecast} /> : !place || place.said === null ? <MissingValue variant="label" reason={LIFE.withdrawn} /> : <span>{valueText(place.said, forecast, signedOf(place), places)}</span>}</NumberCell>
              <NumberCell name={LIFE.came}>{many ? waitsDay ?? <small className={styles.small}>{count(forecast.places.filter((one) => one.came !== null).length)} known</small> : place ? <Came place={place} forecast={forecast} places={places} /> : null}</NumberCell>
              <NumberCell name={LIFE.guess}>{many ? <small className={styles.small}>One for each</small> : place && usual !== null ? <span>{valueText(usual, forecast, signedOf(place), places)}</span> : <small className={styles.small}>{place?.state === 'waiting' ? 'With what comes' : 'None'}</small>}</NumberCell>
              <td className={styles.after}><span className={styles.cardName} aria-hidden="true">{LIFE.against}</span>{many ? ofMany(forecast) : place ? <Against place={place} forecast={forecast} /> : null}</td>
            </tr>
          )
        })}
      </tbody>
    </table>
  )
}
