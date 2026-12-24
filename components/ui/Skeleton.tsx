import { cn } from '@/lib/utils'

type SkeletonProps = {
  className?: string
}

/**
 * A block waiting for its content. Its ink is mixed into whatever it stands on, so it shows
 * alike on the page and on a panel, in both themes. It holds still under reduced motion.
 */
export default function Skeleton({ className }: SkeletonProps) {
  return (
    <div
      className={cn(
        // The clear border is drawn under forced colours, where the fill is not.
        'animate-pulse rounded-[var(--radius-lg)] border border-transparent bg-[color-mix(in_srgb,var(--text)_10%,transparent)] motion-reduce:animate-none',
        className
      )}
    />
  )
}
