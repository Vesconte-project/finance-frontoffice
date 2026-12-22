'use client'

import { useState } from 'react'
import Link from 'next/link'
import ScatterPath from '@/components/charts/ScatterPath'
import { ChoiceControl, ChoiceRow } from '@/components/instruments/Choice'
import InstrumentPage from '@/components/instruments/InstrumentPage'
import PanelPair from '@/components/instruments/PanelPair'
import InstrumentPanel from '@/components/instruments/InstrumentPanel'
import ShowAll from '@/components/instruments/ShowAll'
import RankedBars from '@/components/instruments/RankedBars'
import ResearchChapter from '@/components/stocks/research/ResearchChapter'
import type { CreditCompanies as Data, IssuerPoint } from '@/lib/instruments/bonds'
import { formatSignedInstrumentValue } from '@/lib/instruments/format'
import { lateRows, TABLE_FIRST } from '@/lib/instruments/rows'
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
const BANDS = [{ key: 'all', label: 'All' }, { key: 'investment', label: 'Investment grade' }, { key: 'high-yield', label: 'High yield' }, { key: 'mixed', label: 'Mixed' }]
const LISTED = 8

/** The companies behind the market: where bonds and shares part, who pays most, who can carry it, who lends. */
export default function CreditCompanies({ data, gradeView }: { data: Data; gradeView: ViewChoice }) {
  const [grade, setGrade] = useState(viewDefault(gradeView))
  const gradeName = gradeView.options.find((option) => option.value === grade)!.label
  const [sector, setSector] = useState('all')
  const [period, setPeriod] = useState('1M')
  const [paySector, setPaySector] = useState('all')
  const [carrySector, setCarrySector] = useState('all')
  const [ownerKey, setOwner] = useState(data.owners[0].key)
  const [band, setBand] = useState('all')

  const graded = data.issuers.filter((issuer) => issuer.grade === gradeName)
  const within = (issuers: readonly IssuerPoint[], key: string) => issuers.filter((issuer) => key === 'all' || issuer.sector === key)
  const shown = within(data.issuers, sector)
  const apart = shown.filter(({ moves }) => moves[period].apart).sort((a, b) => Math.abs(b.moves[period].spread) - Math.abs(a.moves[period].spread))
  const late = lateRows(apart.length, { first: TABLE_FIRST, wide: 10 })
  const named = new Set(apart.slice(0, 3).map((issuer) => issuer.key))
  const paying = within(graded, paySector).sort((a, b) => b.spread - a.spread)
  const half = Math.min(LISTED, Math.floor(paying.length / 2))
  const row = (issuer: IssuerPoint) => ({ key: issuer.key, name: issuer.name, href: issuer.href, value: issuer.spread, basis: `${issuer.rating}, ${issuer.sector.toLowerCase()}` })
  const most = paying[0]?.spread
  const carried = within(data.issuers, carrySector)
  const heaviest = [...carried].sort((a, b) => b.carry[b.carry.length - 1].owed - a.carry[a.carry.length - 1].owed)[0]
  const owner = data.owners.find((item) => item.key === ownerKey)!

  return (
    <InstrumentPage
      lead={(
        <PanelPair inside wide="first">
          <InstrumentPanel title="Shares against bonds" meta="By company">
            <ScatterPath
              ariaLabel="Change of share price and of bond spread by company" itemName="Company" sizeLabel="more bonds"
              x={{ label: `Share price, ${PERIODS.find((item) => item.key === period)!.label}`, unit: PERCENT, signed: true }} y={{ label: 'Bond spread, points', unit: POINTS, signed: true }}
              corners={{ topLeft: 'Shares down, spread wider', topRight: 'Shares up, spread wider', bottomLeft: 'Shares down, spread narrower', bottomRight: 'Shares up, spread narrower' }}
              items={[...shown].sort((a, b) => b.size - a.size).map((issuer) => ({ key: issuer.key, name: issuer.name, short: issuer.name.replace(/^Qa /, ''), href: issuer.href, x: issuer.moves[period].price, y: issuer.moves[period].spread, size: issuer.size, standsOut: named.has(issuer.key) }))}
            />
            <ChoiceRow>
              <ChoiceControl analyticsId="credit_apart_period" label="Period" value={period} onChange={setPeriod} options={PERIODS} />
              <ChoiceControl analyticsId="credit_apart_sector" label="Sector" value={sector} onChange={setSector} options={data.sectors} />
            </ChoiceRow>
          </InstrumentPanel>
          <InstrumentPanel title="Where they disagree" meta={`${apart.length} of ${shown.length}`}>
            <ShowAll late={late}>
              <table className={styles.table}>
                <thead><tr><th scope="col">Company</th><th scope="col">Shares</th><th scope="col">Spread</th></tr></thead>
                <tbody>
                  {apart.map((issuer, index) => (
                    <tr key={issuer.key} data-late={late[index]}>
                      <th scope="row">{issuer.href ? <Link prefetch={false} href={issuer.href} className={styles.link}>{issuer.name}</Link> : issuer.name}</th>
                      <td data-tone={issuer.moves[period].price > 0 ? 'up' : 'down'}>{formatSignedInstrumentValue(issuer.moves[period].price, PERCENT)}</td>
                      <td>{formatSignedInstrumentValue(issuer.moves[period].spread, POINTS)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </ShowAll>
          </InstrumentPanel>
        </PanelPair>
      )}
    >
      <ResearchChapter id="paying" label="Who pays most" measure={EXTRA} actions={(
        <ChoiceRow>
          <ChoiceControl analyticsId="credit_pay_grade" label={gradeView.label} value={grade} onChange={(next) => { setGrade(next); setPaySector('all') }} options={viewOptions(gradeView)} />
          <ChoiceControl analyticsId="credit_pay_sector" label="Sector" value={paySector} onChange={setPaySector} options={data.sectors.filter((item) => item.key === 'all' || within(graded, item.key).length > 1)} />
        </ChoiceRow>
      )}>
        <PanelPair inside>
          <InstrumentPanel title="Highest spread" meta={`${gradeName}, points`}>
            <RankedBars ariaLabel="Companies that pay most above government" unit={POINTS} max={most} rows={paying.slice(0, half).map(row)} />
          </InstrumentPanel>
          <InstrumentPanel title="Lowest spread" meta={`${gradeName}, points`} measure={COVER}>
            <RankedBars ariaLabel="Companies that pay least above government" unit={POINTS} max={most} rows={paying.slice(-half).reverse().map(row)} />
          </InstrumentPanel>
        </PanelPair>
      </ResearchChapter>

      <ResearchChapter id="carry" label="Who can carry it" measure={COVER} actions={<ChoiceControl analyticsId="credit_carry_sector" label="Sector" value={carrySector} onChange={setCarrySector} options={data.sectors} />}>
        <PanelPair inside wide="first">
          <InstrumentPanel title="Debt against profit" meta="Press a dot for its 5 years">
            <ScatterPath
              key={carrySector} ariaLabel="Years of operating profit owed and times profit covers interest" itemName="Company" chosen={heaviest?.key}
              x={{ label: 'Debt, times operating profit', unit: TIMES, middle: { value: data.middle.owed, label: 'Middle' } }} y={{ label: 'Profit, times interest', unit: TIMES, middle: { value: data.middle.covers, label: 'Middle' } }}
              corners={{ topLeft: 'Little debt, well covered', bottomRight: 'More debt, thin cover' }}
              items={carried.map((issuer) => {
                const last = issuer.carry[issuer.carry.length - 1]
                return { key: issuer.key, name: issuer.name, short: issuer.name.replace(/^Qa /, ''), href: issuer.href, x: last.owed, y: last.covers, standsOut: last.owed > 6.8 || last.covers > 15, trail: issuer.carry.slice(0, -1).map((step) => ({ date: step.date, x: step.owed, y: step.covers })) }
              })}
            />
          </InstrumentPanel>
          <InstrumentPanel title="Who owns the bonds" meta="Share of each fund">
            <ChoiceRow><ChoiceControl analyticsId="credit_owner" label="Company" listed value={ownerKey} onChange={setOwner} options={data.owners.map((item) => ({ key: item.key, label: item.name }))} /></ChoiceRow>
            <RankedBars ariaLabel={`Funds by weight in bonds of ${owner.name}`} unit={{ kind: 'percent', decimals: 2 }} rows={owner.rows} />
            {owner.href ? <p className={styles.under}><Link prefetch={false} href={owner.href} className={styles.link}>{owner.name} page</Link></p> : null}
          </InstrumentPanel>
        </PanelPair>
      </ResearchChapter>

      <ResearchChapter id="funds" label="Funds of these bonds" measure={EXTRA} actions={<ChoiceControl analyticsId="credit_funds" label="Quality" value={band} onChange={setBand} options={BANDS} />}>
        <InstrumentPanel title="What is inside">
          <FundRows ariaLabel="Funds that hold US corporate bonds" qualities={data.qualities} funds={data.funds.filter((fund) => band === 'all' || fund.band === band)} />
        </InstrumentPanel>
      </ResearchChapter>
    </InstrumentPage>
  )
}
