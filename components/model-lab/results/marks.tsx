import { GLYPH_CHAR, GLYPH_WORD, type Glyph } from '@/lib/model-lab/results-view'
import { cn } from '@/lib/utils'

/*
 * The small marks the round-3 result boards draw (RunReport, RunReport-Checks, RunSet,
 * Compare): the four check glyphs in ink, the kept ring in the accent, and the bars. Ink and
 * the up/down hues only for signed numbers; a family hue only on a chart mark (FV-35).
 */

/** One check glyph (✓ – × ○), ink only, its word for assistive technology. */
export function GlyphMark({ glyph, className }: { glyph: Glyph; className?: string }) {
  return (
    <span role="img" aria-label={GLYPH_WORD[glyph]} data-glyph={glyph} className={cn('inline-flex w-4 shrink-0 items-center justify-center font-mono text-[13px] leading-none', glyph === 'not_run' || glyph === 'measured' || glyph === 'does_not_apply' ? 'text-content-muted' : 'text-content-primary', className)}>
      {glyph === 'unclear' ? <span aria-hidden="true" className="block h-[1.5px] w-2 bg-current" /> : GLYPH_CHAR[glyph]}
    </span>
  )
}

/** The board's key: ✓ Holds · – Unclear · × Does not hold · ○ Not run. */
export function GlyphKey({ className }: { className?: string }) {
  const keys: Glyph[] = ['holds', 'unclear', 'does_not_hold', 'not_run']
  return (
    <ul aria-label="Key to the check marks" className={cn('flex flex-wrap items-center gap-x-5 gap-y-1 text-caption text-content-secondary', className)} data-glyph-key="">
      {keys.map((g) => (
        <li key={g} className="inline-flex items-center gap-1.5"><GlyphMark glyph={g} />{GLYPH_WORD[g]}</li>
      ))}
    </ul>
  )
}

/** The kept mark: a ring in the accent, as on every board ("○ Kept"). */
export function KeptRing({ size = 10, className }: { size?: number; className?: string }) {
  return <span aria-hidden="true" className={cn('inline-block shrink-0 rounded-full border-2 border-[var(--accent)]', className)} style={{ width: size, height: size }} />
}

/** A tone class for a signed served number (red only for a loss, with its sign). */
export const toneClass = (tone: 'up' | 'down' | 'flat') => (tone === 'up' ? 'text-[var(--up)]' : tone === 'down' ? 'text-[var(--down)]' : 'text-content-primary')

/** A bar from zero on a scale from 0 to `max` (a share of the track), in a given colour. */
export function ZeroBar({ value, max, color, width = 220, height = 10 }: { value: number; max: number; color: string; width?: number | string; height?: number }) {
  const share = max > 0 ? Math.max(0, Math.min(1, Math.abs(value) / max)) : 0
  return (
    <span aria-hidden="true" className="relative block border-b border-[var(--line-soft,var(--line))]" style={{ width, height }}>
      <span className="absolute left-0 top-0 rounded-[1px]" style={{ height, width: `${share * 100}%`, background: color }} />
    </span>
  )
}

/** A signed bar on a symmetric scale (−scale to +scale) around a zero line: green ahead, red behind. */
export function SignedBar({ value, scale, className }: { value: number; scale: number; className?: string }) {
  const share = Math.min(1, Math.abs(value) / scale) * 50
  return (
    <span aria-hidden="true" className={cn('relative block h-2.5 w-full', className)} data-signed-bar="">
      <span className="absolute inset-y-[-3px] left-1/2 border-l border-[var(--line-strong)]" />
      <span
        className="absolute top-0 h-2.5 rounded-[1px]"
        style={{ width: `${share}%`, left: value >= 0 ? '50%' : `${50 - share}%`, background: value >= 0 ? 'var(--up)' : 'var(--down)' }}
      />
    </span>
  )
}
