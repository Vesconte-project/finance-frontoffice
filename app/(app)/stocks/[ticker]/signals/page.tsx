import Link from 'next/link'
import StatePrompt from '@/components/ui/StatePrompt'
import { buttonClass } from '@/components/ui/Button'

export default async function TickerSignalsPage({ params }: { params: Promise<{ ticker: string }> }) {
  const ticker = (await params).ticker.toUpperCase()
  return (
    <StatePrompt
      id="company.signals.unpublished"
      params={{ ticker }}
      actions={(copy) => (
        <Link prefetch={false} href={`/stocks/${encodeURIComponent(ticker)}`} className={buttonClass({ variant: 'primary', size: 'sm' })}>
          {copy.primary}
        </Link>
      )}
    />
  )
}
