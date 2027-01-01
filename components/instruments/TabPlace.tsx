import type { ReactNode } from 'react'
import TabFailed from '@/components/instruments/TabFailed'

/**
 * The place of a tab under the band: what fails in it stays in it. Usage: through `InstrumentFrame`.
 */
export default function TabPlace({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={className} data-arrival-part="content"><TabFailed>{children}</TabFailed></div>
}
