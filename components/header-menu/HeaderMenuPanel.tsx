'use client'

import { useLayoutEffect, useRef, type CSSProperties, type ReactNode, type RefObject } from 'react'
import Link from 'next/link'
import { ArrowRight, ChevronRight } from 'lucide-react'
import HeaderMenuGlyph from '@/components/header-menu/HeaderMenuGlyph'
import type { HeaderAvatar, HeaderMenuData, HeaderMenuTileData } from '@/components/header-menu/header-menus'
import type { MenuEntry, MenuStage } from '@/components/header-menu/menu-stage'

/**
 * The area a header menu expands into.
 *
 * Its layout follows the viewport in CSS alone: a row of tiles on desktop, a
 * two-column grid on tablets, and a vertical list on phones. Nothing here
 * branches on screen size, so every width renders the same menu.
 *
 * The panel is as tall as the menu in view, measured, so a menu of any length
 * fits and a switch between two menus resizes it smoothly. During a switch both
 * menus share one place: the leaving one rises and fades while the new one's
 * cards rise in after it (globals.css, "menu switch"). A new menu is data in
 * header-menus.ts and needs nothing here.
 */
export default function HeaderMenuPanel({
  id,
  stage,
  open,
  panelRef,
  onNavigate,
}: {
  id: string
  stage: MenuStage<HeaderMenuData>
  open: boolean
  panelRef: RefObject<HTMLDivElement | null>
  onNavigate: () => void
}) {
  const currentRef = useRef<HTMLDivElement>(null)
  const { current, leaving } = stage

  // Before paint, so the panel's height transition starts from where it is
  // toward the new menu's height, never from a stale one. The observer follows
  // later changes inside the menu (fonts, a resized window). On phones the
  // panel scrolls inside itself; each menu arrives at its top.
  useLayoutEffect(() => {
    const panel = panelRef.current
    const layer = currentRef.current
    if (!panel || !layer) return
    panel.scrollTop = 0
    const apply = () => panel.style.setProperty('--menu-height', `${layer.offsetHeight}px`)
    apply()
    const observer = new ResizeObserver(apply)
    observer.observe(layer)
    return () => observer.disconnect()
  }, [current?.id, panelRef])

  return (
    <div
      id={id}
      ref={panelRef}
      className="site-header__dropdowns"
      data-lenis-prevent
      data-switching={leaving ? '' : undefined}
      aria-hidden={!open}
      inert={!open ? true : undefined}
    >
      {leaving ? (
        <HeaderMenuLayer
          key={leaving.id}
          entry={leaving}
          role="leaving"
          onNavigate={onNavigate}
        />
      ) : null}
      {current ? (
        <HeaderMenuLayer
          key={current.id}
          entry={current}
          role="current"
          layerRef={currentRef}
          onNavigate={onNavigate}
        />
      ) : null}
    </div>
  )
}

/** One menu: its intro card and its destinations. */
function HeaderMenuLayer({
  entry,
  role,
  layerRef,
  onNavigate,
}: {
  entry: MenuEntry<HeaderMenuData>
  role: 'current' | 'leaving'
  layerRef?: RefObject<HTMLDivElement | null>
  onNavigate: () => void
}) {
  const { menu } = entry
  const leaving = role === 'leaving'
  const account = menu.kind === 'account'
  return (
    <div
      ref={layerRef}
      className="site-header__menu-layer"
      data-menu-layer={role}
      data-menu-key={menu.key}
      data-entry={entry.via}
      aria-hidden={leaving || undefined}
      inert={leaving || undefined}
    >
      <div
        className="site-header__dropgrid"
        style={{
          ['--menu-tiles' as string]: String(menu.tiles.length),
          // Desktop pairs the tiles beside the intro; it spans every row.
          ['--menu-rows' as string]: String(Math.ceil(menu.tiles.length / 2)),
        }}
      >
        <HeaderMenuIntro eyebrow={menu.label} blurb={menu.blurb} identity={menu.identity} order={0} account={account}>
          <HeaderMenuViewLink href={menu.href} label={menu.hrefLabel} onNavigate={onNavigate} />
          {/* Inside the card, so the grid's tiles count the same on every width. */}
          {account ? <HeaderAccountRow menu={menu} onNavigate={onNavigate} /> : null}
        </HeaderMenuIntro>
        {menu.tiles.map((tile, index) => (
          <HeaderMenuTile
            key={tile.label}
            tile={tile}
            menuKey={menu.key}
            order={index + 1}
            account={account}
            onNavigate={onNavigate}
          />
        ))}
      </div>
    </div>
  )
}

/** The card's place in the entrance cascade (globals.css, --menu-item). */
function cascade(order?: number): CSSProperties | undefined {
  return order === undefined ? undefined : ({ ['--menu-item' as string]: String(order) } as CSSProperties)
}

export function HeaderMenuIntro({
  eyebrow,
  blurb,
  identity,
  order,
  account = false,
  children,
}: {
  eyebrow: string
  blurb?: string
  /** Who the account menu belongs to, in mono under the eyebrow. */
  identity?: string
  /** Its place in the panel's entrance cascade. */
  order?: number
  /** The account card, which phones replace with HeaderAccountRow. */
  account?: boolean
  children: ReactNode
}) {
  return (
    <div
      className="site-header__tile site-header__tile--text"
      data-account-intro={account ? '' : undefined}
      style={cascade(order)}
    >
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

export function HeaderMenuViewLink({ href, label = 'View', onNavigate }: { href: string; label?: string; onNavigate: () => void }) {
  return (
    <Link href={href} className="site-header__tile-view" onClick={onNavigate}>
      {label}
      <ArrowRight className="size-4" aria-hidden="true" />
    </Link>
  )
}

/**
 * The account card on phones (founder, 2026-12-06): a row like the
 * destinations under it, led by the viewer's mark as the header trigger draws
 * it, with the address as its line. It sits inside the card, whose own content
 * phones hide; wider screens hide the row. CSS shows one or the other, so only
 * the visible one is read or focused.
 */
function HeaderAccountRow({ menu, onNavigate }: { menu: HeaderMenuData; onNavigate: () => void }) {
  // Named by its label, described by the address, as the destination rows are.
  const label = menu.hrefLabel ?? menu.label
  const descriptionId = `header-menu-${menu.key}-row-identity`
  return (
    <Link
      href={menu.href}
      onClick={onNavigate}
      className="site-header__tile site-header__account-row"
      data-account-row=""
      aria-label={label}
      aria-describedby={menu.identity ? descriptionId : undefined}
    >
      <span className="site-header__tile-glyph" aria-hidden="true">
        <AccountMark avatar={menu.avatar} />
      </span>
      <span className="site-header__tile-copy">
        <span className="site-header__tile-label">{label}</span>
        {menu.identity ? (
          <span id={descriptionId} className="site-header__tile-description site-header__account-row-identity" title={menu.identity}>
            {menu.identity}
          </span>
        ) : null}
      </span>
      <ChevronRight className="site-header__tile-chevron size-4" aria-hidden="true" />
    </Link>
  )
}

function AccountMark({ avatar }: { avatar?: HeaderAvatar }) {
  if (avatar?.imageUrl) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img className="site-header__account-row-photo" src={avatar.imageUrl} alt="" width={28} height={28} />
  }
  return <span className="site-header__account-row-initial">{avatar?.initial ?? ''}</span>
}

/**
 * One destination as a compact row on every width: its mark, its name and what
 * it holds, and a chevron.
 */
export function HeaderMenuTile({
  tile,
  menuKey,
  order,
  account = false,
  onNavigate,
}: {
  tile: HeaderMenuTileData
  /** The menu it belongs to: two menus share the panel during a switch, so ids carry it. */
  menuKey?: string
  /** Its place in the panel's entrance cascade. */
  order?: number
  account?: boolean
  onNavigate: () => void
}) {
  // The label is the link's name; the line is its description.
  const descriptionId = `header-menu-${menuKey ? `${menuKey}-` : ''}tile-${tile.href.replace(/[^a-z0-9]+/gi, '-')}`
  return (
    <Link
      href={tile.href}
      onClick={onNavigate}
      className="site-header__tile"
      aria-label={tile.label}
      aria-describedby={descriptionId}
      data-menu-tile=""
      data-account-tile={account ? '' : undefined}
      style={cascade(order)}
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
