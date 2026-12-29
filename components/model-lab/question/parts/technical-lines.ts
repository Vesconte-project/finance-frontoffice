import { drawn, rowDay, written } from '../../../../lib/model-lab/question/numbers'
import type { Answer, AnswerType, TechnicalKey, Unit } from '../../../../lib/model-lab/question/types'
import { COUNTING, LEARNER_WORDS, TECHNICAL_LINES as LINES, TECHNICAL_WORDS, rowsText, technicalGroup, unavailableWord, withinName, type TechnicalGroup } from '../../../../lib/model-lab/question/words'

/** One line: the keys of the server that it writes, its exact name, its values one under the other, and what it means. */
export type TechnicalLine = Readonly<{ keys: readonly TechnicalKey[]; name: string; values: readonly (string | Readonly<{ missing: string }>)[]; says: string }>
type Technical = NonNullable<Answer['technical']>

/** The keys that `trust` gives: while the tries are counted, they wait with it. */
const OF_TRUST: ReadonlySet<TechnicalKey> = new Set(['p_value', 'p_value_alone', 'interval_low', 'interval_high', 'interval_alone_low', 'interval_alone_high', 'effective_n', 'trials'])
/** Two ends of one thing, on the line of the first. */
const PAIRS: Partial<Record<TechnicalKey, Readonly<{ with: TechnicalKey; name: string }>>> = {
  interval_low: { with: 'interval_high', name: LINES.interval }, interval_alone_low: { with: 'interval_alone_high', name: LINES.intervalAlone }, spearman_interval_low: { with: 'spearman_interval_high', name: LINES.intervalLink },
}
const ORDER: Readonly<Record<AnswerType, readonly TechnicalGroup[]>> = {
  link: ['relation', 'luck'], after: ['after', 'luck'], number: ['miss', 'learned', 'luck', 'order'], yes_no: ['close', 'apart', 'learned', 'worth', 'luck'], order: ['order', 'learned', 'luck'], money: ['luck'],
}

export function technicalLines(answer: Answer & { technical: Technical }): readonly Readonly<{ group: TechnicalGroup; lines: readonly TechnicalLine[] }>[] {
  const { technical: t, type, period } = answer
  const rowIs = period?.row_is ?? 'day'
  const own: Unit | null = (answer.against ?? answer.shown ?? { unit: 'index' as const }).unit
  // These stand beside the hardest simple answer, which is known when the tries are counted.
  const beside = (key: TechnicalKey) => answer.trust?.state === 'counting' && (key === 'closer_rows' || key === 'out_of_sample_r2')
  const missing = (key: TechnicalKey) => ({ missing: beside(key) ? COUNTING : unavailableWord(answer, OF_TRUST.has(key) && !answer.unavailable[`technical.${key}`] && answer.unavailable.trust ? 'trust' : `technical.${key}`) })
  const number = (key: TechnicalKey, value: number): string => {
    const { unit, signed } = TECHNICAL_WORDS[key]
    if (unit === 'own') return own === 'percent' ? written(value, own, { signed }) : drawn(value, own, { signed, places: own === 'points of chance' ? 1 : 3 })
    return drawn(value, unit ?? 'ratio', { signed })
  }
  const one = (key: TechnicalKey) => { const value = t[key]; return typeof value === 'number' ? number(key, value) : missing(key) }
  const ofRows = (rows: number) => (typeof t.rows === 'number' ? `${drawn(rows, 'count')} ${LINES.of} ${drawn(t.rows, 'count')}` : drawn(rows, 'count'))

  const line = (key: TechnicalKey): readonly TechnicalLine[] => {
    const { name, says } = TECHNICAL_WORDS[key]
    const plain = (values: TechnicalLine['values'], more: Partial<TechnicalLine> = {}): readonly TechnicalLine[] => [{ keys: [key], name, values, says, ...more }]
    const pair = PAIRS[key]
    if (pair) {
      const [low, high] = [one(key), one(pair.with)]
      return plain(typeof low === 'string' && typeof high === 'string' ? [`${low} ${LINES.to} ${high}`] : [typeof low === 'string' ? high : low], { keys: [key, pair.with], name: pair.name })
    }
    if (key === 'mincer_zarnowitz_start') {
      const [start, slope] = [one(key), one('mincer_zarnowitz_slope')]
      return plain(typeof start === 'string' && typeof slope === 'string' ? [`${LINES.start} ${start}`, `${LINES.slope} ${slope}`] : [typeof start === 'string' ? slope : start], { keys: [key, 'mincer_zarnowitz_slope'], name: LINES.mincer, says: `${says} ${TECHNICAL_WORDS.mincer_zarnowitz_slope.says}` })
    }
    if (key === 'learner' && t.learner) {
      const alpha = 'alpha' in t ? one('alpha') : null
      return plain(alpha === null ? [] : [typeof alpha === 'string' ? `${LINES.alpha} ${alpha}` : alpha], { keys: ['learner', 'alpha'], name: LEARNER_WORDS[t.learner] ?? t.learner, says: `${says} ${TECHNICAL_WORDS.alpha.says}` })
    }
    if (key === 'training_window' && t.training_window) return plain([`${t.training_window.first}${t.training_window.grows ? ' +' : ''}`])
    if ((key === 'purge' || key === 'embargo') && t[key]) return plain([t[key]])
    if (key === 'hit_rows' && t.hit_rows != null) return plain([ofRows(t.hit_rows)])
    if (key === 'closer_rows' && t.closer_rows != null) return plain([ofRows(t.closer_rows)])
    if (key === 'within' && t.within) return t.within.flatMap(({ points, rows }) => plain([ofRows(rows)], { name: withinName(points) }))
    if (key === 'largest_miss' && t.largest_miss) return plain([number(key, t.largest_miss.miss), rowDay(t.largest_miss.day, rowIs)])
    if (key === 'rows_that_one_answer_spans' && t.rows_that_one_answer_spans != null) return plain([rowsText(t.rows_that_one_answer_spans, rowIs)])
    if (key === 'ten_steps' && t.ten_steps) return plain(t.ten_steps.map((step) => number(key, step)))
    return plain([one(key)])
  }

  // What stands on the line of another key is not drawn twice.
  const second = new Set<TechnicalKey>(['mincer_zarnowitz_slope', ...Object.values(PAIRS).map((pair) => pair.with), ...(t.learner ? (['alpha'] as const) : [])])
  const served = (Object.keys(TECHNICAL_WORDS) as TechnicalKey[]).filter((key) => key in t && !second.has(key))
  const groups = [...new Set([...ORDER[type], ...served.map((key) => technicalGroup(key, type))])]
  return groups.map((group) => ({ group, lines: served.filter((key) => technicalGroup(key, type) === group).flatMap(line) })).filter(({ lines }) => lines.length > 0)
}

/** The names that this kind of answer does not have. */
export const otherTechnical = (type: AnswerType): readonly TechnicalKey[] => (Object.keys(TECHNICAL_WORDS) as TechnicalKey[]).filter((key) => !TECHNICAL_WORDS[key].of.includes(type))
