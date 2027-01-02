import Tabs, { type TabItem } from '@/components/ui/Tabs'
import type { Chosen } from '@/lib/added-choice'
import { offersChoice } from '@/lib/choice'

/**
 * A Lab page's tab row (a run's Overview, Checks, Variants; the Feature Lab's Catalogue,
 * Sets), in the company page's style: ink labels, the current one on a 2px accent rail.
 * Each tab is an address, so the page stays server-rendered and the back button works.
 * With fewer than two tabs nothing renders (FV-29, `lib/choice.ts`).
 */
export default function LabTabs({ items, chooses = 'tab', activeKey, label, className }: { items: readonly (TabItem & { href: string })[]; /** What a tab chooses in the address. */ chooses?: Chosen; activeKey: string; label: string; className?: string }) {
  if (!offersChoice(items)) return null
  return <Tabs chooses={chooses} items={[...items]} activeKey={activeKey} label={label} variant="ticker" className={className} />
}
