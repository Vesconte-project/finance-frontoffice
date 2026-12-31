import { moreRows } from '../../../../../lib/instruments/more-rows'
import { isPlaceFigure } from '../../../../../lib/instruments/regions'
import { placeLine } from '../../../../../lib/instruments/regions-source'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const COUNTRY = /^country:[a-z0-9]+(-[a-z0-9]+)*$/, PLACE = /^[A-Z]{2}[A-Z0-9]{1,3}$/, DAY = /^(\d{4}-\d{2}-\d{2})?$/

/** One region of a country over the years: `?place=PT150&figure=net_arrivals`, and `&known=2026-12-30` on a past day. */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params, asked = new URL(request.url).searchParams, place = asked.get('place') ?? '', figure = asked.get('figure') ?? '', known = asked.get('known') ?? ''
  return moreRows('place-line', COUNTRY.test(id) && PLACE.test(place) && isPlaceFigure(figure) && DAY.test(known) ? () => placeLine(id, place, figure, known || null) : null)
}
