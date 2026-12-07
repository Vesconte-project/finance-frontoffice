// Keeps the repository to code and documentation that describes the code as it is.
// Work, plans, handoffs, logs, critiques, research and decisions live outside Git
// (AGENTS.md, "Where things live"). Pure Node, no dependencies.
import { execFileSync } from 'node:child_process'
import { pathToFileURL } from 'node:url'

const ROOT_MARKDOWN = new Set(['AGENTS.md', 'CLAUDE.md', 'DATA_SOURCE_POLICY.md', 'README.md'])
const DOC_FOLDERS = new Set(['api', 'features', 'operations', 'observability', 'qa', 'agents', 'brand'])
const DESIGN_FILES = new Set([
  'brief-template.md',
  'design-system.md',
  'founder-verdicts.md',
  'motion-guidelines.md',
  'playbook.md',
  'quarterly-view-spec.md',
  'reference-board.md',
  'visual-references.md',
])

const DATED = /\d{4}-\d{2}/
const TICKET = /(?:^|[^a-z])(?:eng|req|prd)[-_]?\d+|(?:^|[^a-z])lot[-_]?\d+/i
const WORK_PREFIX = /^(?:handoff|authority|critique|brief-round|plan|decisions?|status)/i

/** Why a file name inside an allowed folder is refused, or null. */
function nameProblem(name) {
  if (DATED.test(name)) return 'a dated name'
  if (TICKET.test(name)) return 'a ticket or lot id in the name'
  if (WORK_PREFIX.test(name) && !/-template\.md$/i.test(name)) return 'a work-record name (handoff, plan, status, decisions…)'
  return null
}

/** Why a tracked path is refused, or null when it is allowed or out of scope. */
export function docsScopeProblem(file) {
  const parts = file.split('/')
  if (parts.length === 1) {
    if (!/\.md$/i.test(file)) return null
    return ROOT_MARKDOWN.has(file) ? null : 'Markdown at the root other than AGENTS, CLAUDE, DATA_SOURCE_POLICY and README'
  }
  if (parts[0] === '.github' && parts[1] === 'ISSUE_TEMPLATE') {
    if (parts.length !== 3 || !/\.md$/i.test(parts[2])) return 'only Markdown templates belong in .github/ISSUE_TEMPLATE'
    return nameProblem(parts[2])
  }
  if (parts[0] !== 'docs') return null
  const [, folder, name] = parts
  if (parts.length === 3 && folder === 'design') {
    return DESIGN_FILES.has(name) ? null : 'docs/design takes only its listed files'
  }
  if (parts.length !== 3 || !DOC_FOLDERS.has(folder)) return 'outside the allowed docs folders'
  if (!/\.md$/i.test(name)) return 'not Markdown'
  return nameProblem(name)
}

/** The tracked paths this guard refuses, each with its reason. */
export function findDisallowed(files) {
  return files.flatMap(file => {
    const reason = docsScopeProblem(file)
    return reason ? [{ file, reason }] : []
  })
}

export const GUIDANCE = [
  'Only documentation that describes the code as it is belongs here (AGENTS.md, "Where things live").',
  'Work, status and next steps: the Linear issue or the PR description.',
  'Decisions: the Decision Register in Notion.',
  'Research, plans, briefs, critiques, logs and handoffs: the Notion archive.',
  'A new design doc or docs folder needs the allowlist in scripts/check-docs-scope.mjs changed in review.',
].join('\n')

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const files = execFileSync('git', ['ls-files', '-z'], { encoding: 'utf8' }).split('\0').filter(Boolean)
  const refused = findDisallowed(files)
  if (refused.length) {
    process.stderr.write(`Docs scope: ${refused.length} file(s) do not belong in the repository:\n`)
    for (const { file, reason } of refused) process.stderr.write(`  ${file}: ${reason}\n`)
    process.stderr.write(`${GUIDANCE}\n`)
    process.exit(1)
  }
  process.stdout.write('Docs scope: ok\n')
}
