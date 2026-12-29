/**
 * Where each field of an answer about a question stands on its page. `tests/model-lab-question-places.test.ts`
 * holds it both ways: a field with no place, and a place that no field reaches, fail.
 * A place covers what is inside its field. `key` is what the page works with and does not write.
 */
export type Place =
  | 'key' | 'path' | 'title' | 'under the title' | 'actions' | 'foot'
  | 'main card' | 'five numbers' | 'drawing' | 'simple answers' | 'estimated days' | 'ask next' | 'state' | 'list of tries'
  | 'part: compared with' | 'part: final test' | 'part: period by period' | 'part: luck' | 'part: every case' | 'part: assumed' | 'part: not looked at' | 'part: technical numbers' | 'part: question'
  | 'box' | 'things' | 'kinds' | 'this will run' | 'known before' | 'choices' | 'stop' | 'starters' | 'last questions' | 'money'

const ANSWER: Readonly<Record<string, Place>> = {
  test_id: 'key', run_id: 'key', question_id: 'key', state: 'state', at: 'key', 'data.name': 'key', 'data.to': 'foot', 'data.newer_to': 'foot', made: 'part: question',
  title: 'title', short_name: 'path', under: 'under the title', changed: 'under the title', kind: 'key', type: 'key', version: 'path', try: 'under the title', period: 'under the title',
  now: 'main card', shown: 'main card', against: 'simple answers', trust: 'five numbers', parts: 'part: period by period', extras: 'estimated days', estimated: 'estimated days', counted: 'part: every case',
  technical: 'part: technical numbers', final_test: 'part: final test', tries: 'part: luck', list: 'list of tries', drawing: 'drawing', cases: 'part: every case', question: 'part: question',
  withdrawn: 'state', files_removed_at: 'state', assumed: 'part: assumed', not_looked_at: 'part: not looked at', ask_next: 'ask next', stop: 'state', kept_at: 'actions', shared_at: 'actions', can: 'actions', unavailable: 'key',
}
const ASK: Readonly<Record<string, Place>> = {
  question_id: 'key', kinds: 'kinds', question: 'key', name: 'key', title: 'title', from: 'key', dropped: 'this will run', kind: 'kinds', answer_as: 'kinds', answers: 'kinds', parts: 'things', found: 'things', not_found: 'things', changes: 'this will run',
  says: 'this will run', choices: 'choices', 'facts.state': 'known before', 'facts.why': 'known before', 'facts.count_id': 'key', 'facts.judged': 'known before', 'facts.to_learn': 'known before', 'facts.separate': 'known before',
  'facts.events': 'known before', 'facts.apart': 'known before', 'facts.estimated': 'estimated days', tries: 'known before', price: 'known before', time: 'known before', stop: 'stop', refusal: 'state', hand_over: 'money', made: 'key',
  'data.name': 'key', 'data.to': 'foot',
}
const START: Readonly<Record<string, Place>> = { 'data.name': 'key', 'data.to': 'foot', kinds: 'kinds', begin_with: 'box', starters: 'starters', last: 'last questions' }
export const PLACES = { answer: ANSWER, ask: ASK, start: START } as const

/** The place of a field by its path (`facts.judged.rows`), or null. */
export function placeOf(page: keyof typeof PLACES, path: string): Place | null {
  const steps = path.split('.')
  for (let n = steps.length; n > 0; n--) {
    const place = PLACES[page][steps.slice(0, n).join('.')]
    if (place) return place
  }
  return null
}
