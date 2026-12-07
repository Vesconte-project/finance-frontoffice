import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import test from 'node:test'
import { findDisallowed } from '../scripts/check-docs-scope.mjs'

const refused = files => findDisallowed(files).map(({ file }) => file)

test('documentation that describes the code is allowed', () => {
  assert.deepEqual(refused([
    'AGENTS.md', 'CLAUDE.md', 'DATA_SOURCE_POLICY.md', 'README.md',
    'docs/api/display-currency.md', 'docs/features/model-lab-checks.md', 'docs/operations/crawl-policy.md',
    'docs/observability/usage-telemetry.md', 'docs/qa/browser-qa.md', 'docs/agents/handoff-template.md',
    'docs/brand/naming.md', 'docs/design/playbook.md', 'docs/design/design-system.md',
    '.github/ISSUE_TEMPLATE/product-change.md',
    // Outside the guard's scope.
    'app/fonts/README.md', 'lib/crawl-policy.ts', 'package.json', 'design/old.html',
  ]), [])
})

test('work records, research and stray files under docs are refused', () => {
  const cases = [
    'HANDOFF.md',
    'SCORECARD_GLYPH_PLAN.md',
    'docs/HANDOFF.md',
    'docs/features/HANDOFF.md',
    'docs/agents/status.md',
    'docs/features/plan.md',
    'docs/design/run-report-checks/HANDOFF.md',
    'docs/model-lab/redesign-2026-12/decisions.md',
    'docs/qa/ci-duration-2026-10-27.md',
    'docs/qa/eng147-preview.md',
    'docs/features/req-012-notes.md',
    'docs/capital-inputs-lot4.md',
    'docs/features/inputs-lot3.md',
    'docs/design/screenshot.png',
    'docs/features/board.png',
    'docs/design/new-round-brief.md',
    'docs/design/research/01-skills.md',
    'docs/product/decision-register.md',
    'docs/api/notes.txt',
    'docs/README.md',
    '.github/ISSUE_TEMPLATE/nested/x.md',
  ]
  assert.deepEqual(refused(cases), cases)
})

test('every reason names the file', () => {
  const [entry] = findDisallowed(['docs/evidence/traffic.json'])
  assert.equal(entry.file, 'docs/evidence/traffic.json')
  assert.match(entry.reason, /\S/)
})

test('the tracked tree has nothing outside the allowlist', () => {
  const files = execFileSync('git', ['ls-files', '-z'], { encoding: 'utf8' }).split('\0').filter(Boolean)
  assert.ok(files.includes('AGENTS.md'))
  assert.deepEqual(findDisallowed(files), [])
})
