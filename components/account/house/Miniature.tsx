import { cn } from '@/lib/utils'
import type { Theme } from '@/lib/theme'
import styles from './Miniature.module.css'

/** A line that goes up and down, and says nothing: the drawing has no scale, no name and no figures. */
const LINE = 'M13 184 L34 172 L55 176 L76 156 L97 161 L118 142 L139 150 L160 128 L181 135 L202 113 L223 122 L244 101 L265 108 L286 88 L307 93'

/**
 * A company page in small, in one theme's real colours: the site's own tokens under
 * `data-theme-preview`, its logo, its sky and node, one chart and the rows under it. Words are
 * bars; nothing is a value.
 */
export default function Miniature({ theme, className }: { theme: Theme; className?: string }) {
  return (
    <span className={cn(styles.sheet, className)} data-theme-preview={theme}>
      <svg viewBox="0 0 320 420" aria-hidden="true" focusable="false">
        <g className={styles.sky}>
          <path d="M22 46 L60 6 M22 46 L104 24 L148 4 M104 24 L170 40 L214 12 L262 34 L310 8 M170 40 L262 34 L286 60 M60 6 L104 24 M214 12 L238 0" />
          <circle cx="104" cy="24" r="2" /><circle cx="170" cy="40" r="1.6" /><circle cx="214" cy="12" r="2.2" /><circle cx="262" cy="34" r="1.6" /><circle cx="60" cy="6" r="1.4" />
        </g>
        <rect className={styles.field} x="112" y="10" width="112" height="15" rx="3" />
        <rect className={styles.press} x="286" y="10.5" width="21" height="14" rx="3" />
        <circle className={styles.node} cx="18" cy="49" r="5" />
        <rect className={styles.ink} x="31" y="44.5" width="74" height="9" rx="2.5" />
        <rect className={styles.field} x="112" y="43" width="24" height="12" rx="3" />
        <rect className={styles.ink} x="13" y="72" width="58" height="12" rx="3" />

        <path className={styles.rule} d="M13 119.5H307 M13 153.5H307" />
        <path className={styles.area} d={`${LINE} L307 206 L13 206 Z`} />
        <path className={styles.rule} d="M13 206.5H307" />
        <path className={styles.curve} d={LINE} />

        <rect className={styles.panel} x="13" y="224" width="294" height="172" rx="6" />
        {[246, 276, 306, 336, 366].map((y, index) => (
          <g key={y}>
            <rect className={styles.ink} x="28" y={y} width={[72, 92, 56, 84, 64][index]} height="6" rx="2.5" />
            <rect className={styles.quiet} x={[252, 240, 258, 246, 252][index]} y={y} width={[40, 52, 34, 46, 40][index]} height="6" rx="2.5" />
            {index < 4 ? <path className={styles.rule} d={`M28 ${y + 18}H292`} /> : null}
          </g>
        ))}
      </svg>
      <i className={styles.logo} />
    </span>
  )
}
