'use client'

import { useState } from 'react'
import BrowserWindow from './BrowserWindow'

const COMPANIES = [
  { name: 'Apple', ticker: 'AAPL', file: 'aapl-sales-flow', alt: 'Apple’s sales of $479 billion in fiscal 2026 and what was left of them as net income, $132 billion.' },
  { name: 'Microsoft', ticker: 'MSFT', file: 'msft-sales-flow', alt: 'Microsoft’s sales of $332 billion in fiscal 2026 and what was left of them as net income, $134 billion.' },
  { name: 'Nvidia', ticker: 'NVDA', file: 'nvda-sales-flow', alt: 'Nvidia’s sales of $216 billion in fiscal 2026 and what was left of them as net income, $120 billion.' },
] as const

/** The parent a window with tabs needs: it holds the open company and hands over its address and page. */
export default function WindowTabsState() {
  const [open, setOpen] = useState<string>('Apple')
  const company = COMPANIES.find(({ name }) => name === open)!
  const address = `/stocks/${company.ticker}/financials`
  return (
    <BrowserWindow
      address={address}
      href={address}
      light={`/home-study/${company.file}-light.webp`}
      dark={`/home-study/${company.file}-dark.webp`}
      width={637}
      height={468}
      alt={company.alt}
      tabs={{ names: COMPANIES.map(({ name }) => name), open, onOpen: setOpen }}
    />
  )
}
