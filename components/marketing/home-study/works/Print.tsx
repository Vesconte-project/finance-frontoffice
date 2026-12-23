import styles from './Print.module.css'

type Size = readonly [width: number, height: number]

/**
 * One of Louis Lafon's photographs, printed in the site's ink: a file for each theme and, where the
 * phone needs its own crop, one for that too. CSS alone picks the theme, and the hidden print is lazy
 * and display: none, so it stays on the server. Until a print arrives its place holds the ink's middle tone.
 */
export default function Print({ name, size, phone, alt, className }: { name: string; size: Size; phone?: Size; alt: string; className?: string }) {
  return (
    <div className={className ? `${styles.print} ${className}` : styles.print}>
      {(['light', 'dark'] as const).map((theme) => (
        <picture key={theme} className={styles[theme]}>
          {phone ? <source media="(max-width: 767px)" srcSet={`/home-study/works-${name}-phone-${theme}.webp`} width={phone[0]} height={phone[1]} /> : null}
          <img src={`/home-study/works-${name}-${theme}.webp`} width={size[0]} height={size[1]} alt={alt} loading="lazy" decoding="sync" />
        </picture>
      ))}
    </div>
  )
}
