import 'server-only'
import { getViewerUserId } from './auth'
import { chatFrameOrigin } from './assistant/addresses'
import { createToolsClient, ToolsError } from './assistant/tools-client'
import { appOf } from './account/ai-apps'
import type { AiOpen, AiAppsServed, Read } from './account/model'
import { platformAccess, platformSession } from './platform-server'
import { readOpenFeatures } from './surface-access'

/** The apps, whether they are open to the reader, or that nobody could say. */
type Apps = AiAppsServed | 'closed' | 'unknown'

/** The AI apps that read with this account (`GET /v1/ai/connections`). `readAt` is the server's time when the reading began. */
async function read(reader: string | null): Promise<Readonly<{ served: AiAppsServed; closed: boolean }>> {
  const readAt = Date.now()
  try {
    const { request } = await platformSession()
    return { served: { reader, ok: true, readAt, apps: (await createToolsClient(request).connections()).map(appOf) }, closed: false }
  } catch (error) {
    return { served: { reader, ok: false }, closed: error instanceof ToolsError && error.status === 404 }
  }
}

async function inOrganization(): Promise<boolean> {
  try {
    return (await platformAccess()).account.type === 'organization'
  } catch {
    return false
  }
}

/**
 * What the AI room of the account page has for this reader. Two promises, and neither ever rejects:
 * which of its sides are open, and the list of apps, which is asked for only when its side is and is
 * null when it is not. `open` is `failed` when that could not be read, which opens nothing.
 *
 * An AI app reads with the reader's personal account, whichever is active, and the backend decides on
 * that one. Its access answer is only ever about the active account, so in an organization the list
 * itself says whether it is open.
 */
export function loadAccountAi(): Readonly<{ open: Promise<Read<AiOpen>>; apps: Promise<AiAppsServed | null> }> {
  const reader = getViewerUserId()
  const features = readOpenFeatures(['ai.connector', 'assistant.jumps', 'assistant.chat', 'model_lab.prepared_tests'])
    .catch(() => ({ open: new Set<never>() as ReadonlySet<string>, read: false }))
  const organization = inOrganization()
  const apps = (async (): Promise<Apps> => {
    if (await organization) {
      const { served, closed } = await read(await reader)
      return closed ? 'closed' : served.ok ? served : 'unknown'
    }
    return (await features).open.has('ai.connector') ? (await read(await reader)).served : 'closed'
  })()
  return {
    open: (async (): Promise<Read<AiOpen>> => {
      const { open, read } = await features
      if (!read) return { status: 'failed' }
      const theirs = await organization ? await apps : null
      if (theirs === 'unknown') return { status: 'failed' }
      return { status: 'ready', value: {
        reader: await reader,
        apps: theirs === null ? open.has('ai.connector') : theirs !== 'closed',
        // The chat is part of the assistant's panel, so it is never open without it.
        chat: open.has('assistant.jumps') && open.has('assistant.chat') ? chatFrameOrigin() : null,
        preparedTests: open.has('model_lab.prepared_tests'),
      } }
    })(),
    apps: apps.then((answer) => typeof answer === 'string' ? null : answer),
  }
}
