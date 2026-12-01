// A page built to break every copy-lint rule, so the lint proves it can see them.
// Never rendered or imported.
import EmptyState from '@/components/ui/EmptyState'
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
