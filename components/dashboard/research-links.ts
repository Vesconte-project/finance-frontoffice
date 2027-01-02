import type { AiResearchRun } from '@/lib/ai-research'
import { companyHref } from '@/lib/instruments/href'

/** The question as the reader asked it, or the prompt they picked. */
export function questionText(run: Pick<AiResearchRun, 'question' | 'promptLabel'>): string {
  return run.question ?? run.promptLabel ?? 'Untitled question'
}

/** Where the question can be asked again: the AI Research tab, or the assistant that this address opens once it is released to everyone. */
export function askAgainHref(run: Pick<AiResearchRun, 'ticker'>): string {
  return companyHref(run.ticker, 'ai-research')
}
