import { heldHue, type FamilyHue } from '@/lib/model-lab/frame'
import { cn } from '@/lib/utils'

/**
 * A family's mark before a name (design-system.md, "Scoped exception — Model Lab family
 * hues"; FV-35): a ring or a dot in the family's hue, the name in ink. The hue is never
 * the only cue: when the visible name is not the family's (a model, a thesis), the family
 * is named for assistive technology and in the mark's tip. A family without a hue is
 * drawn in quiet ink, and so is one whose hue the screen does not hold (`held`, from
 * `screenHues`: at most three hues a screen, FV-35).
 */
export default function FamilyMark({
  family,
  children,
  shape = 'ring',
  tone,
  className,
  held,
}: {
  /** The family as the catalogue names it: "Momentum", "Volatility"… */
  family: string
  /** The name shown beside the mark; the family's own name when absent. */
  children?: React.ReactNode
  shape?: 'ring' | 'dot'
  /** A named pair's side (Compare, FV-35): A is ink, B is the accent; the family's hue is not used. */
  tone?: 'ink' | 'accent'
  className?: string
  /** The hues this screen draws (`screenHues`); a family outside them is drawn in ink. Omitted: its own hue. */
  held?: ReadonlySet<FamilyHue>
}) {
  const named = children !== undefined && children !== null
  const hue = heldHue(family, held)
  const color = tone === 'accent' ? 'var(--color-accent)' : tone === 'ink' ? 'var(--text)' : hue ? `var(--fam-${hue})` : 'var(--text-small)'
  return (
    <span className={cn('inline-flex min-w-0 items-center gap-2 text-content-primary', className)} data-family={tone ?? hue ?? 'ink'}>
      <span
        aria-hidden="true"
        title={family}
        className={cn('inline-block shrink-0 rounded-full', shape === 'ring' ? 'h-3 w-3 border-2' : 'h-2 w-2')}
        style={shape === 'ring' ? { borderColor: color } : { background: color }}
      />
      {named ? (
        <span className="min-w-0 truncate">
          <span className="sr-only">{family}: </span>
          {children}
        </span>
      ) : (
        <span className="min-w-0 truncate">{family}</span>
      )}
    </span>
  )
}
