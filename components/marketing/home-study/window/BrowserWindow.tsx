import Image from 'next/image'
import Link from 'next/link'
import { useId, type CSSProperties, type KeyboardEvent, type ReactNode } from 'react'
import { offersChoice } from '@/lib/choice'
import styles from './BrowserWindow.module.css'

/*
 * A page of the site, or one of its sources, shown in a browser window.
 *
 *   <BrowserWindow
 *     address="/stocks/AAPL/fundamentals"
 *     href="/stocks/AAPL/fundamentals"
 *     light="/home-study/….webp" dark="/home-study/….webp"
 *     width={1440} height={757} alt="…"
 *   />
 *
 * - `address` is a real path of the site, or a source such as "sec.gov/Archives/…". Its last part is in
 *   ink; when room is short the middle gives way first, so the site and the last part stay whole.
 * - `width` and `height` are the size the page is shown at, in CSS pixels: half the pixels of a 2x file.
 *   The window fills its parent up to that width.
 * - In less room the page keeps its size and is cut at the right and the bottom. How much of its height
 *   shows is the parent's to set, in CSS: `--window-cut: 640px`. fit="shrink" scales the page instead.
 * - `href` makes the whole window one link, named by `alt`. Then `children` hold no links of their own.
 * - `tabs` belong to a client parent, which holds the open one and passes the address and page that go with it.
 * - `children` stand in for the picture, laid out at `width`; `alt` then names them.
 *
 * The two pictures follow the site's theme in CSS alone. The hidden one is display: none and lazy, so
 * the browser leaves it on the server until the theme changes.
 */

const SITE = 'vesconte.com'

export type BrowserWindowTabs = {
  /** The tabs in order, each a company's name. */
  names: readonly string[]
  open: string
  onOpen: (name: string) => void
  /** What the tabs are, for screen readers. */
  label?: string
}

type Page =
  | { light: string; dark: string; children?: never }
  | { children: ReactNode; light?: never; dark?: never }

export type BrowserWindowProps = Page & {
  address: string
  width: number
  height: number
  alt: string
  fit?: 'cut' | 'shrink'
  href?: string
  tabs?: BrowserWindowTabs
  className?: string
}

function Address({ value }: { value: string }) {
  const full = value.startsWith('/') ? `${SITE}${value}` : value.replace(/^https?:\/\/(www\.)?/, '')
  const [, path, query] = /^([^?#]*)(.*)$/.exec(full)!
  const parts = path!.split('/').filter(Boolean)
  const last = parts.pop()
  const [site, ...middle] = parts
  return (
    <p className={styles.address} translate="no">
      {site ? <span>{site}</span> : null}
      {middle.length ? <span className={styles.gives}>/{middle.join('/')}</span> : null}
      {site ? <span>/</span> : null}
      <span className={styles.last}>{last}</span>
      {query ? <span className={styles.gives}>{query}</span> : null}
    </p>
  )
}

function Tabs({ names, open, onOpen, label = 'Companies', id }: BrowserWindowTabs & { id: string }) {
  function move(event: KeyboardEvent<HTMLButtonElement>, at: number) {
    const to = { ArrowRight: at + 1, ArrowLeft: at - 1, Home: 0, End: names.length - 1 }[event.key]
    if (to === undefined) return
    event.preventDefault()
    const next = (to + names.length) % names.length
    event.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>('[role="tab"]')[next]?.focus()
    onOpen(names[next]!)
  }

  return (
    <div className={styles.tabs} role="tablist" aria-label={label}>
      {names.map((name, at) => (
        <button
          key={name}
          type="button"
          role="tab"
          id={`${id}-tab-${at}`}
          aria-selected={name === open}
          aria-controls={`${id}-page`}
          tabIndex={name === open ? 0 : -1}
          className={styles.tab}
          onClick={() => onOpen(name)}
          onKeyDown={(event) => move(event, at)}
        >
          <span className={styles.name}>{name}</span>
          {name === open ? <span className={styles.foot} aria-hidden="true" /> : null}
        </button>
      ))}
    </div>
  )
}

export default function BrowserWindow({ address, light, dark, children, width, height, alt, fit = 'cut', href, tabs: given, className }: BrowserWindowProps) {
  const id = useId()
  const tabs = given && offersChoice(given.names) ? given : undefined
  const picture = { width, height, unoptimized: true }
  const page = (
    <div className={styles.sheet}>
      {light && dark ? (
        <>
          {/* The files are already the exact pixels of the page at 2x; a second pass would soften its text. */}
          <Image {...picture} alt={alt} src={light} className={styles.inLight} />
          <Image {...picture} alt={alt} src={dark} className={styles.inDark} />
        </>
      ) : children}
    </div>
  )
  const named = children ? { 'aria-label': alt } : {}
  const link = href ? { className: styles.link, ...named } : null

  return (
    <div
      className={className ? `${styles.window} ${className}` : styles.window}
      data-fit={fit}
      style={{ '--page-width': `${width}px`, '--page-height': `${height}px`, '--page-ratio': height / width } as CSSProperties}
    >
      <div className={styles.bar} data-tabbed={tabs ? '' : undefined}>
        <span className={styles.dots} aria-hidden="true"><i /><i /><i /></span>
        {tabs ? <Tabs {...tabs} id={id} /> : null}
        <Address value={address} />
      </div>
      <div
        className={styles.page}
        {...(tabs
          ? { id: `${id}-page`, role: 'tabpanel', 'aria-labelledby': `${id}-tab-${tabs.names.indexOf(tabs.open)}` }
          : children && !href ? { role: 'group', ...named } : {})}
      >
        {!link ? page : /^https?:/.test(href!) ? <a href={href} {...link}>{page}</a> : <Link href={href!} prefetch={false} {...link}>{page}</Link>}
      </div>
    </div>
  )
}
