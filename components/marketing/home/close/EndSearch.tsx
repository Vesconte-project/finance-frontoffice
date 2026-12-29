'use client'

import HeaderSearch from '@/components/HeaderSearch'
import TapToActivateField from '@/components/search/TapToActivateField'
import hero from '../page/HeroSearch.module.css'

/** The first screen's search field again, where the page ends. It is not marked as the docked one: the header and the network follow the first field only. */
export default function EndSearch({ placeholder }: { placeholder: string }) {
  return (
    <div className={`dock-search ${hero.search}`} data-reveal-ready="true">
      <TapToActivateField className="dock-search__field">
        <HeaderSearch className="w-full" maxSuggestions={4} placeholder={placeholder} />
      </TapToActivateField>
    </div>
  )
}
