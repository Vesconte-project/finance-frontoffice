'use client'

import { useState } from 'react'
import Link from 'next/link'
import ScatterPath from '@/components/charts/ScatterPath'
import { ChoiceControl, ChoiceRow } from '@/components/instruments/Choice'
import InstrumentPage from '@/components/instruments/InstrumentPage'
import InstrumentPanel from '@/components/instruments/InstrumentPanel'
import ShowAll from '@/components/instruments/ShowAll'
import RankedBars from '@/components/instruments/RankedBars'
import ResearchChapter from '@/components/stocks/research/ResearchChapter'
import type { CreditCompanies as Data, IssuerPoint } from '@/lib/instruments/bonds'
import { formatSignedInstrumentValue } from '@/lib/instruments/format'
import { lateRows } from '@/lib/instruments/rows'
import type { InstrumentUnit } from '@/lib/instruments/view'
import { viewDefault, viewOptions, type ViewChoice } from '@/lib/view-params'
import FundRows from './FundRows'
import styles from './Bonds.module.css'

const POINTS: InstrumentUnit = { kind: 'points' }
const PERCENT: InstrumentUnit = { kind: 'percent' }
const TIMES: InstrumentUnit = { kind: 'index' }
const EXTRA = 'var(--accent)'
const COVER = 'color-mix(in oklch, var(--accent) 55%, var(--up))'
const PERIODS = [{ key: '1M', label: '1 month' }, { key: '3M', label: '3 months' }, { key: '1Y', label: '1 year' }]
const BANDS = [{ key: 'all', label: 'All' }, { key: 'investment', label: 'Safer' }, { key: 'high-yield', label: 'Riskier' }, { key: 'mixed', label: 'Mixed' }]

/** The companies behind the market: where bonds and shares part, who pays most, who can carry it, who lends. */
export default function CreditCompanies({ data, gradeView }: { data: Data; gradeView: ViewChoice }) {
  const [grade, setGrade] = useState(viewDefault(gradeView))
  const [sector, setSector] = useState('all')
  const [period, setPeriod] = useState('1M')
  const [paySector, setPaySector] = useState('all')
  const [carrySector, setCarrySector] = useState('all')
  const [ownerKey, setOwner] = useState(data.owners[0].key)
  const [band, setBand] = useState('all')

  const within = (issuers: readonly IssuerPoint[], key: string) => issuers.filter((issuer) => key === 'all' || issuer.sector === key)
  const shown = within(data.issuers, sector)
  const apart = shown.filter(({ moves }) => moves[period].apart).sort((a, b) => Math.abs(b.moves[period].own) - Math.abs(a.moves[period].own))
  const late = lateRows(apart.length, { wide: 12 })
  const named = new Set(apart.slice(0, 3).map((issuer) => issuer.key))
  const paying = data.paying[grade][paySector]
  const carried = within(data.issuers, carrySector)
  const heaviest = [...carried].sort((a, b) => b.carry[b.carry.length - 1].owed - a.carry[a.carry.length - 1].owed)[0]
  const owner = data.owners.find((item) => item.key === ownerKey)!

  return (
    <InstrumentPage
      lead={(
        <InstrumentPanel title="Shares and bonds" meta="By company">
          <ScatterPath
            ariaLabel="Change of share price and of extra yield beside its quality group, by company" itemName="Company" sizeLabel="more bonds"
            x={{ label: `Share price, ${PERIODS.find((item) => item.key === period)!.label}`, unit: PERCENT, signed: true }} y={{ label: 'Extra yield beside its quality group, points', unit: POINTS, signed: true }}
            corners={{ topLeft: 'Shares down, bonds say riskier', topRight: 'Shares up, bonds say riskier', bottomLeft: 'Shares down, bonds say safer', bottomRight: 'Shares up, bonds say safer' }}
            items={[...shown].sort((a, b) => b.size - a.size).map((issuer) => ({ key: issuer.key, name: issuer.name, short: issuer.name.replace(/^Qa /, ''), href: issuer.href, x: issuer.moves[period].price, y: issuer.moves[period].own, size: issuer.size, standsOut: named.has(issuer.key) }))}
          />
          <ChoiceRow>
            <ChoiceControl analyticsId="credit_apart_period" label="Period" value={period} onChange={setPeriod} options={PERIODS} />
            <ChoiceControl analyticsId="credit_apart_sector" label="Sector" value={sector} onChange={setSector} options={data.sectors} />
          </ChoiceRow>
          <section className={styles.answer} aria-label="Where they disagree">
            <h3 className={styles.answerTitle}>Where they disagree</h3>
            <p className={styles.under}>{apart.length} of {shown.length} companies. Extra yield is set against its own quality group.</p>
            <ShowAll key={`${period}-${sector}`} late={late}>
              <ul className={styles.apart} aria-label="Companies whose shares and bonds disagree">
                {apart.map((issuer, index) => {
                  const { price, own } = issuer.moves[period]
                  return (
                    <li key={issuer.key} data-late={late[index]}>
                      {issuer.href ? <Link prefetch={false} href={issuer.href} className={styles.link}>{issuer.name}</Link> : <span>{issuer.name}</span>}
                      <span><small>shares</small> <b data-tone={price > 0 ? 'up' : 'down'}>{formatSignedInstrumentValue(price, PERCENT)}</b></span>
                      <span><small>extra yield</small> <b>{formatSignedInstrumentValue(own, POINTS, true)}</b></span>
                    </li>
                  )
                })}
              </ul>
            </ShowAll>
          </section>
        </InstrumentPanel>
      )}
    >
      <ResearchChapter id="paying" label="Extra yield by company" measure={EXTRA} actions={(
        <ChoiceRow>
          <ChoiceControl analyticsId="credit_pay_grade" label={gradeView.label} value={grade} onChange={(next) => { setGrade(next); setPaySector('all') }} options={viewOptions(gradeView)} />
          <ChoiceControl analyticsId="credit_pay_sector" label="Sector" value={paySector} onChange={setPaySector} options={data.sectors.filter((item) => data.paying[grade][item.key].of > 1)} />
        </ChoiceRow>
      )}>
        <InstrumentPanel title={paying.lowest ? 'Highest and lowest' : 'Highest to lowest'} meta={paying.lowest ? `${paying.rows.length - paying.lowest} of each, from ${paying.of} companies` : `${paying.of} companies`}>
          <RankedBars flows ariaLabel="Extra yield by company, highest first" unit={POINTS} rows={paying.rows} reference={{ value: paying.middle, label: 'Middle company' }} />
        </InstrumentPanel>
      </ResearchChapter>

      <ResearchChapter id="carry" label="Debt against profit" measure={COVER} actions={<ChoiceControl analyticsId="credit_carry_sector" label="Sector" value={carrySector} onChange={setCarrySector} options={data.sectors} />}>
        <InstrumentPanel title="Years owed, interest covered" meta="Press a dot for its 5 years">
          <ScatterPath
            key={carrySector} ariaLabel="Years of operating profit owed and times profit covers interest" itemName="Company" chosen={heaviest?.key}
            x={{ label: 'Debt, times operating profit', unit: TIMES, middle: { value: data.middle.owed, label: 'Middle' } }} y={{ label: 'Profit, times interest', unit: TIMES, middle: { value: data.middle.covers, label: 'Middle' } }}
            corners={{ topLeft: 'Little debt, interest well covered', bottomRight: 'More debt, interest barely covered' }}
            items={carried.map((issuer) => {
              const last = issuer.carry[issuer.carry.length - 1]
              return { key: issuer.key, name: issuer.name, short: issuer.name.replace(/^Qa /, ''), href: issuer.href, x: last.owed, y: last.covers, standsOut: last.owed > 6.8 || last.covers > 15, trail: issuer.carry.slice(0, -1).map((step) => ({ date: step.date, x: step.owed, y: step.covers })) }
            })}
          />
        </InstrumentPanel>
      </ResearchChapter>

      <ResearchChapter id="funds" label="Funds of these bonds" measure={EXTRA} actions={<ChoiceControl analyticsId="credit_funds" label="Borrowers" value={band} onChange={setBand} options={BANDS} />}>
        <div className={styles.stack}>
          <InstrumentPanel title="What is inside">
            <FundRows ariaLabel="Funds that hold US corporate bonds" qualities={data.qualities} funds={data.funds.filter((fund) => band === 'all' || fund.band === band)} />
          </InstrumentPanel>
          <InstrumentPanel title="Who holds one company" meta="Share of each fund">
            <ChoiceRow><ChoiceControl analyticsId="credit_owner" label="Company" listed value={ownerKey} onChange={setOwner} options={data.owners.map((item) => ({ key: item.key, label: item.name }))} /></ChoiceRow>
            <RankedBars flows ariaLabel={`Funds by weight in bonds of ${owner.name}`} unit={{ kind: 'percent', decimals: 2 }} rows={owner.rows} />
            {owner.href ? <p className={styles.under}><Link prefetch={false} href={owner.href} className={styles.link}>{owner.name} page</Link></p> : null}
          </InstrumentPanel>
        </div>
      </ResearchChapter>
    </InstrumentPage>
  )
}
