// A page built to break every copy-lint rule, so the lint proves it can see them.
// Never rendered or imported.
import EmptyState from '@/components/ui/EmptyState'
import Badge from '@/components/ui/Badge'
import PromptPanel from '@/components/ui/PromptPanel'

// The retired page header with a lede, by its tag name (the lint reads tags, not imports).
function PageHeader(props: { title: string; subtitle?: string }) {
  return <header>{props.title}</header>
}

export function UnpublishedPage() {
  return (
    <div>
      <h1>Signals and directional readings for every company</h1>
      <PageHeader title="Signals" subtitle="Each company read on five research dimensions." />
      <p>Signals are being rebuilt on the scorecard readings rather than being bolted onto the old screener.</p>
      <p>Sorry, something broke.</p>
      <p>Until it is worth reading, this page shows no numbers that the research team can confirm today, so the whole view stays empty for now. A later version will bring the rest of the readings back once they hold up under review, with dates and sources for each of them.</p>
      <EmptyState title="Watchlist is temporarily unavailable" />
      <button type="button">Open the rankings page now</button>
      <PromptPanel status="error" statusLabel="Error" title="Hand-written" actions={null} />
    </div>
  )
}

function Line(props: { period: string; value: string; className: string }) {
  return <p className={props.className}>{props.period}{props.value}</p>
}

// Months of a paid plan called free, each on its line and cut in a different way.
export const YEARLY = { lead: '2 months', rest: 'free' }
export const yearlyNote = (count: number) => `Pay yearly: ${count} free ${'months'}`
export const YEARLY_LABEL = 'Three months ' + 'for free'

export function YearlyOffer() {
  return <p>Pay yearly and get <strong>one month</strong> free.</p>
}

export const YearlyBreak = () => <p>Four months<br />free</p>
export const YearlySpace = () => <p>5 months&nbsp;free</p>
export const YearlyBadge = () => <p>6 months <Badge>free</Badge></p>
export const YearlyTerm = () => <dl><dt>7 months</dt><dd>free</dd></dl>
export const YearlyLine = () => <Line period="8 months" className="text-sm font-medium" value={'free'} />
export const YearlySwitch = ({ count }: { count: number }) => <p>9 months {count > 1 ? 'free' : 'paid'}</p>
export const YearlySometimes = ({ yearly }: { yearly: boolean }) => <p>10 months {yearly && 'free'}</p>
