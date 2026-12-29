import { createServer } from 'node:http'
import { frameDocument } from './frame.mjs'

/* Serves the frame on this computer, with the headers it is published with: npm run frame:serve -- 3002 */
const port = Number(process.argv[2] ?? 3002)
const { html, headers } = await frameDocument()

createServer(({ url }, response) => {
  const found = url === '/' || url === '/index.html'
  response.writeHead(found ? 200 : 404, headers)
  response.end(found ? html : '')
}).listen(port, '127.0.0.1', () => console.log(`The chat frame is on http://localhost:${port}`))
