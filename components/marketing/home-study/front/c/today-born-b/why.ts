import { learn, reasons, type Model } from './model'
import { ASKS, past, way, type Reading } from './past'

export type Why = { text: string; yes: boolean }[]

const ASKED = [
  (ask: number) => (ask < 0 ? `Down less than ${-ask}% in 60 days?` : ask ? `Up over ${ask}% in 60 days?` : 'Up in 60 days?'),
  (ask: number) => `Swings over ${ask}% a year?`,
  (ask: number) => `Over $${ask}M traded a day?`,
]

let model: Model | null = null

/** The two questions that said most for the answer. The model learns when it is first asked, a few milliseconds at a time. */
export async function why(read: Reading, is: boolean): Promise<Why> {
  if (!model) {
    const work = learn(past())
    for (let next = work.next(); ; next = work.next()) {
      if (next.done) { model = next.value; break }
      await new Promise((then) => setTimeout(then))
    }
  }
  return reasons(model, way(read), is ? 1 : -1).map(({ reading, ask, yes }) => ({ text: ASKED[reading](ASKS[reading][ask]), yes }))
}
