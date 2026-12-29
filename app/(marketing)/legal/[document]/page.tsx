import type { Metadata } from 'next'
import { LegalDocumentPage, legalDocumentMetadata, legalParams, type LegalParams } from '@/components/legal/legal-pages'

// Only the documents that are open exist: any other address is a 404, decided at build time.
export const dynamicParams = false

export const generateStaticParams = () => legalParams('en')

export async function generateMetadata(props: LegalParams): Promise<Metadata> {
  const { title, ...rest } = await legalDocumentMetadata(props, 'en')
  return { title, ...rest }
}

export default function LegalPage(props: LegalParams) {
  return <LegalDocumentPage {...props} language="en" />
}
