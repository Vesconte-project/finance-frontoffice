import type { Capabilities } from '../capabilities'
import { platformBody } from '../case'
import { startDraft, startOf, whoOfFamilies } from '../composer-steps'
import type { ParamValue } from '../contract'
import { linkRefusal, parseOpenedLink, type LinkOutcome, type LinkRefusalReason } from '../draft-link'
import { SETTINGS_V1 } from './settings-v1'
import { DEFAULT_SENTENCE, type DoesKey } from '../thesis-sentence'

/**
 * An invented test prepared outside the page, as the text of its link: twelve stocks, two confidence
 * levels compared, a longer history, and two choices that make past results look better.
 * `/lab/new#` with it opens the test while prepared tests are open.
 */
export const PREPARED_LINK =
  'v=1&r=067c9373&outcome=outperform&stocks=FXA1,FXA2,FXA3,FXA4,FXA5,FXA6,FXB1,FXB2,FXB3,FXB4,FXB5,FXB6&days=20&measures=Momentum,Volatility' +
  '&set.confidence_percent=55,60&set.years_of_history=5&set.minhold=5&set.trading_cost_bps=0&set.exec=signal_close&c=5f2c1b'

/** The few settings the invented links name, with the Lab's ids for them. */
const NAMES: Readonly<Record<string, string>> = { confidence_percent: 'conf', years_of_history: 'history', trading_cost_bps: 'cost', slippage_bps: 'slip', minhold: 'minhold', exec: 'exec' }
const START = '067c9373'
const TESTS = 8
/** The platform's own order of the measures: the first one named is the question's. */
const MEASURES = ['Momentum', 'Volatility', 'Liquidity', 'Value', 'Growth', 'Quality']

/**
 * The platform's answer to a link, for design review: whole or refused, in the same shapes. It knows
 * the fields above and nothing else of what the platform reads; a symbol that begins with ZZ is one it does not know.
 */
export function openFixtureLink(link: string, capabilities: Capabilities): LinkOutcome {
  const refuse = (reason: LinkRefusalReason, which = {}) => linkRefusal(409, { reason, ...which })!
  const pairs = new URLSearchParams(link.slice(link.indexOf('#') + 1))
  const field = (name: string) => pairs.get(name)?.split(',') ?? []
  if (pairs.get('v') !== '1' || !/^[0-9a-f]{6}$/.test(pairs.get('c') ?? '') || !pairs.get('stocks') || !pairs.get('outcome')) return refuse('link_damaged')
  if (pairs.get('r') !== START) return refuse('link_out_of_date')
  const values: Record<string, ParamValue[]> = {}
  for (const name of pairs.keys()) {
    if (!name.startsWith('set.')) continue
    const id = NAMES[name.slice(4)]
    if (!id) return refuse('link_damaged')
    values[id] = field(name).map((v) => (/^\d+$/.test(v) ? Number(v) : v))
  }
  if (Object.values(values).reduce((n, list) => n * list.length, field('days').length) > TESTS) return refuse('too_many_tests')
  const positions = field('stocks').flatMap((symbol, i) => (symbol.startsWith('ZZ') ? [i] : []))
  if (positions.length > 0) return refuse('unknown_symbol', { count: positions.length, positions })
  const families = MEASURES.filter((measure) => field('measures').includes(measure))
  if (families.length === 0) return refuse('link_damaged')
  const draft = startDraft(startOf(capabilities, capabilities.start), {
    sentence: { ...DEFAULT_SENTENCE, who: whoOfFamilies(DEFAULT_SENTENCE.who, families.slice(0, 1)), does: pairs.get('outcome') as DoesKey, horizons: field('days').map(Number) },
    assets: field('stocks'),
    thesisId: null,
    reuseTestId: null,
  })
  // The platform states the model's preset in every test it prepares.
  const hyper = { catalogue: SETTINGS_V1.version, preset: SETTINGS_V1.sections[0].default_preset, values: {} }
  return parseOpenedLink({ job: draft.sentence.does, draft: platformBody({ ...draft, hyper, families, values: { ...draft.values, ...values } }) })
}
