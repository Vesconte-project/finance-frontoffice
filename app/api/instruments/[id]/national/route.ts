import { nationalLines } from '../../../../../lib/instruments/commodity-supply-source'
import { moreRows } from '../../../../../lib/instruments/more-rows'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const COMMODITY = /^commodity:[a-z0-9]+(-[a-z0-9]+)*$/

/** The whole lines of what one country keeps, or makes and uses, of a commodity: `?part=stocks`, `?part=flows`. */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params, asked = new URL(request.url).searchParams.get('part'), part = asked === 'stocks' || asked === 'flows' ? asked : null
  return moreRows('national', COMMODITY.test(id) && part ? () => nationalLines(id, part) : null)
}
