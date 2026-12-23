import type { Metadata } from 'next'
import { LegalHubPage, legalHubMetadata } from '@/components/legal/legal-pages'

export const metadata: Metadata = { title: 'Documentos legais', ...legalHubMetadata('pt') }

export default function LegalPage() {
  return <LegalHubPage language="pt" />
}
