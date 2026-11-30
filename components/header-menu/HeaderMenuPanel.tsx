'use client'

import type { ReactNode, Ref } from 'react'
import Link from 'next/link'
import { ArrowRight, ChevronRight } from 'lucide-react'
import type { HeaderMenuData, HeaderMenuTileData } from '@/components/header-menu/header-menus'

/**
 * The area a header menu expands into.
 *
 * Its layout follows the viewport in CSS alone: a row of tiles on desktop, a
 * two-column grid on tablets, and a vertical list on phones. Nothing here
 * branches on screen size, so every width renders the same menu.
 */
export default function HeaderMenuPanel({
  id,
  menu,
  open,
  panelRef,
  onNavigate,
  intro,
}: {
  id: string
  menu: HeaderMenuData | null
  open: boolean
  panelRef?: Ref<HTMLDivElement>
  onNavigate: () => void
  /** Replaces the intro's View link (the account menu's actions). */
  intro?: ReactNode
}) {
  return (
    <div
      id={id}
      ref={panelRef}
      className="site-header__dropdowns"
      data-lenis-prevent
      aria-hidden={!open}
      inert={!open ? true : undefined}
    >
      {menu ? (
        <div
          className="site-header__dropgrid"
          style={{ ['--menu-tiles' as string]: String(menu.tiles.length) }}
        >
          <HeaderMenuIntro eyebrow={menu.label} blurb={menu.blurb} identity={menu.identity}>
            {intro ?? <HeaderMenuViewLink href={menu.href} onNavigate={onNavigate} />}
          </HeaderMenuIntro>
          {menu.tiles.map((tile) => (
            <HeaderMenuTile key={tile.label} tile={tile} onNavigate={onNavigate} />
          ))}
        </div>
      ) : null}
    </div>
  )
}

export function HeaderMenuIntro({
  eyebrow,
  blurb,
  identity,
  children,
}: {
  eyebrow: string
  blurb?: string
  /** Who the account menu belongs to, in mono under the eyebrow. */
  identity?: string
  children: ReactNode
}) {
  return (
    <div className="site-header__tile site-header__tile--text">
      <div>
        <p className="site-header__tile-eyebrow">{eyebrow}</p>
        {identity ? <p className="site-header__tile-identity" data-account-identity="">{identity}</p> : null}
        {blurb ? <p className="site-header__tile-blurb">{blurb}</p> : null}
      </div>
      {children}
    </div>
  )
}

export function HeaderMenuViewLink({ href, onNavigate }: { href: string; onNavigate: () => void }) {
  return (
    <Link href={href} className="site-header__tile-view" onClick={onNavigate}>
      View
      <ArrowRight className="size-4" aria-hidden="true" />
    </Link>
  )
}

export function HeaderMenuTile({
  tile,
  onNavigate,
}: {
  tile: HeaderMenuTileData
  onNavigate: () => void
}) {
  // A described tile keeps the label as its name and the line as its description.
  const descriptionId = tile.description ? `header-menu-tile-${tile.href.replace(/[^a-z0-9]+/gi, '-')}` : undefined
  return (
    <Link
      href={tile.href}
      onClick={onNavigate}
      className="site-header__tile"
      aria-label={tile.description ? tile.label : undefined}
      aria-describedby={descriptionId}
      data-account-tile={tile.description ? '' : undefined}
    >
      <span className="site-header__tile-media" aria-hidden="true" />
      <span className="site-header__tile-copy">
        <span className="site-header__tile-label">{tile.label}</span>
        {tile.description ? (
          <span id={descriptionId} className="site-header__tile-description" data-tile-description="">
            {tile.description}
          </span>
        ) : null}
      </span>
      <ChevronRight className="site-header__tile-chevron size-4" aria-hidden="true" />
    </Link>
  )
}
