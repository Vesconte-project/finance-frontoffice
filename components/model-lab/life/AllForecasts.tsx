import Link from 'next/link'
import type { ReactNode } from 'react'
import LabPath from '@/components/model-lab/LabPath'
import { CoinsLine } from '@/components/model-lab/question/ask/Known'
import Problem from '@/components/model-lab/Problem'
import { buttonClass } from '@/components/ui/Button'
import MissingValue from '@/components/ui/MissingValue'
import StatePrompt from '@/components/ui/StatePrompt'
import type { Loaded } from '@/lib/model-lab/context'
import { labHref } from '@/lib/model-lab/ia'
import { jsonHref } from '@/lib/model-lab/life/api'
import type { Forecast, Forecasts, Models } from '@/lib/model-lab/life/read'
import { fullDay, LIFE, nameOf, placeTime, shortDay, whyNot } from '@/lib/model-lab/life/words'
import { count } from '@/lib/model-lab/question/numbers'
import type { Coins } from '@/lib/model-lab/question/types'
import { MonthChart } from './charts'
import DownloadForecasts from './DownloadForecasts'
import ForecastFilters, { type Chosen } from './ForecastFilters'
import { MarkKeys } from './Marks'
import MoreForecasts from './MoreForecasts'
import styles from './life.module.css'

type Total = NonNullable<Forecasts['total']>
const Fact = ({ value, children }: { value: ReactNode; children: ReactNode }) => <div><dt>{children}</dt><dd>{value}</dd></div>

/** How many, how many are known, how many were nearer and how many were taken away. Nothing is added up here: each number is the backend's. */
function Facts({ total, filtered }: { total: Total; filtered: boolean }) {
  const { nearer, nearer_of: of } = total
  return (
    <dl className={styles.facts} data-forecast-facts="">
      <Fact value={count(total.places)}>{total.places === 1 ? 'forecast, locked when it was made' : 'forecasts, each locked when it was made'}</Fact>
      <Fact value={count(total.known)}>known by now. {count(total.waiting)} still {total.waiting === 1 ? 'waits' : 'wait'}{total.hidden ? `, ${count(total.hidden)} closed` : ''}</Fact>
      <Fact value={nearer === undefined || of === undefined ? <MissingValue variant="label" reason={LIFE.notCountedYet} /> : of === 0 ? <MissingValue variant="label" reason={LIFE.none} /> : <>{count(nearer)} <small>of {count(of)}</small></>}>nearer than the simplest guess, of those that count</Fact>
      {/* Nobody knows which model or state those were of, so a narrowed list does not say it. */}
      {filtered ? <Fact value={<MissingValue variant="label" reason="In the whole list" />}>taken away by you</Fact>
        : <Fact value={<>{count(total.taken_away)} <small>taken away</small></>}>by you, with the run that made them{total.taken_away ? `. ${count(total.waiting_when_taken)} before its figure was known` : ''}</Fact>}
    </dl>
  )
}

function NotCounted({ forecasts, names, near, more }: { forecasts: readonly Forecast[]; names: Readonly<Record<string, string>>; near: string; more: boolean }) {
  const rows = forecasts.flatMap((forecast) => {
    const place = forecast.places.find((one) => whyNot(one, forecast) !== null)
    return place ? [{ forecast, place, why: whyNot(place, forecast)! }] : []
  })
  if (!rows.length) return null
  return (
    <section className={styles.panel} aria-labelledby="not-counted" data-not-counted="">
      <div className={styles.row}><h2 id="not-counted" className={styles.h2}>{LIFE.notCounted}, {count(rows.length)}</h2>{more ? <span className={styles.fine}>Of the newest {count(forecasts.length)}</span> : null}</div>
      <ul className={styles.list}>{rows.map(({ forecast, place, why }) => <li key={forecast.statement} className={styles.line}><time dateTime={forecast.sealed_at}>{shortDay(forecast.sealed_at.slice(0, 10), near)}</time><div>{nameOf(forecast, names, forecast.question_id)}, for {placeTime(place, near)}<span className={styles.small}>{why}</span></div></li>)}</ul>
    </section>
  )
}

/** Every forecast that was made before the fact, and what came. */
export default function AllForecasts({ forecasts, models, names, chosen, coins }: { forecasts: Loaded<Forecasts>; /** Null where kept models are not open. */ models: Models | null; names: Readonly<Record<string, string>>; chosen: Chosen; coins: Coins }) {
  const query = { state: chosen.state, model: chosen.model, origin: chosen.origin }
  const filtered = Object.values(query).some((one) => one !== null)
  const search = new URLSearchParams(Object.entries(query).flatMap(([name, value]) => (value ? [[name, value]] : [])))
  const read = forecasts.ok ? forecasts.data : null
  const drawn = models?.items.filter((model) => model.marks.length && (!chosen.model || model.id === chosen.model) && (!chosen.origin || model.origin === chosen.origin)) ?? []
  const near = read?.items[0]?.sealed_at.slice(0, 10) ?? models?.data.to ?? null
  const empty = read !== null && read.items.length === 0
  return (
    <div className={styles.page} data-all-forecasts="">
      <div className={styles.top}><LabPath steps={[{ label: LIFE.page }]} /><CoinsLine coins={coins} /></div>
      <header className={styles.head}>
        <h1 className={styles.title}>{LIFE.page}</h1>
        {read ? <div className={styles.actions}>{empty ? null : <DownloadForecasts query={query} names={names} />}<a href={jsonHref(`/forecasts${search.size ? `?${search}` : ''}`)} className={styles.quiet}>{LIFE.json}</a></div> : null}
      </header>
      {read?.total && !(empty && !filtered) ? <Facts total={read.total} filtered={filtered} /> : null}
      {read?.filters && !(empty && !filtered) ? <ForecastFilters filters={read.filters} models={models?.items ?? []} chosen={chosen} /> : null}
      {!forecasts.ok ? <Problem error={forecasts.error} surface="inline" back={filtered ? { href: labHref.forecasts(), label: 'Every forecast' } : undefined} /> : empty ? (
        filtered ? <StatePrompt id="lab.life.filtered" actions={(copy) => <Link href={labHref.forecasts()} className={buttonClass({ variant: 'secondary', size: 'sm' })}>{copy.primary}</Link>} />
          : <StatePrompt id="lab.life.no-forecasts" actions={(copy) => <Link href={labHref.ask()} className={buttonClass()}>{copy.primary}</Link>} />
      ) : (
        <>
          {/* The marks are of each model as a whole: under "Known" or "Waiting" they would say something else. */}
          {drawn.length && !chosen.state ? (
            <section className={styles.panel} aria-labelledby="by-model">
              <div className={styles.row}><h2 id="by-model" className={styles.h2}>{LIFE.byModel}</h2><MarkKeys marks={drawn.flatMap((model) => model.marks.map((one) => one.mark))} /></div>
              <MonthChart models={drawn} />
              <p className={styles.says}>{LIFE.wrongToo}</p>
            </section>
          ) : null}
          <section className={styles.panel} aria-labelledby="each-one">
            <div className={styles.row}><h2 id="each-one" className={styles.h2}>{LIFE.each}</h2><span className={styles.fine}>{LIFE.eachOrder}</span></div>
            <MoreForecasts key={search.toString()} first={forecasts.data.items} next={forecasts.data.next_cursor} query={query} names={names} caption={LIFE.each} total={forecasts.data.total?.statements ?? null} />
            {drawn.length && !chosen.state ? null : <p className={styles.says}>{LIFE.wrongTooAlone}</p>}
          </section>
          <NotCounted forecasts={forecasts.data.items} names={names} near={near ?? ''} more={forecasts.data.next_cursor !== null} />
        </>
      )}
      <p className={styles.close}><span>{LIFE.past}</span>{models ? <span>Data to {fullDay(models.data.to)}</span> : null}</p>
    </div>
  )
}
