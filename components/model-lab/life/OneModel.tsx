import Link from 'next/link'
import LabPath from '@/components/model-lab/LabPath'
import { CoinsLine } from '@/components/model-lab/question/ask/Known'
import Said from '@/components/model-lab/question/answer/Said'
import FiveNumbers from '@/components/model-lab/question/numbers/FiveNumbers'
import Problem from '@/components/model-lab/Problem'
import { buttonClass } from '@/components/ui/Button'
import MissingValue from '@/components/ui/MissingValue'
import type { Loaded } from '@/lib/model-lab/context'
import { LAB_NAV, labHref } from '@/lib/model-lab/ia'
import { jsonHref } from '@/lib/model-lab/life/api'
import type { Forecasts, Model } from '@/lib/model-lab/life/read'
import { aboutText, fullDay, gainSays, gapText, guessName, LIFE, madeText, missedText, nowWords, pastSays, saidText, silentText, steps, triesSays } from '@/lib/model-lab/life/words'
import { count, drawn, inHundred, scaleEnd, timesInHundred } from '@/lib/model-lab/question/numbers'
import type { Coins, FiveNumber } from '@/lib/model-lab/question/types'
import { rowWord } from '@/lib/model-lab/question/words'
import { BeforeChart, PastBars, pointsOf } from './charts'
import CheckLock from './CheckLock'
import MoreForecasts from './MoreForecasts'
import StopForecasts from './StopForecasts'
import styles from './life.module.css'

/** The five numbers of a model, in one order. One that is not there is the dashed mark with what is missing. */
function five(model: Model): readonly FiveNumber[] {
  const { record, trust, past, origin } = model
  const gain = trust ? gapText(trust.gain, trust.unit, true) : null, off = past ? gapText(past.miss, past.unit) : null
  const scaled = trust && trust.unit === 'in_100' ? 100 : 1
  const end = trust ? scaleEnd(trust.low * scaled, trust.high * scaled, trust.unit) : 1
  const tooFew = { missing: record.nearer_of === 0 ? LIFE.none : LIFE.notEnough }
  const none = origin === 'outside' ? LIFE.noPast : 'Closed'
  const noPast = origin === 'outside' ? LIFE.noPastSays : 'Its months kept apart are closed until its final test.'
  return [
    { id: 'nearer', href: '#each-forecast', name: LIFE.nearer, value: record.nearer_of ? { number: count(record.nearer), unit: `of ${count(record.nearer_of)} known` } : tooFew, says: `Made before the figure was known. Nothing else counts here. ${silentText(record)}`, strip: null },
    { id: 'luck', href: '#before-known', name: 'Luck alone does as well', value: record.luck_in_100 === null ? tooFew : { number: inHundred(record.luck_in_100), unit: timesInHundred(record.luck_in_100) }, says: record.luck_in_100 === null ? 'It is counted when enough times that do not overlap are known.' : `Somebody who only guesses does as well that often. It takes ${drawn(trust?.enough_in_100 ?? 5, 'in_100')} or less to tell it from luck.`, strip: null },
    { id: 'gain', href: '#before-known', name: 'How much nearer', value: gain ? gain : tooFew, says: trust ? gainSays(trust) : 'The range comes with enough known figures.', strip: trust ? { low: trust.low * scaled, high: trust.high * scaled, at: trust.gain * scaled, end, ends: [gapText(-end / scaled, trust.unit, true).number, gapText(end / scaled, trust.unit, true).number] } : null },
    { id: 'past', href: '#on-the-past', name: LIFE.onThePast, value: off ? { number: off.number, unit: off.unit ? `${off.unit} off` : 'off' } : { missing: none }, says: past ? pastSays(past) : noPast, strip: null },
    { id: 'tries', href: model.question_id ? labHref.question(model.question_id) : '#each-forecast', name: 'Tries to get here', value: past ? { number: count(past.tries), unit: null } : { missing: 'Not known' }, says: past ? triesSays(past) : origin === 'outside' ? 'Nobody told us how many were made outside. Number 2 is not touched by this.' : noPast, strip: null },
  ]
}

/** One model: where it is in its life, what it says now, what came of what it said before, and how far to trust that. */
export default function OneModel({ model, forecasts, coins }: { model: Model; forecasts: Loaded<Forecasts>; coins: Coins }) {
  const { now, past, trust, data } = model
  const items = forecasts.ok ? forecasts.data.items : []
  const waiting = items.find((one) => one.statement === now?.statement)
  const points = pointsOf(items, now)
  const says = nowWords(model, data.to)
  const next = model.test_id && model.can.includes('next_version') ? labHref.ask({ from: model.test_id, version: 1 }) : null
  return (
    <div className={styles.page} data-one-model={model.state}>
      <div className={styles.top}><LabPath steps={[{ label: LAB_NAV.models, href: labHref.models() }, { label: model.name }]} /><CoinsLine coins={coins} /></div>
      <header className={styles.head}>
        <div>
          <h1 className={styles.title}>{model.name}{model.origin === 'outside' ? null : <>, {model.speaks.charAt(0).toLowerCase() + model.speaks.slice(1)}</>}</h1>
          <p className={styles.under}>{madeText(model)}</p>
        </div>
        <div className={styles.actions}>
          {model.test_id && model.can.includes('compare') ? <Link href={labHref.compareAnswers({ testId: model.test_id })} className={styles.quiet}>{LIFE.compare}</Link> : null}
          {model.can.includes('stop') ? <StopForecasts id={model.id} /> : model.state === 'stopped' ? <span className={styles.fine}>{LIFE.stopped}</span> : null}
          {next ? <Link href={next} className={buttonClass()}>Make version {Math.max(...model.versions.map((one) => one.version), model.version) + 1}</Link> : null}
        </div>
      </header>
      <section className={styles.panel} aria-label="The life of this model">
        <ol className={styles.life}>{steps(model).map((step) => <li key={step.id} data-step={step.state} aria-current={step.state === 'now' ? 'step' : undefined}><b>{step.name}</b><span>{step.says}</span></li>)}</ol>
      </section>
      <div className={styles.cols}>
        <div className={styles.stack}>
          <section className={styles.panel} aria-labelledby="forecast-now">
            <div className={styles.now}>
              <h2 id="forecast-now" className={styles.h2}>{LIFE.forecastNow}{now?.about ? `, for ${aboutText(now.about)}` : ''}</h2>
              <p className={styles.big} data-now="">{says.value ?? <MissingValue variant="label" reason={model.state === 'stopped' ? LIFE.stopped : LIFE.none} />}</p>
              <p className={styles.lead}><Said pieces={model.says} />{now && now.usual !== null ? <> The simplest guess, {guessName(model.usual_name)}, says <b>{saidText(now.usual, model.unit, { signed: model.is_change })}</b>.</> : null}{!now && model.next_on ? ` It speaks next on ${fullDay(model.next_on)}.` : ''}</p>
            </div>
            {waiting ? <CheckLock key={waiting.statement} forecast={waiting} expected={now?.expected ?? null} near={data.to} /> : null}
          </section>
          <section id="before-known" className={styles.panel} aria-labelledby="before-known-title">
            <h2 id="before-known-title" className={styles.h2}>{LIFE.beforeKnown}</h2>
            {points.length ? (
              <>
                <ul className={`${styles.keys} mt-2`} aria-label="What is drawn">
                  <li><i className={styles.mark} data-mark="nearer" aria-hidden="true" />{LIFE.itsForecast}</li><li><i className={styles.keyLine} aria-hidden="true" />{LIFE.came}</li><li><i className={styles.mark} data-mark="further" aria-hidden="true" />{LIFE.theGuess}</li>
                </ul>
                <BeforeChart points={points} unit={model.unit} label={`${LIFE.beforeKnown}. Every value is in the table Each forecast.`} />
              </>
            ) : <p className={styles.says}>{forecasts.ok ? (now && now.how_many > 1 ? `Each forecast speaks of ${count(now.how_many)} things. They are in the table below.` : LIFE.none) : 'The drawing did not come with the page.'}</p>}
            <p className={styles.says}>{trust ? missedText(trust) : points.length ? (model.record.known === 0 ? 'Nothing has come yet.' : 'Too little has come to say how far off it is.') : ''}</p>
          </section>
        </div>
        <FiveNumbers five={{ title: LIFE.trust, numbers: five(model) }} />
      </div>
      <section id="each-forecast" className={styles.panel} aria-labelledby="each-forecast-title">
        <div className={styles.row}><h2 id="each-forecast-title" className={styles.h2}>{LIFE.eachForecast}</h2>{forecasts.ok && forecasts.data.total ? <span className={styles.fine}>{count(forecasts.data.total.statements)}, newest first</span> : null}</div>
        {!forecasts.ok ? <Problem error={forecasts.error} surface="inline" /> : items.length ? <MoreForecasts first={items} next={forecasts.data.next_cursor} query={{ model: model.id }} caption={`${LIFE.eachForecast}, ${model.name}`} short shown={5} total={forecasts.data.total?.statements ?? null} unit={model.unit} guess={now ? { statement: now.statement, usual: now.usual } : undefined} /> : <p className={styles.fine}>{LIFE.none}</p>}
      </section>
      <div className={styles.two}>
        {model.reads.length ? (
          <section className={styles.panel} aria-labelledby="it-reads">
            <h2 id="it-reads" className={styles.h2}>{LIFE.reads}</h2>
            <p className={`${styles.fine} mb-1.5`}>{LIFE.moved}</p>
            <ul className={styles.list}>{model.reads.map((one) => <li key={`${one.name}:${one.how}`} className={styles.used}><div>{one.name}{one.how ? <span className={styles.small}>{one.how}</span> : null}</div><span>{one.moved_in_100 === null ? null : <i style={{ width: `${Math.min(100, one.moved_in_100)}%` }} aria-hidden="true" />}</span><b>{one.moved_in_100 === null ? <MissingValue variant="label" reason={LIFE.notMovedYet} /> : inHundred(one.moved_in_100)}</b></li>)}</ul>
          </section>
        ) : null}
        <section id="on-the-past" className={styles.panel} aria-labelledby="on-the-past-title">
          <h2 id="on-the-past-title" className={styles.h2}>{LIFE.onThePast}</h2>
          {past ? (
            <>
              <ul className={`${styles.keys} mt-2`} aria-label="What is drawn"><li><i className={styles.keyBar} data-own="" aria-hidden="true" />{LIFE.thisModel}</li><li><i className={styles.keyBar} aria-hidden="true" />{LIFE.theGuess}</li><li>{past.unit === 'points' || past.unit === 'percent' ? LIFE.offByYear : 'How far off, by year'}</li></ul>
              {past.years.length ? <PastBars past={past} /> : null}
              <p className={styles.says}>{LIFE.lessIsBetter.replace('month', rowWord(past.row_is, 1))}</p>
            </>
          ) : <p className={styles.says}><MissingValue variant="label" reason={model.origin === 'outside' ? LIFE.noPast : 'Closed'} /> {model.origin === 'outside' ? LIFE.noPastSays : 'Its months kept apart are closed until its final test.'}</p>}
        </section>
      </div>
      <nav className={styles.links} aria-label="Behind this model">
        {model.test_id ? <Link href={labHref.answer(model.test_id, null, 'part-technical')} className={styles.quiet}>{LIFE.technical}</Link> : null}
        {model.question_id && past ? <Link href={labHref.question(model.question_id)} className={styles.quiet}>The {count(past.tries)} tries</Link> : null}
        {model.test_id ? <Link href={labHref.answer(model.test_id, null, 'part-question')} className={styles.quiet}>{LIFE.how}</Link> : null}
        <a href={jsonHref(`/kept-models/${model.id}`)} className={styles.quiet}>{LIFE.json}</a>
      </nav>
      <p className={styles.close}><span>{LIFE.before}</span><span>Data to {fullDay(data.to)}</span></p>
    </div>
  )
}
