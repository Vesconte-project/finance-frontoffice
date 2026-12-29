import type { Metadata } from 'next'
import ProductPage from '@/components/marketing/ProductPage'

export const metadata: Metadata = {
  title: 'Product',
  description: 'What you can do in Vesconte: company pages, rankings, relationships and watchlists.',
}

export default function Product() {
  return <ProductPage />
}
