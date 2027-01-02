'use client'

import { Suspense, use } from 'react'
import StockDataExportButton from '@/components/stocks/StockDataExportButton'
import WatchlistButton from '@/components/WatchlistButton'
import type { Saved } from '@/lib/instruments/view'
import styles from './ListingActions.module.css'

type Listing = { ticker: string; name: string; /** The page's own address, to come back to. */ page: string; saved: Promise<Saved> }

const Star = ({ ticker, name, saved }: Listing) => {
  const { signedIn, initialInWatchlist, unavailable } = use(saved)
  return <WatchlistButton ticker={ticker} name={name} initialInWatchlist={initialInWatchlist} signedIn={signedIn} unavailable={unavailable} />
}

const Export = ({ ticker, page, saved, appearance }: Listing & { appearance?: 'row' }) =>
  <StockDataExportButton ticker={ticker} page={page} signedIn={use(saved).signedIn} appearance={appearance} />

/**
 * What a reader can do with a listing that trades, in the band of its page: take its figures to a spreadsheet and keep it on the
 * watchlist. Their place is kept until it is known whether the reader keeps it. On a phone the star stands beside the search and the
 * menu (`ListingStar`), and the export is a line of the menu (`ListingExportRow`).
 *
 * Usage: as the `actions` of a page's content, which `InstrumentBand` draws.
 */
export default function ListingActions(listing: Listing) {
  return <div className={styles.wide}><Suspense><Export {...listing} /><Star {...listing} /></Suspense></div>
}

export const ListingStar = (listing: Listing) => <div className={styles.phone}><Suspense><Star {...listing} /></Suspense></div>

export const ListingExportRow = (listing: Listing) => <Suspense><Export {...listing} appearance="row" /></Suspense>
