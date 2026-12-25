import type { AiResearchRun } from '@/lib/ai-research'

/** The question as the reader asked it, or the prompt they picked. */
export function questionText(run: Pick<AiResearchRun, 'question' | 'promptLabel'>): string {
  return run.question ?? run.promptLabel ?? 'Untitled question'
}

/** Where the question can be asked again: the AI Research tab, or the assistant that this address opens once it is released to everyone. */
export function askAgainHref(run: Pick<AiResearchRun, 'ticker'>): string {
  return `/stocks/${encodeURIComponent(run.ticker)}/ai-research`
}
