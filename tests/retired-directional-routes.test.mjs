import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import test from 'node:test'

test('ENG-230: cron, entrega, CSV e proxy sintético foram apagados', () => {
  for (const path of ['app/api/cron/check-signals/route.ts', 'app/api/export-signals/route.ts',
    'lib/alert-service.ts', 'lib/alerts.ts', 'components/stocks/TickerExportButton.tsx',
    'app/api/research/synthetic/[...parts]/route.ts', 'lib/synthetic-research-proxy.ts']) {
    assert.equal(existsSync(path), false, path)
  }
  const deployment=JSON.parse(readFileSync('vercel.json','utf8'))
  assert.equal((deployment.crons || []).some(job => job.path === '/api/cron/check-signals'), false)
  assert.equal(readFileSync('lib/platform-client.ts','utf8').includes('signals/export'), false)
  assert.match(readFileSync('components/stocks/StockTickerChrome.tsx','utf8'), /Watchlist/)
})

test('the site has no AI generation of its own: no route, no provider call, no key', () => {
  assert.equal(existsSync('app/api/ai-analyst'), false)
  const files = execFileSync('git', ['ls-files', 'app', 'lib', 'components', 'proxy.ts', '.env.example', 'README.md'], { encoding: 'utf8' }).trim().split('\n')
  for (const file of files.filter(existsSync))
    assert.doesNotMatch(readFileSync(file, 'utf8'), /api\/ai-analyst|api\.perplexity\.ai|PERPLEXITY_/, file)
})
