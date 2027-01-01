import Link from 'next/link'
import { companyHref } from '@/lib/instruments/href'

export default function ResearchOverviewLink({ ticker }: { ticker: string }) {
  return <Link prefetch={false} href={companyHref(ticker)} className="action-link inline-flex">Back to overview →</Link>
}
