'use client'

import dynamic from 'next/dynamic'
import { useEffect, useRef, useState, type ComponentProps, type ReactNode } from 'react'
import { ChartCandlestick, Maximize2 } from 'lucide-react'
import InstrumentHero from '@/components/instruments/InstrumentHero'
import InstrumentPanel from '@/components/instruments/InstrumentPanel'
import { dataOf, useFundBars } from '@/components/instruments/fund/FundBars'
import { PartOr } from '@/components/instruments/fund/FundPart'
import tools from '@/components/stocks/ExpandedChart.module.css'
import ResearchChapter from '@/components/stocks/research/ResearchChapter'
import { useDisplayCurrencyParam } from '@/hooks/useDisplayCurrency'
import { useNear } from '@/hooks/useNear'
import { canExpandHistory } from '@/lib/stock-history-state'
import type { FundBars } from '@/lib/instruments/fund-parts'
import styles from './FundPrices.module.css'

type Of = { code: string; page: string }
const waits = () => <InstrumentPanel state="loading" minHeight="26rem" />
// The code of each comes when the reader asks for what it draws.
const FundCandles = dynamic(() => import('./FundCandles'), { ssr: false, loading: waits })
const FundTechnicals = dynamic(() => import('./FundTechnicals'), { ssr: false, loading: () => <ResearchChapter id="signals" label="Technicals">{waits()}</ResearchChapter> })

/** A history that did not load is no answer: the reader can ask again. */
const wholeOf = (held: ReturnType<typeof useFundBars>['held']) => { const bars = dataOf<FundBars>(held); return bars && bars.daily.status !== 'loaded' && bars.daily.status !== 'empty' && bars.full.status !== 'loaded' ? 'failed' as const : held }

/** The candles and the expanded chart offer every range, so the last year alone is not enough for them. */
const completeOf = (held: ReturnType<typeof useFundBars>['held']) => { const bars = dataOf<FundBars>(held); return bars && !canExpandHistory(bars.full.status === 'loaded' ? 'loaded' : 'error', bars.full.rows.length) ? 'failed' as const : held }

/**
 * The growth of a fund, with its candles and its expanded chart. The line is what the page came with and stays until the bars are
 * here, and when they do not come. Usage: in the place of the page's first `InstrumentHero`.
 */
export function FundGrowth({ code, page, ...hero }: Of & ComponentProps<typeof InstrumentHero>) {
  const [wants, setWants] = useState<'line' | 'candles' | 'expanded'>('line'), { held: came, ask, again } = useFundBars(), held = completeOf(came), bars = dataOf<FundBars>(held)
  const asked = useDisplayCurrencyParam()
  const pressed = useRef<'candles' | 'expanded' | null>(null), candles = useRef<HTMLButtonElement>(null), expand = useRef<HTMLButtonElement>(null)
  const want = (next: 'candles' | 'expanded') => { pressed.current = next; setWants(next); ask() }
  // Back at the line, the focus is where the reader left it.
  useEffect(() => { if (wants === 'line' && pressed.current) { (pressed.current === 'candles' ? candles : expand).current?.focus(); pressed.current = null } }, [wants])
  if (wants !== 'line' && bars) return <ResearchChapter id={hero.id ?? 'study'} label={hero.label}><InstrumentPanel><FundCandles code={code} bars={bars} asked={asked} opens={wants} onLine={() => setWants('line')} /></InstrumentPanel></ResearchChapter>
  const busy = wants !== 'line' && held === undefined
  const actions = (
    <div className={styles.tools} aria-busy={busy || undefined}>
      <button ref={expand} type="button" className={tools.heroToolButton} aria-haspopup="dialog" aria-label="Expand chart" data-expand-chart="" onClick={() => want('expanded')}><Maximize2 size={16} aria-hidden="true" /></button>
      <button ref={candles} type="button" className={tools.heroToolButton} aria-pressed={false} aria-label="Show candles" data-chart-kind-toggle="" onClick={() => want('candles')}><ChartCandlestick size={16} aria-hidden="true" /></button>
    </div>
  )
  return (
    <>
      <InstrumentHero {...hero} actions={actions} />
      {wants !== 'line' && held !== undefined ? <PartOr<FundBars> held={held} name={code} page={page} minHeight="8rem" again={again}>{() => null}</PartOr> : null}
    </>
  )
}

/** The technicals of a fund, asked for when the reader comes near them. */
export function Technicals({ code, page }: Of) {
  const [place, near] = useNear<HTMLDivElement>(), { held: came, ask, again } = useFundBars(), held = wholeOf(came)
  useEffect(() => { if (near) ask() }, [near, ask])
  const around = (inside: ReactNode) => <ResearchChapter id="signals" label="Technicals">{inside}</ResearchChapter>, bars = dataOf<FundBars>(held)
  return <div ref={place} data-fund-part="technicals">{bars ? <FundTechnicals code={code} bars={bars} /> : around(near ? <PartOr<FundBars> held={held} name={code} page={page} minHeight="26rem" again={again}>{() => null}</PartOr> : <div style={{ minHeight: '26rem' }} />)}</div>
}
