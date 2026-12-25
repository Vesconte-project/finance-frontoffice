import { CONNECT_CHANNEL, parseConnectAnswer } from './protocol'

/* Ends the OpenRouter login: hands the code to the page that asked for it and closes. */
const query = new URLSearchParams(location.search)
const answer = parseConnectAnswer({ code: query.get('code'), state: query.get('state') })
history.replaceState(null, '', location.pathname)
if (answer) {
  const channel = new BroadcastChannel(CONNECT_CHANNEL)
  channel.postMessage(answer)
  channel.close()
}
document.body.textContent = 'You can close this window and return to Vesconte.'
if (answer) window.close()
