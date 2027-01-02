'use client'

import { Ban, Check as Tick, ChevronDown, FileText } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useId, useRef, useState, type ReactNode } from 'react'
import LabPath from '@/components/model-lab/LabPath'
import AddThing from '@/components/model-lab/question/box/AddThing'
import { CoinsLine } from '@/components/model-lab/question/ask/Known'
import SessionEndedDialog from '@/components/model-lab/SessionEndedDialog'
import { buttonClass } from '@/components/ui/Button'
import MissingValue from '@/components/ui/MissingValue'
import { describeError, newIdempotencyKey } from '@/lib/model-lab/client'
import { ModelLabError } from '@/lib/model-lab/contract'
import { LAB_NAV, labHref } from '@/lib/model-lab/ia'
import type { Line, Target } from '@/lib/model-lab/life/api'
import { life } from '@/lib/model-lab/life/client'
import { readLines } from '@/lib/model-lab/life/csv'
import type { Check } from '@/lib/model-lab/life/read'
import { aboutText, BRING, coins as coinsText, everyWord, expectedWords, FILE_WORDS, LIFE, linesText, NEXT_WORDS, saidText, WAY_WORDS, WHY_WORDS } from '@/lib/model-lab/life/words'
import { coinsAmount, count } from '@/lib/model-lab/question/numbers'
import type { Coins, Measure } from '@/lib/model-lab/question/types'
import styles from './life.module.css'

const MOST_BYTES = 200_000
type Chosen = Readonly<{ name: string; lines: readonly Line[]; fault: string | null }>
const Row = ({ name, children, under }: { name: string; children: ReactNode; under?: string }) => <div><dt>{name}</dt><dd>{children}{under ? <span>{under}</span> : null}</dd></div>

/** Bring in the forecasts of a model made outside. The file is read here, and only its two columns go to the server, which says of each line whether it will count. */
export default function BringIn({ coins }: { coins: Coins }) {
  const router = useRouter()
  const id = useId()
  const [target, setTarget] = useState<Measure | null>(null)
  const [picking, setPicking] = useState(false)
  const [name, setName] = useState('')
  const [who, setWho] = useState<string>(BRING.whoFirst)
  const [file, setFile] = useState<Chosen | null>(null)
  const [check, setCheck] = useState<Check | null>(null)
  const [busy, setBusy] = useState<'check' | 'send' | null>(null)
  const [says, setSays] = useState('')
  const [ended, setEnded] = useState(false)
  const slot = useRef<HTMLButtonElement>(null), input = useRef<HTMLInputElement>(null), picked = useRef<Measure | null>(null), turn = useRef(0)
  /** What was accepted already: a press after a failure goes on from there, and never makes a second model. */
  const sent = useRef<{ of: string; key: string; id: string | null; lines: string }>({ of: '', key: '', id: null, lines: '' })

  const targetOf = (measure: Measure): Target => ({ concept: measure.concept, thing: measure.thing, detail: measure.detail, every: measure.every })
  const failed = (error: unknown, otherwise: string) => {
    if (error instanceof ModelLabError && error.code === 'unauthenticated') return setEnded(true)
    setSays(error instanceof ModelLabError && error.reason === 'price_changed' ? BRING.changed : `${otherwise} ${describeError(error)}`)
  }
  async function look(measure: Measure, lines: readonly Line[]) {
    const mine = ++turn.current
    setBusy('check')
    setSays('')
    try {
      const read = await life.check({ target: targetOf(measure), lines })
      if (mine === turn.current) setCheck(read)
    } catch (error) {
      if (mine === turn.current) { setCheck(null); failed(error, BRING.checkFailed) }
    } finally {
      if (mine === turn.current) setBusy(null)
    }
  }
  function pick() {
    const measure = picked.current
    setPicking(false)
    slot.current?.focus()
    if (!measure) return
    setTarget(measure)
    if (!name.trim() || name === target?.name) setName(measure.name)
    void look(measure, file?.lines ?? [])
  }
  async function choose(chosen: File | undefined) {
    if (!chosen) return
    const read = chosen.size > MOST_BYTES ? { fault: 'too_many' as const } : readLines(await chosen.text())
    const lines = 'lines' in read ? read.lines : []
    setFile({ name: chosen.name, lines, fault: 'fault' in read ? FILE_WORDS[read.fault] : null })
    if (target) void look(target, lines)
  }
  const ready = target !== null && check !== null && check.will_count > 0 && name.trim() !== '' && who.trim() !== '' && busy === null
  async function bring() {
    if (!ready || !target || !check || !file) return
    setBusy('send')
    setSays('')
    const made = { name: name.trim(), made_by: who.trim(), target: targetOf(target), speaks_every: target.every }, lines = file.lines.filter((_, i) => check.lines[i]?.counts)
    const of = JSON.stringify(made), text = JSON.stringify(lines)
    if (sent.current.of !== of) sent.current = { of, key: newIdempotencyKey(), id: null, lines: '' }
    if (!sent.current.lines.startsWith(text)) sent.current.lines = `${text}\n${newIdempotencyKey()}`
    try {
      sent.current.id ??= (await life.bringIn(made, sent.current.key)).id
      await life.handIn(sent.current.id, { lines, cost: check.price?.amount ?? null }, sent.current.lines.slice(text.length + 1))
      router.push(labHref.keptModel(sent.current.id))
    } catch (error) {
      setBusy(null)
      failed(error, sent.current.id ? BRING.sentBut : BRING.failed)
      if (error instanceof ModelLabError && error.reason === 'price_changed') void look(target, file.lines)
    }
  }
  const price = check?.price ?? null
  const label: string = busy === 'send' ? BRING.bringing : price && price.amount > 0 ? `${BRING.bring} for ${coinsText(price.amount, price.unit)}` : BRING.bring
  const button = <button type="button" data-in-person="" className={buttonClass()} aria-disabled={!ready || undefined} onClick={() => void bring()}>{label}</button>
  const every = target?.every ? everyWord(check?.line.every ?? 'month') : null
  function emptyFile() {
    if (!check) return
    const href = URL.createObjectURL(new Blob([`for,value\r\n${check.line.for},\r\n`], { type: 'text/csv;charset=utf-8' }))
    const link = document.createElement('a')
    link.href = href
    link.download = 'forecasts.csv'
    link.click()
    setTimeout(() => URL.revokeObjectURL(href), 1000)
  }
  return (
    <div className={styles.page} data-bring-in="" data-docked="">
      <div className={styles.top}><LabPath steps={[{ label: LAB_NAV.models, href: labHref.models() }, { label: LAB_NAV.bringIn }]} /><CoinsLine coins={coins} /></div>
      <header className={styles.head}><div><h1 className={styles.title}>{BRING.title}</h1><p className={styles.under}>{BRING.lede}</p></div></header>
      <div className={styles.cols}>
        <div className={styles.stack}>
          <section className={styles.panel} aria-labelledby={`${id}-what`}>
            <h2 id={`${id}-what`} className={styles.h2}>{BRING.what}</h2>
            <p className={styles.sentence} data-small=""><button ref={slot} type="button" className={styles.slot} aria-expanded={picking} aria-label={`${BRING.target}: ${target?.name ?? BRING.pick}`} onClick={() => setPicking(!picking)}>{target?.name ?? BRING.pick}<ChevronDown size={16} aria-hidden="true" /></button>{every ? <>, for each {every}</> : null}</p>
            {target ? <p className={styles.fine}>{target.of}</p> : null}
            {picking ? <AddThing role="about" busy={busy === 'send'} onClose={() => { setPicking(false); slot.current?.focus() }} movesOf={(measure) => { picked.current = measure; return [] }} onPick={pick} /> : null}
            <div className={styles.fields}>
              <label className={styles.fieldBox}><span>{BRING.name}</span><input className={styles.input} value={name} maxLength={80} autoComplete="off" onChange={(event) => setName(event.target.value)} /></label>
              <label className={styles.fieldBox}><span>{BRING.who}</span><input className={styles.input} value={who} maxLength={80} autoComplete="off" onChange={(event) => setWho(event.target.value)} /></label>
            </div>
          </section>
          <section className={styles.panel} aria-labelledby={`${id}-how`}>
            <h2 id={`${id}-how`} className={styles.h2}>{BRING.how}</h2>
            <ul className={styles.options}>{(['file', 'program', 'assistant'] as const).map((way) => <li key={way} className={styles.option} data-on={way === 'file' ? '' : undefined} aria-current={way === 'file' || undefined}><b>{WAY_WORDS[way][0]}</b><span>{way === 'file' ? WAY_WORDS[way][1] : `${WAY_WORDS[way][1]}. ${BRING.notYet}`}</span>{way === 'file' ? <i><Tick size={12} aria-hidden="true" /></i> : null}</li>)}</ul>
            <div className={styles.file}>
              <FileText size={18} strokeWidth={1.7} aria-hidden="true" /><span>{file?.name ?? BRING.noFile}</span>
              <label className={styles.quiet}>{file ? BRING.another : BRING.chooseFile}<input ref={input} type="file" accept=".csv,text/csv" className="sr-only" onChange={(event) => { void choose(event.target.files?.[0]); event.target.value = '' }} /></label>
            </div>
            <p role="status" className={styles.said}>{file?.fault ?? (file && !target ? BRING.pickFirst : '')}</p>
          </section>
          {file && target && check && check.lines.length ? (
            <section className={styles.panel} aria-labelledby={`${id}-read`} aria-busy={busy === 'check' || undefined}>
              <div className={styles.row}><h2 id={`${id}-read`} className={styles.h2}>{BRING.read}</h2><span className={styles.fine} role="status">{linesText(check)}</span></div>
              <table className={styles.table} data-lines="">
                <caption className="sr-only">{BRING.read}</caption>
                <thead><tr><th scope="col">{BRING.for}</th><th scope="col" className={styles.number}>{BRING.forecast}</th><th scope="col">{BRING.knownOn}</th><th scope="col">{BRING.happens}</th></tr></thead>
                <tbody>
                  {check.lines.map((line, i) => (
                    <tr key={i} data-counts={line.counts}>
                      <th scope="row">{line.about ? aboutText(line.about) : line.for || BRING.noDate}</th>
                      <td className={styles.number}><span className={styles.cardName} aria-hidden="true">{BRING.forecast}</span><span>{line.value === null ? BRING.nothing : saidText(line.value, check.unit)}</span></td>
                      <td><span className={styles.cardName} aria-hidden="true">{BRING.knownOn}</span>{line.known ? <time dateTime={line.known.by}>{expectedWords(line.known).line.replace(/^On /, '')}</time> : <span className={styles.small}>{BRING.notKnown}</span>}</td>
                      <td className="max-md:col-span-2"><span className={styles.cardName} aria-hidden="true">{BRING.happens}</span><span className={styles.result}>{line.counts ? <><Tick size={15} aria-hidden="true" /><b className="font-medium">{BRING.will}</b></> : <><Ban size={15} strokeWidth={1.7} aria-hidden="true" />{BRING.willNot}</>}</span>{line.why ? <span className={styles.small}>{WHY_WORDS[line.why]}</span> : null}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className={styles.fine}>Only the lines that count are sent.</p>
            </section>
          ) : null}
        </div>
        <div className={styles.stack}>
          <section className={styles.panel} aria-labelledby={`${id}-next`}>
            <h2 id={`${id}-next`} className={styles.h2}>{BRING.next}</h2>
            <dl className={styles.known}>
              {NEXT_WORDS.map(([when, what, under]) => <Row key={when} name={when} under={under}>{what}</Row>)}
              <Row name={BRING.price} under={price?.provisional ? BRING.examplePrice : undefined}>{price ? `${coinsText(price.each, price.unit)} for each one that counts` : <MissingValue variant="label" reason={BRING.priceNotDecided} />}</Row>
            </dl>
            <div className={styles.send}>{button}<p role="status" className={styles.fine}>{says || (busy === 'check' ? BRING.checking : coins && price && check?.will_count ? `You have ${coinsText(coins.remaining, coins.unit)}. ${coinsAmount(coins.remaining - price.amount)} stay.` : '')}</p></div>
          </section>
          {check ? (
            <section className={styles.panel} aria-labelledby={`${id}-line`}>
              <h2 id={`${id}-line`} className={styles.h2}>{BRING.needs}</h2>
              <dl className={styles.known}><Row name={`The ${everyWord(check.line.every)}`} under="Column “for”">{check.line.for}</Row><Row name={BRING.theForecast} under={`Column “value”${check.unit === 'percent' ? ', in %' : ''}`}>{check.line.value}</Row></dl>
              <button type="button" data-in-person="" className={`${styles.quiet} mt-2`} onClick={emptyFile}>{BRING.empty}</button>
            </section>
          ) : null}
        </div>
      </div>
      <p className={styles.close}><span>{LIFE.past}</span></p>
      <div className={styles.dock}><span><b>{check ? `${count(check.will_count)} will count` : BRING.noFile}</b>{coins ? `You have ${coinsText(coins.remaining, coins.unit)}` : ''}</span>{button}</div>
      <SessionEndedDialog open={ended} state="lab.composer.refused.unauthenticated" onClose={() => setEnded(false)} returnFocusRef={slot} />
    </div>
  )
}
