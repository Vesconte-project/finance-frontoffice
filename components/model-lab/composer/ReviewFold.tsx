import type { ButtonHTMLAttributes, ReactNode } from 'react'
import { cn } from '@/lib/utils'

/** Review's words that act: Edit, Show all, Details. */
export const TEXT_BUTTON = 'min-h-6 cursor-pointer text-sm text-content-primary underline decoration-[var(--line-strong)] underline-offset-4 focus-visible:outline-2 focus-visible:outline-[var(--accent)]'

const LINE = 'flex min-h-11 w-full cursor-pointer items-center justify-between gap-3 rounded-md border border-[var(--line)] px-4 text-sm text-content-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]'

type FoldLineProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'value' | 'type' | 'className'> & {
  label: string
  /** What the block holds, read while it is closed. */
  value?: ReactNode
  figure?: boolean
  open: boolean
  controls: string
  phoneOnly?: boolean
}

/** Review: one line that opens the block under it and names what it holds; on a phone alone, or at every width. */
export function FoldLine({ label, value, figure = false, open, controls, phoneOnly = false, ...rest }: FoldLineProps) {
  return (
    <button type="button" aria-expanded={open} aria-controls={controls} className={cn(LINE, phoneOnly && 'md:hidden')} {...rest}>
      <span className="font-medium">{label}</span>
      <span className={figure ? 'font-mono tabular-nums text-content-muted' : 'text-content-muted'}>{open ? 'Hide' : value}</span>
    </button>
  )
}
