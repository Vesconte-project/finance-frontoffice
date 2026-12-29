import type { ConnectionHere } from '../assistant/connection'
import type { AccountAi, AiConnection, AiOpen, Read } from './model'

const BEING_BUILT = { status: 'being-built' } as const

/**
 * The AI room on a real account. `open` that is still read, or was not read, says nothing is open,
 * and so does an answer that is about someone else than `person`. `key` is what this browser holds.
 */
export function accountAi(person: string, open: Read<AiOpen>, apps: Read<readonly AiConnection[]>, key: ConnectionHere): AccountAi {
  if (open.status !== 'ready' || open.value.reader !== person || !(open.value.apps || open.value.chat)) return BEING_BUILT
  return {
    status: 'ready',
    connections: open.value.apps ? apps : BEING_BUILT,
    key: open.value.chat ? key : BEING_BUILT,
    preparedTests: open.value.apps && open.value.preparedTests,
  }
}
