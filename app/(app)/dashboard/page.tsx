import { permanentRedirect } from 'next/navigation'

/** There is one Today, the market menu; the reader's own area opens on the watchlist (D2). */
export default function DashboardIndexPage() {
  permanentRedirect('/dashboard/watchlist')
}
