import { Fragment } from 'react'
import Answered from '@/components/instruments/Answered'
import SeriesChart from '@/components/charts/SeriesChart'
import Columns from '@/components/charts/Columns'
import { PayoutDays } from '@/components/instruments/fund/FundParts'
import { FigureRows } from '@/components/instruments/fund/FundFacts'
import InstrumentPage from '@/components/instruments/InstrumentPage'
import InstrumentPanel from '@/components/instruments/InstrumentPanel'
import SwitchPanel from '@/components/instruments/SwitchPanel'
import ResearchChapter, { LeadStat } from '@/components/stocks/research/ResearchChapter'
import BeingBuilt from '@/components/ui/BeingBuilt'
import { FUNDAMENTALS_MEASURES as MEASURE } from '@/components/stocks/fundamentals/measures'
import { formatInstrumentDate, formatInstrumentValue } from '@/lib/instruments/format'
import type { Answer } from '@/lib/instruments/answer'
import type { FundIncome } from '@/lib/instruments/fund'
import type { FundAbout } from '@/lib/instruments/fund-about'
import { BY_YEAR, chapter, type From, OpenYear } from '@/components/instruments/blocks/fund-chapter'

export function Income({ code, page, income, about }: From & { about: Promise<Answer<FundAbout>>; income: Promise<Answer<FundIncome | null>> }) {
  const paid = { id: 'distributions', label: 'Distributions' }, value = { id: 'capital', label: 'Value and payouts', measure: MEASURE.revenue }
  const capitalOf = ({ capital, currency }: FundIncome) => (capital ? (
    <SeriesChart ariaLabel="Value of one share, with and without payouts" headline="return" unit={{ kind: 'money', currency }} series={capital.series} ranges={capital.ranges} area={{ label: 'Collected', between: ['both', 'price'] }} height="17rem" />
  ) : null)
  return (
    <InstrumentPage
      lead={(
        <Answered answer={income} name={`${code} payouts`} ticker={code} page={page} minHeight="28rem">
          {(data) => (!data ? <InstrumentPanel title="Payouts by year"><p>No payouts of {code} are known.</p></InstrumentPanel>
            : data.yearly ? <PayoutsByYear {...data} yearly={data.yearly} />
              : <InstrumentPanel title={value.label} note={data.until && <Until date={data.until} />}>{capitalOf(data)}</InstrumentPanel>)}
        </Answered>
      )}
    >
      <Answered answer={income} name={value.label} ticker={code} page={page} first={income} around={() => null}>
        {(data) => (data?.yearly && data.capital ? <ResearchChapter {...value}><InstrumentPanel>{capitalOf(data)}</InstrumentPanel></ResearchChapter> : null)}
      </Answered>
      <Answered answer={about} name={paid.label} ticker={code} page={page} first={income} minHeight="8rem" around={chapter(paid)}>
        {({ distributions }) => <ResearchChapter {...paid}>{distributions.length ? <FigureRows figures={distributions} /> : <BeingBuilt>The fund’s distribution figures are being added.</BeingBuilt>}</ResearchChapter>}
      </Answered>
      <PayoutDays code={code} page={page} />
    </InstrumentPage>
  )
}

/** The prices of the next day show a payout that has not come yet. */
const Until = ({ date }: { date: string }) => <>These figures end on <time dateTime={date}>{formatInstrumentDate(date)}</time>, before a payout that is not confirmed yet. </>

function PayoutsByYear({ currency, until, yearly: { lead, sizes, series, open, unsaid } }: Pick<FundIncome, 'currency' | 'until'> & { yearly: NonNullable<FundIncome['yearly']> }) {
  const unit = { kind: 'money', currency } as const
  const note = [
    until ? <Until key="until" date={until} /> : open ? <OpenYear key="open" {...open} /> : null,
    unsaid.length ? `Payouts of ${new Intl.ListFormat('en').format(unsaid.map(String))} are not confirmed. ` : null,
    'A payout counts on the first day the share trades without it.',
  ]
  return (
    <SwitchPanel
      title="Payouts by year" measure={MEASURE.dividends} lead note={note}
      choices={[{ key: 'for', label: 'Basis', options: sizes }]}
      views={Object.fromEntries(sizes.map(({ key, columns }) => [key, (
        <Fragment key={key}>
          {lead ? <LeadStat value={formatInstrumentValue(lead.share, unit)} context={`a share in ${lead.year}`} /> : null}
          <Columns ariaLabel="Payouts by year" itemName="Year" unit={unit} series={series} items={columns} totalLabel="Total" height={BY_YEAR} history />
        </Fragment>
      )]))}
    />
  )
}
