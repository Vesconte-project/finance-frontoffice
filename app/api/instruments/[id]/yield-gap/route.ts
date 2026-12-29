import { moreRows } from '../../../../../lib/instruments/more-rows'
import { countryGap } from '../../../../../lib/instruments/yield-gap-source'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const COUNTRY = /^country:[a-z0-9]+(-[a-z0-9]+)*$/

/** One government's yield less another's, for a country the reader chose: `?against=country:germany`. */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params, against = new URL(request.url).searchParams.get('against') ?? ''
  return moreRows('yield-gap', COUNTRY.test(id) && COUNTRY.test(against) && id !== against ? async () => {
    const gap = await countryGap(id, against)
    if (!gap) throw new Error('The backend does not know the gap between two countries')
    return gap
  } : null)
}
