import styles from './Themed.module.css'

/** One picture with a file for each theme. CSS alone picks one: the hidden one is display: none and lazy, so it stays on the server. */
export default function Themed({ file, narrow, type = 'avif', width, height, alt = '', className }: { file: string; narrow?: string; type?: 'avif' | 'svg'; width: number; height: number; alt?: string; className: string }) {
  return (['light', 'dark'] as const).map((theme) => (
    <picture key={theme} className={styles[theme]}>
      {narrow ? <source media="(max-width: 599px)" srcSet={`/home-study/${narrow}-${theme}.${type}`} /> : null}
      <img src={`/home-study/${file}-${theme}.${type}`} width={width} height={height} alt={alt} loading="lazy" decoding="async" className={className} />
    </picture>
  ))
}
