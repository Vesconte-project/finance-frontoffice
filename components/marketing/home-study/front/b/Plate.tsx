import styles from './Plate.module.css'

type Props = {
  /** The file up to its cut, in public/home-study. */
  file: string
  wide: string
  /** The cut for phones, when it has one of its own. */
  narrow?: string
  /** Where that one is used, if not on phones alone. */
  until?: string
  size: readonly [number, number]
  className?: string
  /** One theme only, whatever the reader's is. */
  only?: 'light' | 'dark'
}

/** A drawing, with a file for each theme: the other one is not shown, and stays on the server. */
export default function Plate({ file, wide, narrow, until = 'screen and (max-width: 480px)', size: [width, height], className, only }: Props) {
  return (
    <div className={className} aria-hidden="true">
      {(only ? [only] as const : ['light', 'dark'] as const).map((theme) => (
        <picture key={theme} className={only ? undefined : styles[theme]}>
          {narrow ? <source media={until} srcSet={`/home-study/${file}-${narrow}-${theme}.avif`} /> : null}
          <img src={`/home-study/${file}-${wide}-${theme}.avif`} width={width} height={height} alt="" loading="lazy" decoding="async" />
        </picture>
      ))}
    </div>
  )
}
