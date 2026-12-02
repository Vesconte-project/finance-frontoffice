import { permanentRedirect } from 'next/navigation'
import { ALERTS_PATH } from '@/lib/model-lab/ia'

/** The site inbox (D3); `/alerts` since the Model Lab IA shell (2026-12-02). */
export default function DashboardAlertsPage() {
  permanentRedirect(ALERTS_PATH)
}
