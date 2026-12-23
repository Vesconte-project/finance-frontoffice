import type { Metadata } from 'next'
import { LegalHubPage, legalHubMetadata } from '@/components/legal/legal-pages'

export const metadata: Metadata = { title: 'Legal', ...legalHubMetadata('en') }

export default function LegalPage() {
  return <LegalHubPage language="en" />
}
