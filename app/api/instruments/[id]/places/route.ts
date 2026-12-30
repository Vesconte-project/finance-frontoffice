import { NOT_YET } from '../../../../../lib/instruments/country-figures'
import { moreRows } from '../../../../../lib/instruments/more-rows'
import { isPlaceFigure, type NoPlaces } from '../../../../../lib/instruments/regions'
import { placesBy } from '../../../../../lib/instruments/regions-source'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const COUNTRY = /^country:[a-z0-9]+(-[a-z0-9]+)*$/, DAY = /^(\d{4}-\d{2}-\d{2})?$/

/** The regions of a country by a measure the reader chose: `?figure=home_income`, and `&known=2026-12-30` on a past day. */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params, asked = new URL(request.url).searchParams, figure = asked.get('figure') ?? '', known = asked.get('known') ?? ''
  return moreRows('places', COUNTRY.test(id) && isPlaceFigure(figure) && DAY.test(known) ? async () => {
    const view = await placesBy(id, figure, known || null)
    if (view === NOT_YET) throw new Error('The backend has no regions of this country')
    // To ask again would bring the same.
    return view ?? { none: true } satisfies NoPlaces
  } : null)
}
