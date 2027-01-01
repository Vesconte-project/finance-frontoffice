import ChoiceLink from '@/components/ui/ChoiceLink'
import type { Chosen } from '@/lib/added-choice'
import { cn } from '@/lib/utils'

export type TabItem = {
  key: string
  label: string
  href?: string
  disabled?: boolean
}

/** `ticker`: the company page's tab row (StockResearchNav): ink labels, a 2px accent rail under the current one. */
type TabsVariant = 'pill' | 'underline' | 'ticker'

type TabsProps = {
  items: TabItem[]
  /** The names of the address that a tab with one chooses (`ChoiceLink`). */
  chooses: Chosen
  activeKey: string
  className?: string
  variant?: TabsVariant
  onChange?: (key: string) => void
  /** Names the navigation for assistive technology: "Account sections". */
  label?: string
}

function pillClass(active: boolean, disabled: boolean): string {
  if (disabled) {
    return 'cursor-not-allowed text-content-muted opacity-70'
  }

  if (active) {
    return 'border-[var(--accent-200)] bg-[var(--accent-50)] text-[var(--accent-700)]'
  }

  return 'border-transparent bg-surface-elevated text-content-secondary hover:bg-[var(--accent-50)] hover:text-[var(--accent-700)]'
}

function underlineClass(active: boolean, disabled: boolean): string {
  if (disabled) {
    return 'border-transparent cursor-not-allowed text-content-muted opacity-70'
  }

  if (active) {
    return 'border-[var(--color-accent)] font-semibold text-[var(--color-accent)]'
  }

  return 'border-transparent text-content-secondary hover:text-content-primary'
}

function tickerClass(active: boolean, disabled: boolean): string {
  if (disabled) {
    return 'border-transparent cursor-not-allowed text-content-muted opacity-70'
  }

  if (active) {
    return 'border-[var(--accent)] font-medium text-[var(--text)]'
  }

  return 'border-transparent font-medium text-content-secondary hover:text-[var(--text)]'
}

export default function Tabs({
  items,
  chooses,
  activeKey,
  className,
  variant = 'pill',
  onChange,
  label,
}: TabsProps) {
  const isUnderline = variant === 'underline'
  const isTicker = variant === 'ticker'

  return (
    <div className={cn(className)}>
      <nav
        aria-label={label}
        className={cn(
          'flex items-center overflow-x-auto whitespace-nowrap [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden',
          isTicker ? 'gap-[clamp(18px,1.75vw,28px)] border-b border-[var(--line)]' : isUnderline ? 'gap-6 border-b border-[var(--color-border-light)]' : 'gap-2'
        )}
      >
        {items.map((item) => {
          const active = item.key === activeKey
          const sharedClass = cn(
            'state-interactive inline-flex items-center text-label-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/45 focus-visible:ring-offset-2 focus-visible:ring-offset-page-bg',
            isTicker
              ? cn('min-h-12 border-b-2 px-px', tickerClass(active, Boolean(item.disabled)))
              : isUnderline
              ? cn('h-10 border-b-2 px-0.5', underlineClass(active, Boolean(item.disabled)))
              : cn('h-9 rounded-[var(--radius-pill)] border px-3', pillClass(active, Boolean(item.disabled)))
          )

          if (item.href && !item.disabled) {
            return (
              <ChoiceLink key={item.key} chooses={chooses} href={item.href} className={sharedClass} aria-current={active ? 'page' : undefined}>
                {item.label}
              </ChoiceLink>
            )
          }

          return (
            <button
              key={item.key}
              type="button"
              className={sharedClass}
              disabled={item.disabled}
              onClick={() => {
                if (item.disabled || !onChange) return
                onChange(item.key)
              }}
            >
              {item.label}
            </button>
          )
        })}
      </nav>
    </div>
  )
}
