import Link from 'next/link'
import { Check } from 'lucide-react'
import { cn } from '@/lib/utils'

export type RailStep = Readonly<{
  key: string
  label: string
  /** What the reader chose at this step, in a few words; absent until there is a choice. */
  value?: string | null
  /** A step reached by address. Without it the step is a button that calls `onSelect`. */
  href?: string
}>

/**
 * The left rail of the round-1 stepper (FV-35: steps instead of one long page). Each step
 * shows its number, its name and what was chosen; a step before the current one shows a
 * tick. The current step carries `aria-current="step"`. Every step is a link or a native
 * button, so Tab reaches each one and Enter or Space opens it. On narrow screens the rail
 * becomes one row that scrolls sideways and drops the chosen values.
 *
 * `onSelect` is a function, so a rail of buttons lives inside a client component (the
 * composer); a server page passes `href` on every step.
 */
export default function StepRail({
  steps,
  current,
  onSelect,
  label = 'Steps',
  className,
}: {
  steps: readonly RailStep[]
  current: string
  onSelect?: (key: string) => void
  label?: string
  className?: string
}) {
  const at = steps.findIndex((s) => s.key === current)
  return (
    <nav aria-label={label} className={cn('min-w-0', className)}>
      <ol className="flex gap-1 overflow-x-auto [scrollbar-width:none] lg:flex-col lg:gap-0.5 lg:overflow-visible [&::-webkit-scrollbar]:hidden">
        {steps.map((step, i) => {
          const isCurrent = i === at
          const done = at >= 0 && i < at
          const inner = (
            <>
              <span
                aria-hidden="true"
                className={cn(
                  'inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full border font-mono text-xs tabular-nums',
                  isCurrent
                    ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--bg)]'
                    : done
                      ? 'border-[var(--line)] bg-[var(--line-soft)] text-content-primary'
                      : 'border-[var(--line)] text-content-primary'
                )}
              >
                {done ? <Check className="h-3 w-3" strokeWidth={2.5} /> : i + 1}
              </span>
              <span className="flex min-w-0 flex-col">
                <span className={cn('text-sm text-content-primary', isCurrent && 'font-medium')}>{step.label}</span>
                {step.value ? <span className="hidden max-w-44 truncate font-mono text-xs text-[var(--text-small)] lg:block">{step.value}</span> : null}
              </span>
              {done ? <span className="sr-only">, done</span> : null}
            </>
          )
          const rowClass = cn(
            'flex min-h-11 w-full items-center gap-3 whitespace-nowrap rounded-md border px-3 py-2 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]',
            isCurrent ? 'border-[var(--line)] bg-[var(--surface)]' : 'border-transparent hover:bg-[var(--surface-soft)]'
          )
          return (
            <li key={step.key} className="shrink-0 lg:shrink">
              {step.href ? (
                <Link href={step.href} aria-current={isCurrent ? 'step' : undefined} className={rowClass}>
                  {inner}
                </Link>
              ) : (
                <button type="button" aria-current={isCurrent ? 'step' : undefined} className={rowClass} onClick={onSelect ? () => onSelect(step.key) : undefined} disabled={!onSelect}>
                  {inner}
                </button>
              )}
            </li>
          )
        })}
      </ol>
    </nav>
  )
}
