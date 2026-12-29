import CatalogPrompt from '@/components/dashboard/CatalogPrompt'
import HeaderSearchButton from '@/components/ui/HeaderSearchButton'
import { stateCopy } from '@/lib/state-copy'

/** A list with no company in it. */
export default function Nothing() {
  return <CatalogPrompt id="watchlist.empty" actions={<HeaderSearchButton>{stateCopy('watchlist.empty').primary}</HeaderSearchButton>} />
}
