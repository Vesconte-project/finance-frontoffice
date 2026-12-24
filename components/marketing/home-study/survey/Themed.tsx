import styles from './Themed.module.css'

/** One picture with a file for each theme. CSS alone picks one: the hidden one is display: none and lazy, so it stays on the server. */
export default function Themed({ name, type = 'webp', width, height, alt = '', className }: { name: string; type?: 'webp' | 'svg'; width: number; height: number; alt?: string; className?: string }) {
  return (['light', 'dark'] as const).map((theme) => (
    // eslint-disable-next-line @next/next/no-img-element -- already the exact file for the size shown; a second pass would soften it
    <img
      key={theme}
      src={`/home-study/${name}-${theme}.${type}`}
      width={width}
      height={height}
      alt={alt}
      loading="lazy"
      decoding="sync"
      className={className ? `${styles[theme]} ${className}` : styles[theme]}
    />
  ))
}
