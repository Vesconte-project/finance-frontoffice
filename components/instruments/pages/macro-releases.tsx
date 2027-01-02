import { Releases } from '@/components/instruments/tabs/macro'
import type { MacroTab } from '@/lib/instruments/indicator'
import { indicatorReleases, indicatorStudy } from '@/lib/instruments/indicator-source'

export default async function MacroReleases({ id, on, ...at }: MacroTab) {
  return <Releases {...at} study={indicatorStudy(id, on)} releases={indicatorReleases(id, on)} />
}
