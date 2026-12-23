'use client'

import type { FocusEvent } from 'react'
import { useScrollRuntime } from '@/components/motion/ScrollRuntime'
import TapToActivateField from '@/components/search/TapToActivateField'
import TickerSearchCombobox from '@/components/search/TickerSearchCombobox'
import { withDisplayCurrency } from '@/lib/display-currency'
import { cn } from '@/lib/utils'
import { useMoney } from './MoneyChoice'
import hero from '../HeroSearch.module.css'
import styles from './MoneySearch.module.css'

/** On a small screen the field moves up as it is focused, and the list measures its room before that: told again once it has arrived. */
const measureAgain = () => [240, 900].forEach((ms) => window.setTimeout(() => window.visualViewport?.dispatchEvent(new Event('resize')), ms))
const emit = (focused: boolean) => window.dispatchEvent(new CustomEvent('meridian:search-focus', { detail: { focused } }))

/**
 * The site's search, as in HeroSearch, with one difference: a company opens in the
 * currency chosen on this page. `last` is the one at the end of the page: the network
 * does not follow it (`contentEditable` only keeps presses from the nodes behind), it
 * stays when the header's own search is out, and on a phone it moves up to leave its
 * results clear of the keyboard, as the first one does in FirstScreen.module.css.
 */
export default function MoneySearch({ last = false }: { last?: boolean }) {
  const { currency } = useMoney()
  const { runtime, reducedMotion } = useScrollRuntime()
  const onFocus = (event: FocusEvent<HTMLDivElement>) => {
    if (!last) emit(true)
    if (window.innerWidth >= 1000) return
    // The first one is raised by FirstScreen.module.css, measured from the top of the page.
    runtime.scrollTo(last ? event.currentTarget.getBoundingClientRect().top + window.scrollY - 96 : 0, { smooth: !reducedMotion })
    measureAgain()
  }
  return (
    <div
      data-dock-search={last ? undefined : ''}
      data-reveal-ready="true"
      contentEditable={last ? false : undefined}
      className={cn('dock-search', hero.search, styles.search, last && styles.last)}
      onFocus={onFocus}
      onBlur={last ? undefined : (event: FocusEvent<HTMLDivElement>) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) emit(false)
      }}
    >
      <TapToActivateField className="dock-search__field">
        <TickerSearchCombobox
          className="w-full"
          maxSuggestions={4}
          placeholder="Search companies and funds"
          routeForTicker={(symbol) => withDisplayCurrency(`/stocks/${encodeURIComponent(symbol)}`, currency)}
          variant="header"
        />
      </TapToActivateField>
    </div>
  )
}
