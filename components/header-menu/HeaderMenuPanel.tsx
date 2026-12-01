'use client'

import type { ReactNode, Ref } from 'react'
import Link from 'next/link'
import { ArrowRight, ChevronRight } from 'lucide-react'
import HeaderMenuGlyph from '@/components/header-menu/HeaderMenuGlyph'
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
          style={{
            ['--menu-tiles' as string]: String(menu.tiles.length),
            // Desktop pairs the tiles beside the intro; it spans every row.
            ['--menu-rows' as string]: String(Math.ceil(menu.tiles.length / 2)),
          }}
        >
          <HeaderMenuIntro eyebrow={menu.label} blurb={menu.blurb} identity={menu.identity}>
            {intro ?? <HeaderMenuViewLink href={menu.href} onNavigate={onNavigate} />}
          </HeaderMenuIntro>
          {menu.tiles.map((tile) => (
            <HeaderMenuTile key={tile.label} tile={tile} account={menu.kind === 'account'} onNavigate={onNavigate} />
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
        {identity ? <AccountIdentity identity={identity} /> : null}
        {blurb ? <p className="site-header__tile-blurb">{blurb}</p> : null}
      </div>
      {children}
    </div>
  )
}

/**
 * An email breaks before its @, never inside a word. A part still too long for
 * the card ends in an ellipsis; the full address stays in the text and title.
 */
function AccountIdentity({ identity }: { identity: string }) {
  const at = identity.lastIndexOf('@')
  const parts = at > 0 ? [identity.slice(0, at), identity.slice(at)] : [identity]
  return (
    <p className="site-header__tile-identity" data-account-identity="" title={identity}>
      {parts.map((part) => (
        <span key={part} className="site-header__tile-identity-part">
          {part}
        </span>
      ))}
    </p>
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

/**
 * One destination as a compact row on every width: its mark, its name and what
 * it holds, and a chevron.
 */
export function HeaderMenuTile({
  tile,
  account = false,
  onNavigate,
}: {
  tile: HeaderMenuTileData
  account?: boolean
  onNavigate: () => void
}) {
  // The label is the link's name; the line is its description.
  const descriptionId = `header-menu-tile-${tile.href.replace(/[^a-z0-9]+/gi, '-')}`
  return (
    <Link
      href={tile.href}
      onClick={onNavigate}
      className="site-header__tile"
      aria-label={tile.label}
      aria-describedby={descriptionId}
      data-menu-tile=""
      data-account-tile={account ? '' : undefined}
    >
      <HeaderMenuGlyph name={tile.glyph} />
      <span className="site-header__tile-copy">
        <span className="site-header__tile-label">{tile.label}</span>
        <span id={descriptionId} className="site-header__tile-description" data-tile-description="">
          {tile.description}
        </span>
      </span>
      <ChevronRight className="site-header__tile-chevron size-4" aria-hidden="true" />
    </Link>
  )
}
