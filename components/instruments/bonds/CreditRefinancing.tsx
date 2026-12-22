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
import FilterChip from '@/components/ui/FilterChip'
import { useViewValue } from '@/hooks/useViewValue'
import type { CreditRefinancing as Data } from '@/lib/instruments/bonds'
import { formatInstrumentDate, formatInstrumentValue, formatSignedInstrumentValue } from '@/lib/instruments/format'
import { formatMonthTick } from '@/lib/format-date'
import type { InstrumentUnit } from '@/lib/instruments/view'
import { viewOptions, type ViewChoice } from '@/lib/view-params'
import styles from './Bonds.module.css'

const DOLLARS: InstrumentUnit = { kind: 'money-compact', currency: 'USD' }
const YIELD: InstrumentUnit = { kind: 'percent', decimals: 2 }
const DEBT = 'var(--accent)'
const COST = 'color-mix(in oklch, var(--accent) 55%, var(--up))'
const AHEAD = [{ key: '1', label: '1 year' }, { key: '2', label: '2 years' }, { key: '3', label: '3 years' }]

/** What companies must renew: how much and when, at what new cost, and whether lenders are open. */
export default function CreditRefinancing({ data, gradeView }: { data: Data; gradeView: ViewChoice }) {
  const [grade, setGrade] = useState(useViewValue(gradeView))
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
  const felt = data.added[ahead].filter((row) => feltSector === 'all' || row.sector === feltSector).slice(0, 10)
  const issued = data.issuance.slice(-Number(months))
  const renewing = data.renewing[grade][costSector]

  return (
    <InstrumentPage
      lead={(
        <InstrumentPanel title="Debt maturities" meta={debts === 'bonds' ? 'Bonds, US$ by year' : 'Bonds and loans, US$ by year'}>
          <Columns
            ariaLabel="Corporate debt falling due by year" unit={DOLLARS} series={['Safer companies', 'Riskier companies']} tickLabel="As seen a year ago" itemName="Year" written="totals" height="clamp(13rem, 8rem + 12vw, 20rem)" selected={year} onSelect={setYear}
            items={years.map((item) => ({ key: item.key, label: item.label, name: `Due in ${item.label}`, values: [item.amounts.investment, item.amounts['high-yield']], ...(item.before === null ? {} : { tick: item.before }) }))}
          />
          <ChoiceRow>
            <ChoiceControl analyticsId="credit_due_sector" label="Sector" value={sector} onChange={setSector} options={data.sectors} />
            <FilterChip label="Loans" active={debts === 'loans'} onClick={() => setDebts((shown) => (shown === 'bonds' ? 'loans' : 'bonds'))} analyticsId="credit_due_debts" />
          </ChoiceRow>
          {/* The answer to a press stands in the same card, right under what was pressed. */}
          <section className={styles.answer} aria-label={`Due in ${chosen.label}`} aria-live="polite">
            <h3 className={styles.answerTitle}>Due in {chosen.label}</h3>
            <p className={styles.stat}><strong>{formatInstrumentValue(chosen.covered.amount, DOLLARS)}</strong> of {formatInstrumentValue(chosen.total, DOLLARS)} is owed by companies we cover</p>
            <span className={styles.share} role="img" aria-label={`${chosen.covered.share}% of the whole`}><i style={{ width: `${chosen.covered.share}%` }} /></span>
            <p className={styles.under}>{chosen.companies.length < chosen.covered.companies ? `${chosen.companies.length} largest of ${chosen.covered.companies} companies` : 'Every company we cover'}, {debts === 'bonds' ? 'bonds' : 'bonds and loans'}</p>
            <RankedBars flows ariaLabel={`Covered companies with debt due in ${chosen.label}`} unit={DOLLARS} rows={chosen.companies} />
          </section>
        </InstrumentPanel>
      )}
    >
      <ResearchChapter id="cost" label="Refinancing cost" measure={COST}>
        <div className={styles.stack}>
          <InstrumentPanel title="Old and new rates" meta={`${gradeName}, by year due`}>
            <ChoiceRow>
              <ChoiceControl analyticsId="credit_cost_grade" label={gradeView.label} value={grade} onChange={setGrade} options={viewOptions(gradeView)} />
              <ChoiceControl analyticsId="credit_cost_sector" label="Sector" value={costSector} onChange={setCostSector} options={data.sectors} />
            </ChoiceRow>
            <DotRows
              ariaLabel="Rate paid on debt falling due and the rate of a new bond, by year" unit={YIELD} joined rowName="Year due" endName="Difference"
              legend={[{ look: 'ring', label: 'Rate paid now' }, { look: 'measureDot', label: 'Rate of a new bond' }]}
              rows={renewing.map((item) => ({ key: item.year, label: item.year, end: formatSignedInstrumentValue(item.difference, { kind: 'points' }), marks: [{ key: 'coupon', label: 'Rate paid now', value: item.coupon, look: 'ring' }, { key: 'now', label: 'Rate of a new bond', value: item.now, look: 'measureDot' }] }))}
            />
          </InstrumentPanel>
          <InstrumentPanel title="Added interest by company" meta="Percent of operating profit" note="Renewed at each company's yield today. Operating profit of the last 12 months.">
            <ChoiceRow>
              <ChoiceControl analyticsId="credit_ahead" label="Due date" value={ahead} onChange={setAhead} options={AHEAD} />
              <ChoiceControl analyticsId="credit_felt_sector" label="Sector" value={feltSector} onChange={setFeltSector} options={data.sectors} />
            </ChoiceRow>
            <RankedBars flows ariaLabel="Added interest as a share of operating profit" unit={{ kind: 'percent' }} rows={felt.map((row) => ({ key: row.key, name: row.name, href: row.href, value: row.share, basis: `${formatInstrumentValue(row.due, DOLLARS)} due, ${formatInstrumentValue(row.coupon, YIELD)} now, ${formatInstrumentValue(row.asked, YIELD)} new` }))} />
          </InstrumentPanel>
        </div>
      </ResearchChapter>

      <ResearchChapter id="door" label="New lending" measure={DEBT}>
        <PanelPair inside>
          <InstrumentPanel title="New bonds" meta="US$, by month" note="December so far.">
            <ChoiceRow>
              <ChoiceControl analyticsId="credit_split" label="Split" value={split} onChange={setSplit} options={[{ key: 'grades', label: 'By borrower' }, { key: 'uses', label: 'By use' }]} />
              <ChoiceControl analyticsId="credit_months" label="Months" value={months} onChange={setMonths} options={[{ key: '12', label: '1 year' }, { key: '36', label: '3 years' }]} />
            </ChoiceRow>
            <Columns
              ariaLabel="New corporate bonds sold by month" unit={DOLLARS} series={split === 'grades' ? ['Safer companies', 'Riskier companies'] : ['Renewing old debt', 'New money']} tickLabel="Usual month" itemName="Month" height="17rem"
              items={issued.map((item) => ({ key: item.month, label: formatMonthTick(item.month) ?? item.month, name: `${formatInstrumentDate(item.month)}${item.partial ? ', so far' : ''}`, values: item[split === 'grades' ? 'grades' : 'uses'], tick: item.usual }))}
            />
          </InstrumentPanel>
          <InstrumentPanel title="Bank lending standards" meta="Banks tightening minus easing, percent" measure={COST}>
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
