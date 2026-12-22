'use client'

import { useState } from 'react'
import Columns from '@/components/charts/Columns'
import DotRows from '@/components/charts/DotRows'
import { ChoiceControl, ChoiceRow } from '@/components/instruments/Choice'
import InstrumentPage from '@/components/instruments/InstrumentPage'
import PanelPair from '@/components/instruments/PanelPair'
import InstrumentPanel from '@/components/instruments/InstrumentPanel'
import RankedBars from '@/components/instruments/RankedBars'
import ResearchChapter from '@/components/stocks/research/ResearchChapter'
import type { CreditRefinancing as Data } from '@/lib/instruments/bonds'
import { formatInstrumentDate, formatInstrumentValue, formatSignedInstrumentValue } from '@/lib/instruments/format'
import { formatMonthTick } from '@/lib/format-date'
import type { InstrumentUnit } from '@/lib/instruments/view'
import { viewDefault, viewOptions, type ViewChoice } from '@/lib/view-params'
import styles from './Bonds.module.css'

const DOLLARS: InstrumentUnit = { kind: 'money-compact', currency: 'USD' }
const YIELD: InstrumentUnit = { kind: 'percent', decimals: 2 }
const DEBT = 'var(--accent)'
const COST = 'color-mix(in oklch, var(--accent) 55%, var(--up))'
const AHEAD = [{ key: '1', label: '1 year' }, { key: '2', label: '2 years' }, { key: '3', label: '3 years' }]

/** What companies must renew: how much and when, at what new cost, and whether lenders are open. */
export default function CreditRefinancing({ data, gradeView }: { data: Data; gradeView: ViewChoice }) {
  const [grade, setGrade] = useState(viewDefault(gradeView))
  const gradeName = gradeView.options.find((option) => option.value === grade)!.label
  const [sector, setSector] = useState('all')
  const [debts, setDebts] = useState('bonds')
  const years = data.due[sector][debts]
  const [year, setYear] = useState(years[1].key)
  const [costSector, setCostSector] = useState('all')
  const [ahead, setAhead] = useState('2')
  const [feltSector, setFeltSector] = useState('all')
  const [split, setSplit] = useState('grades')
  const [months, setMonths] = useState('12')
  const [firms, setFirms] = useState('large')

  const chosen = years.find((item) => item.key === year)!
  const felt = data.added[ahead].filter((row) => feltSector === 'all' || row.sector === feltSector).slice(0, 9)
  const issued = data.issuance.slice(-Number(months))
  const renewing = data.renewing[grade][costSector]

  return (
    <InstrumentPage
      lead={(
        <PanelPair inside wide="first">
          <InstrumentPanel title="Debt falling due" meta="US$, by year">
            <Columns
              ariaLabel="Corporate debt falling due by year" unit={DOLLARS} series={['Investment grade', 'High yield']} tickLabel="As seen a year ago" itemName="Year" written="totals" height="25rem" selected={year} onSelect={setYear}
              items={years.map((item) => ({ key: item.key, label: item.label, name: `Due in ${item.label}`, values: [item.amounts.investment, item.amounts['high-yield']], ...(item.before === null ? {} : { tick: item.before }) }))}
            />
            <ChoiceRow>
              <ChoiceControl analyticsId="credit_due_sector" label="Sector" value={sector} onChange={setSector} options={data.sectors} />
              <ChoiceControl analyticsId="credit_due_debts" label="Debts" value={debts} onChange={setDebts} options={[{ key: 'bonds', label: 'Bonds' }, { key: 'loans', label: 'Bonds and loans' }]} />
            </ChoiceRow>
          </InstrumentPanel>
          <InstrumentPanel title={`Due in ${chosen.label}`} meta={`Bonds, ${chosen.count} largest`}>
            <p className={styles.stat}><strong>{formatInstrumentValue(chosen.total, DOLLARS)}</strong> in all</p>
            <RankedBars ariaLabel={`Companies with bonds due in ${chosen.label}`} unit={DOLLARS} rows={chosen.companies} />
          </InstrumentPanel>
        </PanelPair>
      )}
    >
      <ResearchChapter id="cost" label="What renewing costs" measure={COST}>
        <PanelPair inside>
          <InstrumentPanel title="Old coupon, new yield" meta={`${gradeName}, by year due`}>
            <ChoiceRow>
              <ChoiceControl analyticsId="credit_cost_grade" label={gradeView.label} value={grade} onChange={setGrade} options={viewOptions(gradeView)} />
              <ChoiceControl analyticsId="credit_cost_sector" label="Sector" value={costSector} onChange={setCostSector} options={data.sectors} />
            </ChoiceRow>
            <DotRows
              ariaLabel="Coupon falling due and the yield of a new bond, by year" unit={YIELD} joined rowName="Year due" endName="Difference"
              legend={[{ look: 'ring', label: 'Coupon now' }, { look: 'measureDot', label: 'Yield of a new bond' }]}
              rows={renewing.map((item) => ({ key: item.year, label: item.year, end: formatSignedInstrumentValue(item.difference, { kind: 'points' }), marks: [{ key: 'coupon', label: 'Coupon now', value: item.coupon, look: 'ring' }, { key: 'now', label: 'Yield of a new bond', value: item.now, look: 'measureDot' }] }))}
            />
          </InstrumentPanel>
          <InstrumentPanel title="Who feels it most" meta="Added interest, share of profit" note="Renewed at each company's yield today. Operating profit of the last 12 months.">
            <ChoiceRow>
              <ChoiceControl analyticsId="credit_ahead" label="Due within" value={ahead} onChange={setAhead} options={AHEAD} />
              <ChoiceControl analyticsId="credit_felt_sector" label="Sector" value={feltSector} onChange={setFeltSector} options={data.sectors} />
            </ChoiceRow>
            <RankedBars ariaLabel="Added interest as a share of operating profit" unit={{ kind: 'percent' }} rows={felt.map((row) => ({ key: row.key, name: row.name, href: row.href, value: row.share, basis: `${formatInstrumentValue(row.due, DOLLARS)} due, pays ${formatInstrumentValue(row.coupon, YIELD)}` }))} />
          </InstrumentPanel>
        </PanelPair>
      </ResearchChapter>

      <ResearchChapter id="door" label="Are lenders open" measure={DEBT}>
        <PanelPair inside>
          <InstrumentPanel title="New bonds sold" meta="US$, by month" note="December so far.">
            <ChoiceRow>
              <ChoiceControl analyticsId="credit_split" label="Split" value={split} onChange={setSplit} options={[{ key: 'grades', label: 'By quality' }, { key: 'uses', label: 'By use' }]} />
              <ChoiceControl analyticsId="credit_months" label="Months" value={months} onChange={setMonths} options={[{ key: '12', label: '1 year' }, { key: '36', label: '3 years' }]} />
            </ChoiceRow>
            <Columns
              ariaLabel="New corporate bonds sold by month" unit={DOLLARS} series={split === 'grades' ? ['Investment grade', 'High yield'] : ['Renewing old debt', 'New money']} tickLabel="Usual month" itemName="Month" height="17rem"
              items={issued.map((item) => ({ key: item.month, label: formatMonthTick(item.month) ?? item.month, name: `${formatInstrumentDate(item.month)}${item.partial ? ', so far' : ''}`, values: item[split === 'grades' ? 'grades' : 'uses'], tick: item.usual }))}
            />
          </InstrumentPanel>
          <InstrumentPanel title="Banks tightening loans" meta="Net share, percent" measure={COST}>
            <ChoiceRow><ChoiceControl analyticsId="credit_firms" label="Borrowers" value={firms} onChange={setFirms} options={[{ key: 'large', label: 'Large firms' }, { key: 'small', label: 'Small firms' }]} /></ChoiceRow>
            <Columns
              ariaLabel={`Net share of banks tightening loans to ${firms} firms`} unit={{ kind: 'percent', decimals: 0 }} signed series={['Tighter minus easier']} itemName="Quarter" height="18.75rem"
              items={data.banks[firms].map((item) => ({ key: item.quarter, label: item.quarter.slice(0, 4), name: item.label, values: [item.net] }))}
            />
          </InstrumentPanel>
        </PanelPair>
      </ResearchChapter>
    </InstrumentPage>
  )
}
