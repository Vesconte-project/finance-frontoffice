import { getImageProps } from 'next/image'
import styles from './Plate.module.css'

type File = { name: string; width: number; height: number }

type PlateProps = File & {
  /** Another cut of the picture for less room: up to 767px, or up to the width given. */
  narrow?: File & { upTo?: number }
  alt: string
  className?: string
}

const source = (name: string, theme: string) => `/home-study/${name}-${theme}.webp`

/**
 * A sheet from an old atlas, or a page of a filing. `name` stands for two files in public/home-study,
 * the -light and the -dark one: the charts turn to gold on navy, and paper is dimmed.
 */
export default function Plate({ name, width, height, narrow, alt, className }: PlateProps) {
  return (
    <div className={className ? `${styles.plate} ${className}` : styles.plate}>
      {(['light', 'dark'] as const).map((theme) => {
        // The files are already cut to the pixels they are shown at. The theme not in use is display: none, so it is never fetched.
        const { props } = getImageProps({ alt, unoptimized: true, src: source(name, theme), width, height })
        return (
          <picture key={theme} className={theme === 'light' ? styles.inLight : styles.inDark}>
            {narrow ? <source media={`(max-width: ${narrow.upTo ?? 767}px)`} srcSet={source(narrow.name, theme)} width={narrow.width} height={narrow.height} /> : null}
            <img {...props} alt={alt} />
          </picture>
        )
      })}
    </div>
  )
}
