'use client'

import { useEffect, useMemo, useRef } from 'react'
import Link from 'next/link'
import { useAuth, useClerk, useUser } from '@clerk/nextjs'
import { ArrowRight, ChevronDown } from 'lucide-react'
import HeaderAccountControl from '@/components/HeaderAccountControl'
import HeaderSearch from '@/components/HeaderSearch'
import HeaderMenuPanel from '@/components/header-menu/HeaderMenuPanel'
import HeaderMenuTrigger from '@/components/header-menu/HeaderMenuTrigger'
import {
  HeaderSearchField,
  HeaderSearchTrigger,
  openSearchFromTrigger,
} from '@/components/header-menu/HeaderSearchDisclosure'
import { HEADER_LINKS, HEADER_MENUS, accountMenu, type HeaderMenuData } from '@/components/header-menu/header-menus'
import { useHeaderDisclosure } from '@/components/header-menu/useHeaderDisclosure'
import { cn } from '@/lib/utils'
import { BRAND_NAME } from '@/components/marketing/site-config'
import VesconteMark from '@/components/brand/VesconteMark'
import { ATLAS_PICK_TICKER } from '@/lib/atlas-ticker-pick'

const PANEL_ID = 'site-header-menu'
const SEARCH_ID = 'site-header-search'
const SEARCH_KEY = 'search'

export default function HeaderBar({ isHome }: { isHome: boolean }) {
  const { isSignedIn } = useAuth()
  const { user } = useUser()
  const clerk = useClerk()
  const rowRef = useRef<HTMLDivElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)
  const barRef = useRef<HTMLDivElement>(null)
  const searchFieldRef = useRef<HTMLDivElement>(null)

  const menus = useMemo<HeaderMenuData[]>(() => {
    if (!isSignedIn) return HEADER_MENUS
    return [...HEADER_MENUS, accountMenu(user?.primaryEmailAddress?.emailAddress ?? user?.username ?? undefined)]
  }, [isSignedIn, user])

  const { openKey, displayed, toggle, close } = useHeaderDisclosure({ menus, rowRef, panelRef })
  const searchOpen = openKey === SEARCH_KEY
  const menuOpen = !!openKey && !searchOpen

  // Closing the search by any route (Cancel, outside tap, a menu) drops the
  // keyboard with it.
  useEffect(() => {
    if (searchOpen) return
    const active = document.activeElement
    if (active instanceof HTMLElement && searchFieldRef.current?.contains(active)) active.blur()
  }, [searchOpen])

  // A pick on the atlas stays on the page, so no navigation closes the compact search: close it here.
  useEffect(() => {
    const onPick = () => close()
    window.addEventListener(ATLAS_PICK_TICKER, onPick)
    return () => window.removeEventListener(ATLAS_PICK_TICKER, onPick)
  }, [close])

  function toggleSearch(trigger: HTMLButtonElement, viaKeyboard: boolean) {
    if (!searchOpen) openSearchFromTrigger(barRef.current, searchFieldRef.current, trigger)
    toggle(SEARCH_KEY, trigger, viaKeyboard)
  }

  return (
    <div
      ref={rowRef}
      data-site-header-row
      data-home={isHome ? '' : undefined}
      data-internal={!isHome ? '' : undefined}
      data-menu-open={menuOpen ? '' : undefined}
      data-search-open={searchOpen ? '' : undefined}
      className="site-header__row"
    >
      <div
        ref={barRef}
        className={cn(
          'site-header__bar flex items-center gap-4',
          !isHome && 'justify-between md:grid md:grid-cols-[1fr_auto_1fr]'
        )}
      >
        <Link
          prefetch={false}
          href="/"
          aria-label={BRAND_NAME}
          data-analytics-id="header_brand_home"
          className="site-header__brand inline-flex shrink-0 items-center pl-1 text-content-primary transition-opacity hover:opacity-80 md:justify-self-start"
        >
          <VesconteMark className="site-header__brand-mark" />
        </Link>

        {isHome ? (
          <div data-pill-search className="site-header__pill-search hidden md:block">
            {/* Condensed chrome — a short list reads as a shortcut, not a browser. */}
            <HeaderSearch className="w-full" maxSuggestions={3} placeholder="Search" />
          </div>
        ) : (
          <div
            data-header-search
            className="site-header__search hidden w-full min-w-0 max-w-[520px] md:block md:justify-self-center"
          >
            <HeaderSearch className="w-full" compactPlaceholder="Search tickers" />
          </div>
        )}

        <div
          className={cn(
            'flex shrink-0 items-center gap-1.5',
            'site-header__cluster md:justify-self-end'
          )}
        >
          <HeaderSearchTrigger expanded={searchOpen} controls={SEARCH_ID} onToggle={toggleSearch} />
          <nav data-analytics-surface="site_header" className="flex items-center">
            {HEADER_MENUS.map((m) => (
              <HeaderMenuTrigger
                key={m.key}
                expanded={openKey === m.key}
                controls={PANEL_ID}
                onToggle={(trigger, viaKeyboard) => toggle(m.key, trigger, viaKeyboard)}
                className="site-header__navlink site-nav__trigger"
              >
                {m.label}
                <ChevronDown className="site-nav__chev size-3.5" aria-hidden="true" />
              </HeaderMenuTrigger>
            ))}
            {HEADER_LINKS.map((link) => (
              <Link
                key={link.key}
                prefetch={false}
                href={link.href}
                // Already on the page, the click navigates nowhere: close any open menu here.
                onClick={() => close()}
                data-analytics-id={`header_nav_${link.key}`}
                className="site-header__navlink"
              >
                {link.label}
              </Link>
            ))}
          </nav>
          <HeaderAccountControl
            isHome={isHome}
            accountOpen={openKey === 'account'}
            controls={PANEL_ID}
            onToggleAccount={(trigger, viaKeyboard) => toggle('account', trigger, viaKeyboard)}
          />
        </div>

        <HeaderSearchField
          id={SEARCH_ID}
          open={searchOpen}
          fieldRef={searchFieldRef}
          onCancel={() => close()}
        />
      </div>

      <HeaderMenuPanel
        id={PANEL_ID}
        menu={displayed}
        open={menuOpen}
        panelRef={panelRef}
        onNavigate={() => close()}
        intro={
          displayed?.kind === 'account' ? (
            <div className="site-header__tile-actions">
              <button
                type="button"
                className="site-header__tile-view"
                onClick={() => {
                  close()
                  void clerk.openUserProfile()
                }}
              >
                Manage account
                <ArrowRight className="size-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                className="site-header__tile-signout"
                onClick={() => {
                  close()
                  void clerk.signOut()
                }}
              >
                Sign out
              </button>
            </div>
          ) : undefined
        }
      />
    </div>
  )
}
