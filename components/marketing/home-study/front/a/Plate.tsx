import themed from '../../one/apple/Themed.module.css'

/** One picture with a file for each theme and each of the two cuts. CSS alone picks the theme: the hidden one is display: none and lazy, so it stays on the server. */
export default function Plate({ file, type = 'avif', wide, narrow, alt = '', className, both }: { file: string; type?: 'avif' | 'svg'; wide: [number, number]; narrow: [number, number]; alt?: string; className?: string; both?: 'light' | 'dark' }) {
  return (both ? [both] : (['light', 'dark'] as const)).map((theme) => (
    <picture key={theme} className={both ? undefined : themed[theme]} style={both ? { display: 'contents' } : undefined}>
      <source media="(max-width: 1199px)" srcSet={`/home-study/${file}-narrow-${theme}.${type}`} width={narrow[0]} height={narrow[1]} />
      <img src={`/home-study/${file}-desk-${theme}.${type}`} width={wide[0]} height={wide[1]} alt={alt} loading="lazy" decoding="async" className={className} />
    </picture>
  ))
}
