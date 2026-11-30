import { permanentRedirect } from 'next/navigation'

/** The alerts the reader receives are the Model Lab's (D3). */
export default function DashboardAlertsPage() {
  permanentRedirect('/models/alerts')
}
