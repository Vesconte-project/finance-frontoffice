import { CalendarCheck2, ChartNoAxesColumn, Percent, ShieldCheck, Sprout, Tag, TrendingUp, Umbrella, Zap, type LucideIcon } from 'lucide-react'
import type { PromptMeasure } from '@/components/ui/PromptPanel'
import { PICK_READING_CONTENT, type PickReadingKey } from '@/lib/picks-content'

/** One picture per measure, the same over its column and in its star. */
const ICONS: Record<string, LucideIcon> = {
  health: ShieldCheck,
  value: Tag,
  potential: Sprout,
  yield: Percent,
  coverage: Umbrella,
  record: CalendarCheck2,
  trend: TrendingUp,
  momentum: Zap,
  participation: ChartNoAxesColumn,
}

export function measureIcon(key: string): LucideIcon {
  return ICONS[key] ?? Tag
}

/** A ranking's measures as the locked panel draws them. */
export function promptMeasures(reading: PickReadingKey): PromptMeasure[] {
  return PICK_READING_CONTENT[reading].measures.map((measure) => ({
    label: measure.short,
    weight: measure.weight,
    icon: measureIcon(measure.key),
  }))
}
