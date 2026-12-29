/*
 * The two addresses of the chat: the site's pages, and the frame inside them, which is a small
 * site of its own (`assistant-frame/`). Each deployment says both, and here alone they are read:
 * for the bridge, for the pages' content policy, and for the frame's list of who may show it.
 */
type Environment = Record<string, string | undefined>

const isLocal = (host: string) => host === 'localhost' || host.endsWith('.localhost')

/** An exact address's scheme, host and port, or null for one that is not of this kind of deployment. */
function origin(value: string | undefined, env: Environment): string | null {
  let address: URL
  try {
    address = new URL(value?.trim() ?? '')
  } catch {
    return null
  }
  const { protocol, hostname, username, password } = address
  if (username || password || !/^[a-z0-9.-]+$/.test(hostname)) return null
  if (protocol !== 'https:' && !(protocol === 'http:' && isLocal(hostname))) return null
  if (env.VERCEL_ENV === 'production' && (isLocal(hostname) || hostname === 'vercel.app' || hostname.endsWith('.vercel.app'))) return null
  return address.origin
}

/** Where the site's pages are, as this deployment was told; never guessed. */
export const chatSiteOrigin = (env: Environment = process.env) => origin(env.NEXT_PUBLIC_APP_URL, env)

/** Where the chat's frame is served. Null when it is not set or is the site's own address: there is then no chat, and the rest of the assistant stays. */
export function chatFrameOrigin(env: Environment = process.env): string | null {
  const frame = origin(env.ASSISTANT_FRAME_ORIGIN, env)
  return frame === chatSiteOrigin(env) ? null : frame
}
