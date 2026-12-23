'use client'

import { useState } from 'react'
import BrowserWindow from '../window/BrowserWindow'
import Title from './Title'
import { COMPANIES, pagesOf } from './companies'
import styles from './HomeWindows.module.css'

const NAMES = COMPANIES.map(({ name }) => name)

/** Asks for the other companies' pages as soon as a tab is about to be used, so none opens blank. */
function fetchPages() {
  const root = document.documentElement
  const chosen = root.dataset.theme ?? ['dark', 'light'].find((name) => root.classList.contains(name))
  const dark = chosen ? chosen === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches
  const phone = matchMedia('(max-width: 1099px)').matches
  for (const company of COMPANIES) new Image().src = pagesOf(company, phone)[dark ? 'dark' : 'light']
}

/** One company's debt and cash, with the others a tab away. The title follows the open tab. */
export default function OwesWindow() {
  const [open, setOpen] = useState<string>('Microsoft')
  const company = COMPANIES.find(({ name }) => name === open)!
  const address = `/stocks/${company.ticker}/fundamentals`
  const href = `${address}#cash-and-debt`
  const page = { address, href, alt: company.alt, fit: 'shrink', className: styles.window, tabs: { names: NAMES, open, onOpen: setOpen } } as const
  return (
    <div className={styles.owes} onPointerEnter={fetchPages} onFocus={fetchPages}>
      <Title href={href}>What {open} owes</Title>
      <div className={styles.wide}><BrowserWindow {...page} {...pagesOf(company)} width={762} height={767} /></div>
      <div className={styles.phone}><BrowserWindow {...page} {...pagesOf(company, true)} width={346} height={company.phone} /></div>
    </div>
  )
}
