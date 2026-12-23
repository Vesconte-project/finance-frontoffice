import styles from './Aerial.module.css'

/**
 * One photograph taken from straight above. There is a file for each theme and CSS alone picks one: the hidden
 * one is display: none and lazy, so it stays on the server. The place holds the picture's own dark until it arrives.
 */
export default function Aerial({ name, width, height, alt, className }: { name: string; width: number; height: number; alt: string; className?: string }) {
  return (
    <div className={className ? `${styles.aerial} ${className}` : styles.aerial}>
      {(['light', 'dark'] as const).map((theme) => (
        // eslint-disable-next-line @next/next/no-img-element -- already the exact file for the size shown; a second pass would soften it
        <img
          key={theme}
          src={`/home-study/above-${name}-${theme}.webp`}
          width={width}
          height={height}
          alt={alt}
          loading="lazy"
          decoding="sync"
          className={styles[theme]}
        />
      ))}
    </div>
  )
}
