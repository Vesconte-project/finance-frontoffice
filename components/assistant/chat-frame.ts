import { VERSION, parseFrameMessage, parseReady, portMessage, type PageMessage } from './frame/protocol'

/** The chat's frame, from its own address. */
export function newFrame(origin: string): HTMLIFrameElement {
  const frame = document.createElement('iframe')
  frame.setAttribute('sandbox', 'allow-scripts allow-same-origin')
  frame.title = 'AI answers'
  frame.src = `${origin}/`
  return frame
}

/** The port to this frame, which gets the other end, when `event` is the frame saying it is ready; null for any other. */
export function portOf(event: MessageEvent, { contentWindow }: HTMLIFrameElement, origin: string): MessagePort | 'other-version' | null {
  if (!contentWindow || event.source !== contentWindow || event.origin !== origin) return null
  const versions = parseReady(event.data)
  if (!versions) return null
  if (!versions.includes(VERSION)) return 'other-version'
  const { port1, port2 } = new MessageChannel()
  contentWindow.postMessage(portMessage(), origin, [port2])
  return port1
}

/** A frame that has not answered by then is let go. */
const ANSWER_LIMIT_MS = 5_000

/**
 * Disconnect on a page without the conversation: a frame that is never seen does what Disconnect in
 * its settings does, and goes. It settles once that is done, or when the frame did not answer.
 */
export const forgetInFrame = (origin: string) => new Promise<void>((resolve) => {
  const frame = newFrame(origin)
  frame.hidden = true
  const end = () => {
    window.clearTimeout(timer)
    window.removeEventListener('message', take)
    frame.remove()
    resolve()
  }
  const take = (event: MessageEvent) => {
    const port = portOf(event, frame, origin)
    if (!port) return
    if (port === 'other-version') return end()
    port.onmessage = ({ data }) => { if (parseFrameMessage(data)?.type === 'forget') end() }
    port.postMessage({ type: 'forget' } satisfies PageMessage)
  }
  const timer = window.setTimeout(end, ANSWER_LIMIT_MS)
  window.addEventListener('message', take)
  document.body.append(frame)
})
