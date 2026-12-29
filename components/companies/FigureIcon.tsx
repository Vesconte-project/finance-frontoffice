import { Building2, ChartPie, Diff, Divide, HandCoins, Percent, ReceiptText, ShoppingBasket, type LucideIcon } from 'lucide-react'
import type { FigureKey } from '@/lib/companies/contract'
import { cn } from '@/lib/utils'
import styles from './Figures.module.css'

/** What is measured, never whether more of it is good. */
const ICONS: Record<FigureKey, LucideIcon> = {
  dividendYield: Percent,
  earningsGrowth: Diff,
  marketCap: Building2,
  netMargin: ChartPie,
  payoutRatio: HandCoins,
  priceToEarnings: Divide,
  priceToSales: ReceiptText,
  revenueGrowth: ShoppingBasket,
}

export default function FigureIcon({ figure, className }: { figure: FigureKey; className?: string }) {
  const Icon = ICONS[figure]
  return <Icon className={cn(styles.icon, className)} aria-hidden="true" />
}
