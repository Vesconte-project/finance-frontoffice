import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import test from 'node:test'
import { ModelLabError } from '../lib/model-lab/contract'
import { modelLabMode, notOpenYet } from '../lib/model-lab/mode'

test('the Model Lab reads the platform API unless fixtures are enabled', () => {
  assert.equal(modelLabMode({}), 'backend')
  assert.equal(modelLabMode({ MODEL_LAB_FIXTURES: '1' }), 'backend')
  assert.equal(modelLabMode({ VERCEL_ENV: 'production' }), 'backend')
})

test('fixtures open outside Production only', () => {
  assert.equal(modelLabMode({ MODEL_LAB_FIXTURES: 'true' }), 'fixtures')
  assert.equal(modelLabMode({ MODEL_LAB_FIXTURES: 'true', VERCEL_ENV: 'preview' }), 'fixtures')
  assert.equal(modelLabMode({ MODEL_LAB_FIXTURES: 'true', VERCEL_ENV: 'production' }), 'backend')
})

test('a platform without the Model Lab routes means it is not open yet', () => {
  assert.equal(notOpenYet(new ModelLabError('not-found')).code, 'unavailable')
  for (const code of ['unauthenticated', 'forbidden', 'upstream', 'unavailable'] as const)
    assert.equal(notOpenYet(new ModelLabError(code)).code, code)
})

test('the "States" button is drawn on made-up data only, so never in production', () => {
  const source = (file: string) => readFileSync(join(process.cwd(), file), 'utf8')
  // On Production the variable says nothing: the source is the platform, and it has no preview state.
  assert.equal(modelLabMode({ MODEL_LAB_FIXTURES: 'true', VERCEL_ENV: 'production' }), 'backend')
  assert.match(source('lib/model-lab/server.ts'), /if \(mode === 'fixtures'\) return[^\n]*\n[^\n]*\n\s*return \{ mode, source: BackendSource\.open\(session\), fixtureState: null \}/)
  // Every place that draws it draws it for a preview state alone.
  const users = ['app', 'components'].flatMap((top) => (readdirSync(join(process.cwd(), top), { recursive: true }) as string[]).filter((f) => f.endsWith('.tsx')).map((f) => join(top, f))).filter((f) => /<PreviewStates/.test(source(f)))
  assert.deepEqual(users.sort(), ['app/(app)/alerts/layout.tsx', 'app/(app)/lab/layout.tsx'])
  for (const file of users) assert.match(source(file), /\{(?:context\.)?fixtureState \? <PreviewStates state=\{(?:context\.)?fixtureState\} \/> : null\}/, file)
})
