import type { ViewParam } from '../view-params'
import type { InstrumentIdentity } from './view'

/**
 * The band's value and change under the choices of an address. Of the views whose choices were
 * all made, the one that names most of them; without one, the identity's own.
 */
export function identityView({ value, change, through, views = [] }: InstrumentIdentity, asked: { get(name: string): string | null } | null): Pick<InstrumentIdentity, 'value' | 'change' | 'through'> {
  const size = (view: { for: object }) => Object.keys(view.for).length
  const fits = views.filter((view) => (Object.entries(view.for) as [ViewParam, string][]).every(([param, chosen]) => asked?.get(param) === chosen))
  return fits.reduce<(typeof fits)[number] | null>((best, view) => (best && size(best) >= size(view) ? best : view), null) ?? { value, change, through }
}
