import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { LegalHubPage, legalHubMetadata, legalHubOpen } from '@/components/legal/legal-pages'

// Closed, the address is a 404 like any other, so the tab does not name the page either.
export function generateMetadata(): Metadata {
  if (!legalHubOpen('pt')) notFound()
  return { title: 'Documentos legais', ...legalHubMetadata('pt') }
}

export default function LegalPage() {
  return <LegalHubPage language="pt" />
}
